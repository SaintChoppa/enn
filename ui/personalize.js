// Panel de personalización (Sprint 5).
//
// T2: el modelo. El panel no conoce sus opciones: las lee del esquema de
// prefs.js (las entradas con `panel`). Añadir una opción al panel es añadir su
// entrada al esquema; aquí no se toca nada.
//
// T3: el botón y el panel (`mountPersonalize`), que pinta ese modelo y lo
// conecta con prefs. Lo demás (colocación, foco, reset) son funciones puras.
//
// Módulo sin DOM en el nivel superior, importable desde Node
// (ui/tests/personalize.test.js).

/// Secciones del panel, en orden: [id, título]. «Próximamente» recoge las
/// opciones marcadas como experimentales, sea cual sea su sección.
export const PANEL_GROUPS = [
  ["color", "Color"],
  ["estilo", "Estilo"],
  ["fondo", "Fondo"],
  ["efectos", "Efectos"],
  ["radio", "Radio"],
  ["reco", "Recomendaciones"],
  ["proximamente", "Próximamente"],
];

/// Control por defecto según el tipo: interruptor, deslizador, o una elección
/// en botones (hasta 3 opciones) o en lista desplegable.
function controlOf(e) {
  if (e.panel.control) return e.panel.control;
  if (e.type === "toggle") return "switch";
  if (e.type === "slider") return "slider";
  if (e.type === "choice") return (e.options || []).length <= 3 ? "segmented" : "select";
  return "text";
}

/// Lo que el panel no sabría pintar, como «id: motivo». Vacío = todo bien.
export function panelProblems(schema) {
  const out = [];
  const grupos = new Set(PANEL_GROUPS.map(([g]) => g));
  for (const e of schema) {
    if (!e.panel) continue;
    if (!e.panel.label) out.push(`${e.id}: sin nombre (panel.label)`);
    if (!grupos.has(e.panel.group)) out.push(`${e.id}: sección desconocida «${e.panel.group}»`);
    if (e.type === "choice") {
      for (const o of e.options || []) {
        if (!e.panel.labels || !Object.hasOwn(e.panel.labels, String(o))) out.push(`${e.id}: la opción ${o} no tiene nombre`);
      }
    }
    if (e.type === "slider" && (!Number.isFinite(e.min) || !Number.isFinite(e.max))) out.push(`${e.id}: deslizador sin min/max`);
  }
  return out;
}

/// Modelo del panel: [{ id, title, items: [...] }], solo las secciones con
/// opciones y en el orden de PANEL_GROUPS. Cada item lleva lo necesario para
/// pintarlo: id, label, hint, control, default y, según el tipo, `options`
/// ([{ value, label }]) o min/max/step/unit.
export function panelModel(schema) {
  const porGrupo = new Map(PANEL_GROUPS.map(([g]) => [g, []]));
  for (const e of schema) {
    if (!e.panel) continue;
    const g = e.experimental ? "proximamente" : e.panel.group;
    if (!porGrupo.has(g)) continue; // panelProblems lo avisa
    const item = {
      id: e.id,
      label: e.panel.label,
      hint: e.panel.hint ?? "",
      control: controlOf(e),
      default: e.default,
      experimental: !!e.experimental,
      order: e.panel.order ?? 1e9, // sin puesto: detrás, en el orden del esquema
    };
    if (e.type === "choice") {
      item.options = (e.options || []).map((v) => ({ value: v, label: e.panel.labels?.[String(v)] ?? String(v) }));
    }
    if (e.type === "slider") Object.assign(item, { min: e.min, max: e.max, step: e.step ?? 1, unit: e.panel.unit ?? "" });
    porGrupo.get(g).push(item);
  }
  // `panel.order` manda dentro de la sección; sin él, el orden del esquema
  // (sort es estable)
  for (const items of porGrupo.values()) items.sort((a, b) => a.order - b.order);
  return PANEL_GROUPS.filter(([g]) => porGrupo.get(g).length).map(([id, title]) => ({ id, title, items: porGrupo.get(id) }));
}

// ---------------------------------------------------------------- T3: comportamiento (puro)

/// Siguiente índice para Tab (o Mayús+Tab) dentro del panel: al llegar al
/// final vuelve al principio y al revés. `cur` = -1 si el foco estaba fuera.
export function focusNext(n, cur, back) {
  if (n <= 0) return -1;
  if (cur < 0) return back ? n - 1 : 0;
  return back ? (cur - 1 + n) % n : (cur + 1) % n;
}

/// Ids de las opciones de una sección del panel (para «Restablecer»).
export function groupIds(model, groupId) {
  const g = model.find((x) => x.id === groupId);
  return g ? g.items.map((i) => i.id) : [];
}

/// Texto del valor de un deslizador: «40 %», «8 px».
export function valueText(item, v) {
  return item.unit ? `${v} ${item.unit}` : String(v);
}

/// Dónde va el panel: 8 px bajo su botón, alineado con su borde derecho, sin
/// salirse por la izquierda y con alto máximo hasta 12 px del borde inferior
/// (mínimo 160: si no cabe, se desplaza por dentro).
export function placePanel(btn, size, view) {
  const top = Math.round(btn.bottom + 8);
  let right = Math.round(view.width - btn.right);
  const maxRight = view.width - size.width - 8;
  if (right > maxRight) right = Math.max(8, maxRight);
  const maxHeight = Math.max(160, Math.round(view.height - top - 12));
  return { top, right, maxHeight, origin: "top right" };
}

/// T4: cómo se ve el fondo según Personalizar → Fondo. «Ninguno» o
/// intensidad 0 no dibujan (el visualizador ni gasta GPU); `k` es su opacidad
/// (0–1) y `version` el visualizador que toca (null = no cambiarlo).
export function backgroundLook({ kind, intensity, blur }) {
  const k = Math.max(0, Math.min(1, Number(intensity) / 100));
  const version = kind === "traza" || kind === "cinta" ? kind : null;
  return { enabled: version !== null && k > 0, version, k, blur: Number(blur) };
}

/// El botón solo existe en Simple y fuera del modo mini (decisión de apertura).
export function buttonShown({ mode, mini }) {
  return mode === "simple" && !mini;
}

// ---------------------------------------------------------------- T3: el panel (DOM)

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/// Crea el panel junto a `button` y lo conecta con `prefs`. Cada control
/// cambia su preferencia al momento y se repinta si la preferencia cambia por
/// otro lado. `anim` trae `spring` y `whenDone` (motion.js).
export function mountPersonalize({ button, prefs, schema, anim, onOpenChange = () => {} }) {
  const doc = button.ownerDocument;
  const model = panelModel(schema);
  const painters = new Map(); // id → repinta su control desde prefs
  let open = false;
  let closing = null;

  const el = (tag, cls, attrs = {}) => {
    const n = doc.createElement(tag);
    if (cls) n.className = cls;
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };

  const panel = el("div", "pz", { id: "personalize", role: "dialog", "aria-modal": "true", "aria-labelledby": "pz-title" });
  panel.hidden = true;
  const head = el("div", "pz-head");
  const title = el("h2", "pz-title", { id: "pz-title" });
  title.textContent = "Personalizar";
  const closeBtn = el("button", "icon-btn pz-close", { type: "button", "aria-label": "Cerrar la personalización" });
  closeBtn.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-win-close" /></svg>';
  head.append(title, closeBtn);
  const body = el("div", "pz-body");
  panel.append(head, body);

  for (const g of model) {
    const sec = el("section", "pz-sec", { "aria-labelledby": `pz-g-${g.id}` });
    const sh = el("div", "pz-sec-head");
    const h = el("h3", "pz-sec-title", { id: `pz-g-${g.id}` });
    h.textContent = g.title;
    const reset = el("button", "pz-reset", { type: "button", "aria-label": `Restablecer ${g.title}` });
    reset.textContent = "Restablecer";
    reset.addEventListener("click", () => {
      for (const id of groupIds(model, g.id)) prefs.reset(id);
    });
    sh.append(h, reset);
    sec.append(sh);
    for (const item of g.items) sec.append(row(item));
    body.append(sec);
  }

  /// Una fila: nombre, ayuda y el control que toca.
  function row(item) {
    const r = el("div", `pz-row pz-ctl-${item.control}`);
    const labelId = `pz-l-${item.id.replace(/\W/g, "-")}`;
    const ctlId = `pz-c-${item.id.replace(/\W/g, "-")}`;
    const text = el("div", "pz-text");
    const label = el(item.control === "slider" || item.control === "select" ? "label" : "span", "pz-label", { id: labelId });
    if (label.tagName === "LABEL") label.setAttribute("for", ctlId);
    label.textContent = item.label;
    text.append(label);
    if (item.hint) {
      const hint = el("span", "pz-hint", { id: `${labelId}-h` });
      hint.textContent = item.hint;
      text.append(hint);
    }
    const described = item.hint ? { "aria-describedby": `${labelId}-h` } : {};

    if (item.control === "switch") {
      // el mismo interruptor que Ajustes (casilla por dentro: teclado y lector igual)
      const wrap = el("label", "set-check pz-switch-box");
      const input = el("input", "", { type: "checkbox", id: ctlId, "aria-labelledby": labelId, ...described });
      input.addEventListener("change", () => prefs.set(item.id, input.checked));
      wrap.append(input);
      painters.set(item.id, () => { input.checked = !!prefs.get(item.id); });
      r.append(text, wrap);
    } else if (item.control === "slider") {
      const out = el("output", "pz-value", { for: ctlId });
      text.append(out);
      const input = el("input", "", { type: "range", id: ctlId, min: item.min, max: item.max, step: item.step, ...described });
      input.addEventListener("input", () => prefs.set(item.id, Number(input.value)));
      painters.set(item.id, () => {
        const v = prefs.get(item.id);
        input.value = String(v);
        out.textContent = valueText(item, v);
        input.setAttribute("aria-valuetext", valueText(item, v));
      });
      r.append(text, input);
    } else if (item.control === "select") {
      // aria-label: el selector propio (select.js) toma de ahí el nombre de su botón
      const sel = el("select", "", { id: ctlId, "aria-label": item.label, ...described });
      for (const o of item.options) {
        const op = el("option");
        op.value = String(o.value);
        op.textContent = o.label;
        sel.append(op);
      }
      sel.addEventListener("change", () => prefs.set(item.id, sel.value));
      // select.js repinta su botón al asignar `value`
      painters.set(item.id, () => { sel.value = String(prefs.get(item.id)); });
      r.append(text, sel);
    } else {
      // «segmented» y «cards»: un grupo de radio con flechas
      const grp = el("div", item.control === "cards" ? "pz-cards" : "lib-pill pz-seg", { role: "radiogroup", "aria-labelledby": labelId, ...described });
      const btns = item.options.map((o) => {
        const b = el("button", item.control === "cards" ? "pz-card" : "", { type: "button", role: "radio", "data-v": String(o.value) });
        if (item.control === "cards") {
          b.append(el("span", `pz-thumb pz-thumb-${o.value}`, { "aria-hidden": "true" }));
          const t = el("span", "pz-card-label");
          t.textContent = o.label;
          b.append(t);
        } else {
          b.textContent = o.label;
        }
        b.addEventListener("click", () => prefs.set(item.id, o.value));
        return b;
      });
      grp.append(...btns);
      grp.addEventListener("keydown", (e) => {
        const k = e.key;
        if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(k)) return;
        // las flechas son del grupo, no los atajos de la app (← → cambian de canción)
        e.preventDefault();
        const i = item.options.findIndex((o) => Object.is(o.value, prefs.get(item.id)));
        const d = k === "ArrowRight" || k === "ArrowDown" ? 1 : -1;
        const n = (i + d + item.options.length) % item.options.length;
        prefs.set(item.id, item.options[n].value);
        btns[n].focus();
      });
      painters.set(item.id, () => {
        const v = prefs.get(item.id);
        btns.forEach((b, j) => {
          const on = Object.is(item.options[j].value, v);
          b.setAttribute("aria-checked", String(on));
          b.tabIndex = on ? 0 : -1; // un solo punto de Tab por grupo
        });
      });
      r.append(text, grp);
    }
    return r;
  }

  const paintAll = () => { for (const p of painters.values()) p(); };
  prefs.on("*", (_v, id) => painters.get(id)?.());

  button.setAttribute("aria-haspopup", "dialog");
  button.setAttribute("aria-expanded", "false");
  button.setAttribute("aria-controls", "personalize");
  // va fuera de la barra de título (que se esconde en reposo y recorta)
  doc.body.append(panel);

  function focusables() {
    return [...panel.querySelectorAll(FOCUSABLE)].filter((n) => n.offsetParent !== null && n.tabIndex !== -1);
  }

  function onKey(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
      return;
    }
    if (e.key !== "Tab") return;
    const list = focusables();
    const n = focusNext(list.length, list.indexOf(doc.activeElement), e.shiftKey);
    if (n < 0) return;
    e.preventDefault();
    list[n].focus();
  }
  function onOutside(e) {
    if (panel.contains(e.target) || button.contains(e.target)) return;
    if (e.target.closest && e.target.closest(".sel-menu")) return; // el menú de un selector del panel
    close({ returnFocus: false });
  }

  function place() {
    const view = doc.defaultView;
    const p = placePanel(button.getBoundingClientRect(), { width: panel.offsetWidth || 360 }, { width: view.innerWidth, height: view.innerHeight });
    Object.assign(panel.style, { top: `${p.top}px`, right: `${p.right}px`, maxHeight: `${p.maxHeight}px`, transformOrigin: p.origin });
  }

  function show() {
    if (open) return;
    if (closing) {
      closing.cancel?.();
      closing = null;
    }
    open = true;
    paintAll();
    panel.hidden = false;
    body.scrollTop = 0; // siempre se abre por arriba
    place();
    button.setAttribute("aria-expanded", "true");
    anim.spring(panel, [{ opacity: 0, transform: "translateY(-6px) scale(0.96)" }, { opacity: 1, transform: "none" }], "bouncy");
    doc.addEventListener("keydown", onKey, true);
    doc.addEventListener("pointerdown", onOutside, true);
    (focusables()[0] || panel).focus();
    onOpenChange(true);
  }

  function close({ returnFocus = true } = {}) {
    if (!open) return;
    open = false;
    button.setAttribute("aria-expanded", "false");
    doc.removeEventListener("keydown", onKey, true);
    doc.removeEventListener("pointerdown", onOutside, true);
    const a = anim.spring(panel, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(0.97)" }], "snappy", { duration: 120, easing: "ease-in", fill: "forwards" });
    closing = a;
    anim.whenDone(a, 120, () => {
      if (closing !== a) return;
      closing = null;
      panel.hidden = true;
      a.cancel?.();
    });
    if (returnFocus) button.focus();
    onOpenChange(false);
  }

  /// T6: la primera vez que se abría, el primer pintado del panel (con su
  /// desenfoque de fondo) costaba un fotograma de ~90 ms. Se pinta una vez,
  /// invisible y sin recibir clics, cuando la app está libre: luego abre fluido.
  let warmed = false;
  function warm() {
    if (warmed || open || button.offsetParent === null) return;
    warmed = true;
    paintAll();
    Object.assign(panel.style, { opacity: "0", pointerEvents: "none" });
    panel.hidden = false;
    place();
    const view = doc.defaultView;
    view.requestAnimationFrame(() => view.requestAnimationFrame(() => {
      if (!open) panel.hidden = true;
      Object.assign(panel.style, { opacity: "", pointerEvents: "" });
    }));
  }

  button.addEventListener("click", () => (open ? close() : show()));
  closeBtn.addEventListener("click", () => close());
  doc.defaultView.addEventListener("resize", () => { if (open) place(); });

  return { open: show, close, warm, isOpen: () => open, panel, model };
}
