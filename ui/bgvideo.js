// Video de fondo (Sprint 6, T5).
//
// Capas, de atrás hacia delante: video (o su versión borrosa) → velo →
// interfaz. Detrás de todo, como el visualizador, al que sustituye mientras
// hay video.
//
//   Simple en reposo      nítido, con un velo suave en los bordes
//   Simple en uso, Studio borroso y más oscuro (un lienzo de 160×90 a
//                         15 imágenes por segundo, ampliado: ~50 veces menos
//                         píxeles que difuminar el video entero, T1)
//   mini, ventana oculta  apagado y sin decodificar
//   música en pausa       en pausa y algo desaturado
//   canción sin video     «portada viva»: su carátula ampliada y difuminada
//                         (pintada una vez en un lienzo de 96×96), con un
//                         acercamiento y desplazamiento muy lentos
//
// Solo con «Fondo: Video» en Personalizar (`videoMode`); la intensidad del
// fondo (`k`, 0–1) es la opacidad de estas capas.
//
// Entra siempre con un fundido de 800 ms cuando ya tiene el primer
// fotograma (nunca se ve un fotograma negro); sale en 600 ms.
//
// Sincronía (videos del mismo audio): el reloj es la posición del motor. Cada
// segundo se mide la diferencia: más de 80 ms → se corrige con la velocidad
// (± 3 %) hasta bajar de 20 ms; más de 500 ms → salto directo. Los videos
// de ambiente van en bucle por su cuenta.
//
// `layerFor` y `syncStep` son puros (ui/tests/bgvideo.test.js).

export const FADE_IN_MS = 800;
/// Portada viva: un vaivén de ida y vuelta cada 38 s, a 15 pasos por segundo.
export const DRIFT_S = 38;
const DRIFT_FPS = 15;

/// Posición del vaivén (0–1, suave en los extremos) a los `t` segundos.
export function driftAt(t) {
  const u = (t / DRIFT_S) % 2;
  const p = u <= 1 ? u : 2 - u;
  return 0.5 - 0.5 * Math.cos(Math.PI * p);
}
export const FADE_OUT_MS = 600;
const BLUR_FPS = 15;
const SYNC_EVERY_MS = 1000;

/// Qué capa toca: "off" | "sharp" | "blur" | "cover" (portada viva).
export function layerFor({ videoMode = true, hasVideo, hasCover = false, mode, idle, mini, hidden, k = 1 }) {
  if (!videoMode || mini || hidden || !(k > 0)) return "off";
  if (!hasVideo) return hasCover ? "cover" : "off";
  if (mode === "simple" && idle) return "sharp";
  return "blur";
}

/// Corrección de la sincronía. `drift` = video − audio (s); `rate` = la
/// velocidad actual. Devuelve `{ rate, jump }` (jump: saltar al audio).
export function syncStep(drift, rate = 1) {
  const a = Math.abs(drift);
  if (!Number.isFinite(drift) || a > 0.5) return { rate: 1, jump: true };
  if (a < 0.02) return { rate: 1, jump: false };
  // entre 20 y 80 ms solo se sigue corrigiendo si ya se corregía
  if (a <= 0.08 && rate === 1) return { rate: 1, jump: false };
  // proporcional (en un segundo recupera la diferencia), con tope de ± 3 %
  return { rate: 1 - Math.max(-0.03, Math.min(0.03, drift)), jump: false };
}

/// Monta la capa. `clock()` → `{ pos, playing }` (posición audible del motor,
/// en s); `onActive(on)`: hay algo de fondo a la vista.
///
/// Dos videos (T5): el que se ve («front») y el de atrás, donde se carga el
/// siguiente (o se precarga el de la próxima canción). Cuando el nuevo ya
/// decodifica, se cruzan en 600 ms; el que sale se suelta después.
export function createBgVideo({ after, convertFileSrc, clock, onActive = () => {}, log = () => {} }) {
  const makeVideo = () => {
    const v = document.createElement("video");
    v.className = "bgv-video";
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.disablePictureInPicture = true;
    v.setAttribute("aria-hidden", "true");
    return v;
  };
  const slots = [makeVideo(), makeVideo()];
  const blur = document.createElement("canvas");
  blur.className = "bgv-blur";
  blur.width = 160;
  blur.height = 90;
  blur.setAttribute("aria-hidden", "true");
  const cover = document.createElement("canvas");
  cover.className = "bgv-cover";
  cover.width = 96;
  cover.height = 96;
  cover.setAttribute("aria-hidden", "true");
  const veil = document.createElement("div");
  veil.className = "bgv-veil";
  veil.setAttribute("aria-hidden", "true");
  after.after(cover, slots[0], slots[1], blur, veil);
  const ctx = blur.getContext("2d", { alpha: false });
  const cctx = cover.getContext("2d", { alpha: false });
  let hasCover = false;
  let coverSrc = null;

  let front = 0; // índice del video que se ve
  let cur = null; // { file, fit, delta, height } del de delante
  let ready = false; // el de delante decodifica y se ve
  let loading = null; // { v, slot } cargándose atrás
  let pre = null; // { v, slot } precargado atrás (en pausa, al principio)
  let hold = false; // cambió la canción y aún no se sabe qué va: sin sincronía
  let fadeFrom = -1, fadeAt = 0; // cruce en curso (para el borroso)
  let layer = "off";
  let env = { videoMode: true, k: 1, mode: "simple", idle: false, mini: false, hidden: document.hidden };
  let blurTimer = 0, syncTimer = 0, driftTimer = 0;
  let driftT = 0, driftLast = 0; // segundos de vaivén acumulados (en pausa no avanza)
  const releaseTimers = [0, 0];
  let active = false;

  const vf = () => slots[front];
  const back = () => 1 - front;
  const same = (a, b) => !!a && !!b && a.file === b.file && (a.height || 0) === (b.height || 0);
  const srcOf = (v) => `${convertFileSrc(v.file, "ennvideo")}?h=${v.height || 0}`;

  function setActive(on) {
    if (on === active) return;
    active = on;
    onActive(on);
  }

  function release(i) {
    clearTimeout(releaseTimers[i]);
    releaseTimers[i] = 0;
    const el = slots[i];
    el.pause();
    el.removeAttribute("src");
    el.load();
  }

  function drawBlur() {
    const v = vf();
    if (v.readyState < 2) return;
    ctx.filter = "blur(3px) brightness(0.6) saturate(1.1)";
    ctx.globalAlpha = 1;
    // en un cruce: el que sale debajo y el que entra encima, cada vez más
    const t = fadeFrom >= 0 ? Math.min(1, (performance.now() - fadeAt) / FADE_OUT_MS) : 1;
    if (t < 1 && slots[fadeFrom].readyState >= 2) {
      ctx.drawImage(slots[fadeFrom], -8, -6, 176, 102);
      ctx.globalAlpha = t;
    } else {
      fadeFrom = -1;
    }
    ctx.drawImage(v, -8, -6, 176, 102);
    ctx.globalAlpha = 1;
  }

  function syncNow() {
    if (hold || !cur || cur.fit !== "synced" || !ready) return;
    const v = vf();
    const { pos, playing } = clock();
    if (!playing || v.paused) return;
    // el video es más corto que la canción: al acabar, la portada viva
    if (Number.isFinite(v.duration) && pos >= v.duration - 0.25) {
      ready = false;
      v.classList.remove("front");
      apply();
      return;
    }
    const st = syncStep(v.currentTime - pos, v.playbackRate);
    if (st.jump) v.currentTime = Math.max(0, pos);
    v.playbackRate = st.rate;
  }

  function apply() {
    const { playing } = clock();
    const next = layerFor({ hasVideo: !!cur && ready, hasCover, ...env });
    layer = next;
    document.body.dataset.bgv = next;
    document.body.style.setProperty("--bg-k", String(env.k));
    setActive(next !== "off");
    clearInterval(blurTimer);
    blurTimer = 0;
    if (next === "blur") {
      drawBlur();
      blurTimer = setInterval(drawBlur, 1000 / BLUR_FPS);
    }
    // portada viva: el vaivén solo corre a la vista, sonando y sin «reducir movimiento»
    clearInterval(driftTimer);
    driftTimer = 0;
    const still = document.documentElement.hasAttribute("data-still");
    if (next === "cover" && playing && !still) {
      driftLast = performance.now();
      const step = () => {
        const now = performance.now();
        driftT += (now - driftLast) / 1000;
        driftLast = now;
        const p = driftAt(driftT);
        cover.style.transform = `translate(calc(-50% + ${(2.5 * p).toFixed(3)}vw), calc(-50% - ${(1.5 * p).toFixed(3)}vh)) scale(${(1.12 + 0.1 * p).toFixed(4)})`;
      };
      step();
      driftTimer = setInterval(step, 1000 / DRIFT_FPS);
    } else if (still) {
      cover.style.transform = "";
    }
    // decodificar solo el de delante, si se ve y la música suena
    const run = (next === "sharp" || next === "blur") && playing;
    const v = vf();
    if (run && v.paused && cur) v.play().catch(() => {});
    if (!run && !v.paused) v.pause();
    document.body.dataset.bgvPaused = playing ? "0" : "1";
    clearInterval(syncTimer);
    syncTimer = 0;
    if (run && cur && cur.fit === "synced") {
      syncNow();
      syncTimer = setInterval(syncNow, SYNC_EVERY_MS);
    }
  }

  /// El de atrás pasa delante con un cruce.
  function swapIn(slot, v, t0, how) {
    const old = front;
    const wasShown = !!cur && ready;
    front = slot;
    cur = v;
    ready = true;
    hold = false;
    loading = null;
    if (pre && pre.slot === slot) pre = null;
    slots[slot].classList.add("front");
    slots[old].classList.remove("front");
    if (wasShown) {
      fadeFrom = old;
      fadeAt = performance.now();
    }
    clearTimeout(releaseTimers[old]);
    releaseTimers[old] = setTimeout(() => { if (front !== old) release(old); }, FADE_OUT_MS + 50);
    log(`BGV ${v.file}: ${v.fit}, listo en ${Math.round(performance.now() - t0)} ms${how}`);
    apply();
  }

  /// Arranca `v` en el video de atrás y lo cruza cuando ya decodifica (nunca
  /// un fotograma negro: se espera al evento `playing`; con el video aún
  /// invisible, `requestVideoFrameCallback` no llega nunca).
  function load(v) {
    const slot = back();
    const el = slots[slot];
    const t0 = performance.now();
    const token = { v, slot };
    loading = token;
    clearTimeout(releaseTimers[slot]);
    el.loop = v.fit !== "synced";
    el.playbackRate = 1;
    const warm = pre && pre.slot === slot && same(pre.v, v) && el.readyState >= 2;
    const go = () => {
      if (loading !== token) return;
      swapIn(slot, v, t0, warm ? " (precargado)" : "");
    };
    const startPlaying = () => {
      if (loading !== token) return;
      el.addEventListener("playing", go, { once: true });
      el.play().catch(() => {});
      if (!el.paused && el.readyState >= 3) go();
    };
    const seekThenPlay = () => {
      if (loading !== token) return;
      const target = v.fit === "synced" ? Math.max(0, clock().pos) : 0;
      if (Math.abs(el.currentTime - target) > 0.05) {
        el.addEventListener("seeked", startPlaying, { once: true });
        el.currentTime = target;
      } else {
        startPlaying();
      }
    };
    if (warm) {
      seekThenPlay();
      return;
    }
    pre = null;
    el.src = srcOf(v);
    el.addEventListener("loadeddata", seekThenPlay, { once: true });
    el.addEventListener("error", () => {
      if (loading !== token) return;
      log(`BGV ${v.file}: error ${el.error ? el.error.code : "?"}`);
      loading = null;
      clear();
    }, { once: true });
  }

  /// Pinta el video de la canción (si ya hay otro, se cruzan).
  function show(v) {
    if (!v || !v.file) return clear();
    hold = false;
    if (same(cur, v) && ready) return;
    if (loading && same(loading.v, v)) return;
    load(v);
  }

  /// Sin video: fuera el de delante (con fundido); queda la portada viva.
  function clear() {
    hold = false;
    loading = null;
    if (!cur) return apply();
    const i = front;
    cur = null;
    ready = false;
    slots[i].classList.remove("front");
    clearTimeout(releaseTimers[i]);
    releaseTimers[i] = setTimeout(() => { if (!cur || front !== i) release(i); }, FADE_OUT_MS + 50);
    apply();
  }

  /// La canción cambió: el video de antes sigue (sin sincronía) hasta que se
  /// sepa qué va; así se cruza con el nuevo en vez de pasar por negro.
  function holdForNext() {
    hold = true;
  }

  /// Deja preparado atrás el video de la próxima canción (en pausa, al
  /// principio), para que el cruce sea inmediato.
  function preload(v) {
    if (!v || !v.file || same(cur, v) || (pre && same(pre.v, v)) || loading) return;
    const slot = back();
    const el = slots[slot];
    clearTimeout(releaseTimers[slot]);
    el.loop = v.fit !== "synced";
    el.src = srcOf(v);
    el.pause();
    pre = { v, slot };
  }

  /// Carátula de la canción para la portada viva (`null`: no hay).
  function setCover(uri) {
    if (uri === coverSrc) return;
    coverSrc = uri;
    if (!uri) {
      hasCover = false;
      apply();
      return;
    }
    const img = new Image();
    img.onload = () => {
      if (coverSrc !== uri) return;
      // una sola vez: difuminar 96×96 y ampliar cuesta casi nada
      cctx.filter = "blur(4px) brightness(0.55) saturate(1.15)";
      cctx.drawImage(img, -6, -6, 108, 108);
      hasCover = true;
      apply();
    };
    img.onerror = () => {
      if (coverSrc !== uri) return;
      hasCover = false;
      apply();
    };
    img.src = uri;
  }

  function setEnv(e) {
    env = { ...env, ...e };
    apply();
  }

  /// Avisar cuando cambia el estado del motor (sonando, pausa, búsqueda).
  function onPlayback() {
    apply();
  }

  document.addEventListener("visibilitychange", () => setEnv({ hidden: document.hidden }));

  return { show, clear, hold: holdForNext, preload, setEnv, setCover, onPlayback, syncNow, current: () => cur, layer: () => layer };
}
