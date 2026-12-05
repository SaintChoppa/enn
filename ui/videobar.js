// Barra de descarga del video de fondo (Sprint 6, petición del propietario).
//
// Abajo a la izquierda, junto al menú lateral (sin taparlo): solo aparece
// mientras se descarga el video de la canción; si no hay video, no sale; al
// terminar se llena, enseña un ✓ un momento y se va. Entra con rebote.
//
// El motor avisa con el evento `video://dl`:
//   { key, title, state: "start" | "progress" | "done" | "fail", pct }
// `key` identifica la descarga (el id del video); `pct` va de 0 a 100.
//
// La lógica (`reduce`) es pura y tiene pruebas (ui/tests/videobar.test.js);
// `mountVideoBar` la pinta.

/// No aparece si la descarga dura menos que esto (sin parpadeos).
export const SHOW_DELAY_MS = 250;
/// Cuánto se queda el ✓ antes de irse.
export const DONE_HOLD_MS = 900;

export function initialState() {
  return { phase: "hidden", key: null, title: "", pct: 0 };
}

const clampPct = (p) => Math.max(0, Math.min(100, Number(p) || 0));

/// Estado siguiente. Fases: hidden → loading → done → hidden (o fail → hidden).
export function reduce(s, ev) {
  if (!ev || !ev.state) return s;
  const same = ev.key != null && ev.key === s.key;
  switch (ev.state) {
    case "start":
      return { phase: "loading", key: ev.key ?? null, title: ev.title || "", pct: clampPct(ev.pct) };
    case "progress":
      // un progreso sin «start» (p. ej. la interfaz se recargó a mitad) cuenta como empezar
      if (!same || s.phase !== "loading") {
        return { phase: "loading", key: ev.key ?? null, title: ev.title || (same ? s.title : ""), pct: clampPct(ev.pct) };
      }
      // nunca va hacia atrás (yt-dlp a veces reinicia el contador entre fragmentos)
      return { ...s, title: ev.title || s.title, pct: Math.max(s.pct, clampPct(ev.pct)) };
    case "done":
      if (!same || s.phase === "hidden") return s;
      return { ...s, phase: "done", pct: 100 };
    case "fail":
      if (!same || s.phase === "hidden") return s;
      return { ...s, phase: "fail" };
    case "hide":
      return initialState();
    default:
      return s;
  }
}

/// Texto para el lector de pantalla (solo al empezar y al acabar: el
/// porcentaje no se anuncia en cada paso).
export function announce(s) {
  if (s.phase === "loading") return `Descargando el video de ${s.title || "la canción"}`;
  if (s.phase === "done") return "Video listo";
  return "";
}

const ICON_VIDEO =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="M16 10.5l5-3v9l-5-3z"/></svg>';
const ICON_DONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

/// Ancho de la barra (px) para el hueco libre: entre su borde izquierdo y un
/// panel que esté a su altura (la cola «Siguientes» de Simple), con 12 px de
/// aire. Entre `MIN_W` y `MAX_W`.
export const MAX_W = 232;
export const MIN_W = 150;
export function fitWidth(left, obstacle) {
  if (!obstacle || obstacle.left <= left) return MAX_W;
  return Math.max(MIN_W, Math.min(MAX_W, Math.floor(obstacle.left - 12 - left)));
}

/// Monta la barra en `parent` y devuelve `{ push(ev), state() }`. `avoid()`
/// da el panel que no debe tapar (o null).
export function mountVideoBar(parent, { timers = window, avoid = () => null } = {}) {
  const el = document.createElement("div");
  el.id = "videobar";
  el.innerHTML = `
    <span class="vb-ic">${ICON_VIDEO}</span>
    <span class="vb-text"><span class="vb-label">Video</span><span class="vb-title"></span></span>
    <span class="vb-pct">0 %</span>
    <span class="vb-track" role="progressbar" aria-label="Descarga del video" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i class="vb-fill"></i></span>
    <span class="vb-live sr-only" role="status" aria-live="polite"></span>`;
  parent.appendChild(el);
  const $ = (sel) => el.querySelector(sel);
  const ic = $(".vb-ic"), title = $(".vb-title"), pct = $(".vb-pct"), track = $(".vb-track"), fill = $(".vb-fill"), live = $(".vb-live");

  let s = initialState();
  let showTimer = 0, hideTimer = 0;
  let shown = false;

  // solo cuenta un panel visible que llegue a la franja de abajo, donde va la barra
  function fit() {
    const ob = avoid();
    let r = null;
    if (ob && ob.offsetParent !== null) {
      // posición de diseño, sin transformaciones: el panel se desplaza 14 px
      // al entrar y salir del reposo y no debe cambiar el ancho de la barra
      let left = 0, top = 0;
      for (let n = ob; n; n = n.offsetParent) {
        left += n.offsetLeft;
        top += n.offsetTop;
      }
      const b = { left, bottom: top + ob.offsetHeight };
      if (ob.offsetWidth > 0 && b.bottom > window.innerHeight - 80) r = b;
    }
    const left = parseFloat(getComputedStyle(el).left) || 0;
    el.style.setProperty("--vb-w", `${fitWidth(left, r)}px`);
  }
  const onResize = () => fit();

  function setShown(on) {
    if (on === shown) return;
    shown = on;
    if (on) {
      fit();
      window.addEventListener("resize", onResize);
    } else {
      window.removeEventListener("resize", onResize);
    }
    el.classList.toggle("show", on);
    if (on) live.textContent = announce(s);
  }

  function paint() {
    title.textContent = s.title;
    title.title = s.title;
    const p = Math.round(s.pct);
    pct.textContent = `${p} %`;
    track.setAttribute("aria-valuenow", String(p));
    fill.style.transform = `scaleX(${p / 100})`;
    const done = s.phase === "done";
    if (done !== el.classList.contains("done")) {
      el.classList.toggle("done", done);
      ic.innerHTML = done ? ICON_DONE : ICON_VIDEO;
      $(".vb-label").textContent = done ? "Video listo" : "Video";
      if (done && shown) live.textContent = announce(s);
    }
  }

  function push(ev) {
    const prev = s;
    s = reduce(s, ev);
    if (s === prev) return;
    paint();
    timers.clearTimeout(hideTimer);
    if (s.phase === "loading") {
      if (!shown && !showTimer) {
        showTimer = timers.setTimeout(() => {
          showTimer = 0;
          if (s.phase === "loading") setShown(true);
        }, SHOW_DELAY_MS);
      }
      return;
    }
    // done, fail u oculto: si aún no se había enseñado, ni aparece
    timers.clearTimeout(showTimer);
    showTimer = 0;
    if (!shown) {
      s = initialState();
      return;
    }
    const wait = s.phase === "done" ? DONE_HOLD_MS : 0;
    hideTimer = timers.setTimeout(() => {
      setShown(false);
      s = initialState();
    }, wait);
  }

  return { push, state: () => s, el };
}
