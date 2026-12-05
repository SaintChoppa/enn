// Preferencias de la interfaz: un único almacén con esquema, validación y
// migración desde las claves sueltas de localStorage (`enn.*`).
//
// Módulo puro: sin DOM ni `window` en el nivel superior, importable en Node
// (las pruebas viven en ui/tests/prefs.test.js).
//
// Sprint 5, T1: dónde vive cada cosa.
//   - El motor (`prefs_get` / `prefs_set` → `prefs.json`) es la verdad.
//   - `cache` es una copia síncrona (una clave de localStorage en la app): con
//     `loadSync()` las preferencias están listas antes del primer pintado, sin
//     esperar al motor; `load()` trae después las del motor, que ganan.
//   - Las claves antiguas `enn.*` solo se leen la primera vez, para migrarlas.

/// Convierte el JSON antiguo `enn.modes` ({ r: 0|1|2 }) en el valor de `repeat.mode`.
function legacyJson(campo) {
  return (raw) => {
    try {
      const o = JSON.parse(raw);
      return o && typeof o === "object" ? o[campo] : undefined;
    } catch {
      return undefined;
    }
  };
}

const MODOS = ["simple", "studio"];

/// `enn.viz` (JSON del visualizador) → tipo de fondo: apagado es «ninguno».
function vizKind(raw) {
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== "object") return undefined;
    if (o.enabled === false) return "ninguno";
    return o.version;
  } catch {
    return undefined;
  }
}

/// Esquema de las preferencias. `legacy` = clave antigua de localStorage;
/// `fromLegacy(raw)` adapta formatos antiguos que no son el valor directo.
/// Los valores por defecto salen de ui/app.js (Sprint 1, T2).
///
/// Sprint 5, T2: una entrada con `panel` sale en el panel de personalización,
/// que se construye solo a partir de aquí (ui/personalize.js):
///   panel.group    sección: color, estilo, fondo, efectos, radio, reco
///   panel.label    nombre visible
///   panel.labels   nombre de cada opción de una elección { valor: nombre }
///   panel.control  opcional: "cards", "select"… (si no, sale del tipo)
///   panel.unit     opcional: unidad de un deslizador ("%", "px")
///   panel.hint     opcional: una línea de ayuda
///   panel.order    opcional: puesto dentro de su sección (si no, el del esquema)
///   experimental   la opción va a «Próximamente»
///   oldDefault + defaultTag   el valor de fábrica cambió: quien aún tenía el
///                  de antes (`oldDefault`) pasa al nuevo, una sola vez (la
///                  marca `_def:<id>` = `defaultTag` viaja con lo guardado)
/// Añadir una opción al panel es añadir aquí su entrada (y su efecto).
export const PREFS_SCHEMA = [
  { id: "shell.mode", type: "choice", default: "simple", options: MODOS, section: "shell", since: "0.1", legacy: "enn.mode" },
  { id: "shell.startMode", type: "choice", default: "last", options: ["last", ...MODOS], section: "shell", since: "0.1", legacy: "enn.startMode" },
  { id: "shell.view", type: "string", default: "nowplaying", section: "shell", since: "0.1", legacy: "enn.view" },
  { id: "shell.prevView", type: "string", default: "nowplaying", section: "shell", since: "0.1", legacy: "enn.prevView" },
  { id: "library.tab", type: "string", default: "all", section: "library", since: "0.1", legacy: "enn.libTab" },
  // la clave antigua guarda JSON { by, rev }: se reparte en dos preferencias
  { id: "library.sort", type: "choice", default: "mtime", options: ["mtime", "title", "artist", "album", "year", "dur", "plays"], section: "library", since: "0.1", legacy: "enn.libSort", fromLegacy: legacyJson("by") },
  { id: "library.sortRev", type: "toggle", default: false, section: "library", since: "0.1", legacy: "enn.libSort", fromLegacy: legacyJson("rev") },
  // 2026-11-26: orden de las colecciones («count-» = invertido); ver collections.js
  { id: "library.sortArtist", type: "string", default: "name", section: "library", since: "0.2" },
  { id: "library.sortAlbum", type: "string", default: "name", section: "library", since: "0.2" },
  { id: "library.sortGenre", type: "string", default: "count", section: "library", since: "0.2" },
  { id: "library.sortYear", type: "string", default: "year", section: "library", since: "0.2" },
  { id: "library.layout", type: "choice", default: "rows", options: ["rows", "grid", "wheel", "compact"], section: "library", since: "0.1", legacy: "enn.libLayout" },
  // auditoría n.º 7 (2026-11-26): 400 px de fábrica; quien tenía los 320 de antes pasa a 400
  { id: "library.width", type: "number", default: 400, section: "library", since: "0.1", legacy: "enn.libW", oldDefault: 320, defaultTag: "2026-11-26" },
  { id: "library.collapsed", type: "toggle", default: false, section: "library", since: "0.1", legacy: "enn.libCollapsed" },
  { id: "queue.width", type: "number", default: 330, section: "queue", since: "0.1", legacy: "enn.qw" },
  { id: "nowplaying.view", type: "choice", default: "stage", options: ["stage", "classic"], section: "nowplaying", since: "0.1", legacy: "enn.npView",
    panel: { group: "estilo", label: "Reproduciendo", control: "cards", labels: { stage: "Escenario", classic: "Clásica" } } },
  { id: "idle.ms", type: "choice", default: 3000, options: [0, 3000, 5000, 10000], section: "idle", since: "0.1", legacy: "enn.idleMs",
    panel: { group: "efectos", order: 50, label: "Ocultar controles", hint: "En Simple, tras ese tiempo sin tocar nada", labels: { 0: "Nunca", 3000: "3 s", 5000: "5 s", 10000: "10 s" } } },
  { id: "eq.open", type: "toggle", default: false, section: "eq", since: "0.1", legacy: "enn.eqOpen" },
  // ojo: en app.js el panel paramétrico arranca ABIERTO (solo "0" lo cierra)
  { id: "eq.paramOpen", type: "toggle", default: true, section: "eq", since: "0.1", legacy: "enn.eqParam" },
  { id: "spectrum.sensitivity", type: "slider", default: 1, min: 0.5, max: 2, step: 0.05, section: "spectrum", since: "0.1", legacy: "enn.specSens" },
  { id: "radio.on", type: "toggle", default: false, section: "radio", since: "0.1", legacy: "enn.radio" },
  { id: "repeat.mode", type: "choice", default: 0, options: [0, 1, 2], section: "repeat", since: "0.1", legacy: "enn.modes", fromLegacy: legacyJson("r") },
  { id: "downloads.format", type: "choice", default: "m4a", options: ["m4a", "mp3", "flac"], section: "downloads", since: "0.1", legacy: "enn.dlFmt" },
  { id: "motion.level", type: "choice", default: "completas", options: ["completas", "suaves", "minimas"], section: "motion", since: "0.2", legacy: "enn.motionLevel",
    panel: { group: "efectos", order: 30, label: "Animaciones", labels: { completas: "Completas", suaves: "Suaves", minimas: "Mínimas" } } },
  // Sprint 4: cuánto rebota la app (por defecto «suave», elegido en el laboratorio)
  { id: "motion.feel", type: "choice", default: "suave", options: ["suave", "medio", "elastico"], section: "motion", since: "0.2", legacy: "enn.motionFeel",
    panel: { group: "efectos", order: 40, label: "Rebote", labels: { suave: "Suave", medio: "Medio", elastico: "Elástico" } } },

  // ---------------------------------------------------------------- Sprint 5: panel de personalización
  // Color
  { id: "color.intensity", type: "slider", default: 100, min: 0, max: 100, step: 5, section: "color", since: "0.2",
    panel: { group: "color", label: "Intensidad del color", unit: "%", hint: "Cuánto tiñe el color de la canción la interfaz" } },
  { id: "color.follow", type: "toggle", default: true, section: "color", since: "0.2",
    panel: { group: "color", label: "Seguir el color de la canción", hint: "Si se apaga, siempre plata" } },
  { id: "color.waves", type: "choice", default: "ola", options: ["ola", "fundido"], section: "color", since: "0.2",
    panel: { group: "color", label: "Al cambiar de canción", labels: { ola: "Ola", fundido: "Solo fundido" } } },
  // Fondo: el video de cada canción (Sprint 6; de fábrica desde el 2026-11-25,
  // a petición del propietario) o uno de los visualizadores
  { id: "background.kind", type: "choice", default: "video", options: ["video", "traza", "cinta", "ninguno"], section: "background", since: "0.2", legacy: "enn.viz", fromLegacy: vizKind,
    oldDefault: "traza", defaultTag: "2026-11-25",
    panel: { group: "fondo", label: "Fondo", control: "segmented", labels: { video: "Video", traza: "Traza", cinta: "Cinta", ninguno: "Ninguno" },
      hint: "Video: el de cada canción; si no tiene, su portada en movimiento" } },
  // Sprint 6, T3–T4 (Ajustes → Videos de fondo): tope de espacio y conexión medida
  { id: "video.capMb", type: "choice", default: "2048", options: ["1024", "2048", "5120", "10240"], section: "background", since: "0.2" },
  { id: "video.metered", type: "toggle", default: false, section: "background", since: "0.2" },
  // 2026-11-25: el propietario pidió más calidad → 1080p de fábrica (antes 480p)
  { id: "video.quality", type: "choice", default: "1080", options: ["480", "720", "1080"], section: "background", since: "0.2",
    panel: { group: "fondo", label: "Calidad del video", labels: { 480: "Ahorro", 720: "Alta", 1080: "Máxima" },
      hint: "Más calidad, más espacio: Máxima (1080p) ≈ 12 MB por canción" } },
  { id: "background.intensity", type: "slider", default: 100, min: 0, max: 100, step: 5, section: "background", since: "0.2",
    panel: { group: "fondo", label: "Intensidad del fondo", unit: "%" } },
  { id: "background.blur", type: "slider", default: 8, min: 0, max: 24, step: 1, section: "background", since: "0.2", legacy: "enn.viz", fromLegacy: legacyJson("blur"),
    panel: { group: "fondo", label: "Desenfoque", unit: "px", hint: "Solo en Simple" } },
  // Efectos: destello de bordes (encendido al 40 %, con limitador; Sprint 5, T5)
  { id: "edge.on", type: "toggle", default: true, section: "edge", since: "0.2",
    panel: { group: "efectos", order: 10, label: "Destello de bordes", hint: "Los bordes se encienden con los golpes de la música. Como mucho 3 veces por segundo" } },
  // 2026-11-24: de fábrica, 10 % (antes 40 %), a petición del propietario
  { id: "edge.intensity", type: "slider", default: 10, min: 0, max: 100, step: 5, section: "edge", since: "0.2", oldDefault: 40, defaultTag: "2026-11-24",
    panel: { group: "efectos", order: 20, label: "Intensidad del destello", unit: "%" } },
  // el aviso de la primera vez que destella (no sale en el panel)
  { id: "edge.noticeSeen", type: "toggle", default: false, section: "edge", since: "0.2" },
  // Radio: el afinador del Sprint 3 (antes, JSON en `enn.radioTuner`)
  { id: "radio.variety", type: "choice", default: 1, options: [0, 1, 2], section: "radioTuner", since: "0.2", legacy: "enn.radioTuner", fromLegacy: legacyJson("variety"),
    panel: { group: "radio", label: "Variedad de artistas", labels: { 0: "Baja", 1: "Media", 2: "Alta" } } },
  { id: "radio.selection", type: "choice", default: 0, options: [-1, 0, 1], section: "radioTuner", since: "0.2", legacy: "enn.radioTuner", fromLegacy: legacyJson("selection"),
    panel: { group: "radio", label: "Selección", labels: { "-1": "Familiar", 0: "Mezcla", 1: "Descubrir" } } },
  { id: "radio.coherence", type: "choice", default: 0, options: [-1, 0, 1], section: "radioTuner", since: "0.2", legacy: "enn.radioTuner", fromLegacy: legacyJson("coherence"),
    panel: { group: "radio", label: "Coherencia", labels: { "-1": "Estricta", 0: "Media", 1: "Aventurera" } } },
  // Recomendaciones (antes, la casilla `enn.recoOff`)
  { id: "reco.frequency", type: "choice", default: "normal", options: ["nunca", "normal", "siempre"], section: "reco", since: "0.2", legacy: "enn.recoOff", fromLegacy: (raw) => (raw === "1" ? "nunca" : "normal"),
    panel: { group: "reco", label: "Tarjeta de recomendaciones", labels: { nunca: "Nunca", normal: "1.ª escucha y cada 3.ª", siempre: "Siempre" } } },
];

const NO_VALIDO = Symbol("no-valido");

/// Número finito desde un número o un texto no vacío; si no, NaN.
function aNumero(raw) {
  if (typeof raw === "number") return raw;
  if (typeof raw === "string" && raw.trim() !== "") return Number(raw);
  return NaN;
}

/// Valida y convierte `raw` según el tipo de la entrada. Devuelve el valor
/// ya normalizado o NO_VALIDO.
function normalizar(entrada, raw) {
  switch (entrada.type) {
    case "toggle":
      if (typeof raw === "boolean") return raw;
      if (raw === "1" || raw === "true") return true;
      if (raw === "0" || raw === "false") return false;
      return NO_VALIDO;
    case "slider": {
      const n = aNumero(raw);
      if (!Number.isFinite(n)) return NO_VALIDO;
      const min = entrada.min ?? -Infinity;
      const max = entrada.max ?? Infinity;
      return Math.min(max, Math.max(min, n));
    }
    case "number": {
      const n = aNumero(raw);
      return Number.isFinite(n) ? n : NO_VALIDO;
    }
    case "choice": {
      const opciones = entrada.options || [];
      // se compara tras convertir al tipo de las opciones (p. ej. "5000" -> 5000)
      const v = typeof opciones[0] === "number" ? aNumero(raw) : raw;
      return opciones.includes(v) ? v : NO_VALIDO;
    }
    case "string":
      return typeof raw === "string" ? raw : NO_VALIDO;
    default:
      return NO_VALIDO;
  }
}

export function createPrefs({ schema = PREFS_SCHEMA, legacyStorage = null, backend = null, cache = null, saveDelayMs = 400 } = {}) {
  const entradas = new Map(schema.map((e) => [e.id, e]));
  const valores = new Map(schema.map((e) => [e.id, e.default]));
  const oyentes = new Map(); // id o "*" -> Set<fn>
  let extras = {}; // claves desconocidas del backend (de una versión futura)
  let timer = null;
  let pendiente = false;
  let hidratado = false; // loadSync() ya puso valores: load() debe avisar de lo que cambie
  // de dónde salió el arranque síncrono: "cache", "legacy" o "none" (nada en
  // el almacén local: primera vez o almacén de WebView borrado)
  let fuente = null;
  // Revisión: sube con cada cambio y viaja con la copia y con el motor. Si se
  // cierra Enn antes de que llegue el guardado al motor, la copia queda más
  // nueva y al volver a abrir gana ella (si no, el motor la pisaría).
  let rev = 0;
  const REV = "_rev";
  const conRev = () => ({ ...extras, ...Object.fromEntries(valores), [REV]: rev });

  /// Copia síncrona: se escribe en cada cambio (unas decenas de claves).
  function escribirCopia() {
    if (!cache) return;
    try {
      cache.set(JSON.stringify(conRev()));
    } catch {
      // copia bloqueada: el motor sigue siendo la verdad
    }
  }
  function leerCopia() {
    if (!cache) return null;
    try {
      const o = JSON.parse(cache.get() ?? "null");
      return o && typeof o === "object" && !Array.isArray(o) ? o : null;
    } catch {
      return null;
    }
  }

  /// Valores de un objeto guardado (copia o motor), validados; lo que no es
  /// del esquema va a `extras`.
  function desdeObjeto(o) {
    const out = new Map();
    for (const [k, v] of Object.entries(o)) {
      if (k === REV) continue;
      const e = entradas.get(k);
      if (!e) {
        extras[k] = v;
        continue;
      }
      const n = normalizar(e, v);
      out.set(k, n === NO_VALIDO ? e.default : n);
    }
    return out;
  }

  /// Lo antiguo (`enn.*`), clave a clave. Devuelve los ids migrados. Con
  /// `solo`, únicamente esas entradas (las que le faltan a una copia antigua).
  function desdeAntiguo(solo = null) {
    const migrated = [];
    for (const e of entradas.values()) {
      if (!e.legacy || (solo && !solo.has(e.id))) continue;
      const bruto = leerAntiguo(e.legacy);
      if (bruto === null || bruto === undefined) continue;
      const v = normalizar(e, e.fromLegacy ? e.fromLegacy(bruto) : bruto);
      if (v === NO_VALIDO) continue;
      valores.set(e.id, v);
      migrated.push(e.id);
    }
    return migrated;
  }

  function leerAntiguo(clave) {
    if (!legacyStorage) return null;
    try {
      return legacyStorage.getItem(clave);
    } catch {
      return null; // almacenamiento bloqueado: como si estuviera vacío
    }
  }

  function avisar(id, valor) {
    for (const clave of [id, "*"]) {
      for (const fn of [...(oyentes.get(clave) || [])]) {
        try {
          fn(valor, id);
        } catch {
          // un oyente que falla no debe impedir a los demás
        }
      }
    }
  }

  async function guardar() {
    timer = null;
    pendiente = false;
    if (!backend) return;
    try {
      await backend.save(conRev());
    } catch {
      // un fallo al guardar no rompe nada: se reintenta con el siguiente cambio
    }
  }

  function programarGuardado() {
    if (!backend) return;
    pendiente = true;
    if (timer !== null) return;
    timer = setTimeout(guardar, saveDelayMs);
    if (timer && typeof timer.unref === "function") timer.unref();
  }

  function cambiar(id, valor) {
    if (Object.is(valores.get(id), valor)) return false;
    valores.set(id, valor);
    rev = Math.max(rev + 1, Date.now());
    escribirCopia();
    avisar(id, valor);
    programarGuardado();
    return true;
  }

  /// Valores de fábrica que cambiaron (ver `oldDefault` en el esquema).
  function cambiosDeFabrica() {
    for (const e of entradas.values()) {
      if (!e.defaultTag) continue;
      const marca = `_def:${e.id}`;
      if (extras[marca] === e.defaultTag) continue;
      extras[marca] = e.defaultTag;
      if (Object.is(valores.get(e.id), e.oldDefault)) cambiar(e.id, e.default);
      else escribirCopia();
    }
  }

  /// Arranque síncrono (antes del primer pintado): la copia; si no hay, lo
  /// antiguo, que queda copiado. No toca el motor.
  function loadSync() {
    hidratado = true;
    const copia = leerCopia();
    if (copia) {
      extras = {};
      rev = Number(copia[REV]) || 0;
      for (const [k, v] of desdeObjeto(copia)) valores.set(k, v);
      fuente = "cache";
      // una copia de una versión anterior no tiene las preferencias nuevas:
      // esas sí se migran de las claves antiguas (p. ej. `enn.recoOff`)
      const faltan = new Set([...entradas.keys()].filter((id) => !Object.hasOwn(copia, id)));
      const migrated = faltan.size ? desdeAntiguo(faltan) : [];
      if (migrated.length) escribirCopia();
      cambiosDeFabrica();
      return { source: fuente, migrated };
    }
    const migrated = desdeAntiguo();
    escribirCopia();
    fuente = migrated.length ? "legacy" : "none";
    cambiosDeFabrica();
    return { source: fuente, migrated };
  }

  async function load() {
    let guardado;
    try {
      guardado = backend ? await backend.load() : null;
    } catch {
      guardado = null;
    }
    if (!guardado || typeof guardado !== "object" || Array.isArray(guardado)) guardado = {};

    if (hidratado) {
      // ya hay valores (copia o antiguo): lo del motor gana clave a clave y se
      // avisa de lo que cambie; si el motor está vacío (primera vez con esta
      // versión), se le pasa todo lo que hay
      if (!Object.keys(guardado).length) {
        programarGuardado();
        return { migrated: [], changed: [] };
      }
      const revMotor = Number(guardado[REV]) || 0;
      // la copia es más nueva (se cerró antes de guardar): gana y se le pasa.
      // Sin almacén local («none») no hay copia que valga: lo escrito hasta
      // ahora son los valores por defecto del arranque, y el motor gana.
      if (fuente !== "none" && rev > revMotor) {
        programarGuardado();
        return { migrated: [], changed: [] };
      }
      rev = Math.max(rev, revMotor);
      const delMotor = desdeObjeto(guardado);
      const changed = [];
      for (const [k, v] of delMotor) {
        if (Object.is(valores.get(k), v)) continue;
        valores.set(k, v);
        changed.push(k);
        avisar(k, v);
      }
      escribirCopia();
      // una preferencia nueva (o de una versión anterior sin ella) se guarda
      if ([...entradas.keys()].some((id) => !Object.hasOwn(guardado, id))) programarGuardado();
      cambiosDeFabrica();
      return { migrated: [], changed };
    }

    extras = {};
    rev = Number(guardado[REV]) || 0;
    for (const [k, v] of Object.entries(guardado)) if (!entradas.has(k) && k !== REV) extras[k] = v;

    const migrated = [];
    for (const e of entradas.values()) {
      if (Object.hasOwn(guardado, e.id)) {
        // lo guardado gana a lo antiguo; si es basura, vuelve el defecto
        const v = normalizar(e, guardado[e.id]);
        valores.set(e.id, v === NO_VALIDO ? e.default : v);
        continue;
      }
      valores.set(e.id, e.default);
      if (!e.legacy) continue;
      const bruto = leerAntiguo(e.legacy);
      if (bruto === null || bruto === undefined) continue;
      const v = normalizar(e, e.fromLegacy ? e.fromLegacy(bruto) : bruto);
      if (v === NO_VALIDO) continue;
      valores.set(e.id, v);
      migrated.push(e.id);
    }
    if (migrated.length) programarGuardado();
    cambiosDeFabrica();
    return { migrated };
  }

  function get(id) {
    return valores.get(id);
  }

  function set(id, value) {
    const e = entradas.get(id);
    if (!e) return false;
    const v = normalizar(e, value);
    if (v === NO_VALIDO) return false;
    return cambiar(id, v);
  }

  function reset(idOrSection) {
    for (const e of entradas.values()) {
      if (e.id === idOrSection || e.section === idOrSection) cambiar(e.id, e.default);
    }
  }

  function all() {
    return Object.fromEntries(valores);
  }

  function on(idOrStar, fn) {
    let set_ = oyentes.get(idOrStar);
    if (!set_) oyentes.set(idOrStar, (set_ = new Set()));
    set_.add(fn);
    return () => set_.delete(fn);
  }

  async function flush() {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (pendiente) await guardar();
  }

  return { loadSync, load, get, set, reset, all, on, flush };
}
