// Destello de bordes (Sprint 5, T5).
//
// Un resplandor plateado (mezclado con el color de la canción) nace en los
// bordes de la ventana con los golpes de la música y se apaga enseguida. Solo
// en Simple. La señal son los ataques que el motor ya calcula para el
// visualizador (`on` de get_viz_frame): coste de análisis extra, cero.
//
// Seguridad (WCAG 2.3.1): como mucho 3 destellos por segundo y 350 ms entre
// dos; brillo acotado (opacidad ≤ 0,35 con la intensidad por defecto, nunca
// por encima de 0,6); apagado con Mínimas y con «reducir movimiento».
//
// Módulo sin DOM: el dibujo lo hace quien llama (`apply` recibe la opacidad
// de cada borde). Importable desde Node (ui/tests/edgeflash.test.js).

export const MAX_PER_SEC = 3;
export const MIN_GAP_MS = 350;
const ATTACK_MS = 30;
const DECAY_MS = 280; // ~95 % apagado
const TAU = DECAY_MS / 3;
/// Peso de cada banda en la fuerza que manda el motor (ON_W en viz.rs):
/// se divide para comparar las tres en la misma escala (0,3–1).
const BAND_W = [1, 0.6, 0.35];
/// Por debajo de esto (fuerza normalizada) nunca hay destello: voz, música
/// casi en silencio.
const FLOOR = 0.45;
/// Cuánto tiene que destacar un golpe sobre la media reciente de su banda.
const K_DEV = 0.6;
const MARGIN = 0.03;
const ALPHA = 0.12;
const MAX_OPACITY = 0.6;
const DEFAULT_OPACITY = 0.35; // con la intensidad por defecto (40 %)

/// Limitador: `allow(t)` (ms) dice si puede empezar un destello en `t`.
export function createLimiter() {
  const hechos = [];
  return {
    allow(t) {
      const prev = hechos[hechos.length - 1];
      if (prev !== undefined && t - prev < MIN_GAP_MS) return false;
      while (hechos.length && t - hechos[0] >= 1000) hechos.shift();
      if (hechos.length >= MAX_PER_SEC) return false;
      hechos.push(t);
      return true;
    },
  };
}

/// Umbral adaptativo por banda: un golpe pasa si supera el suelo y destaca
/// sobre la media reciente (más una parte de su desviación). Así una canción
/// densa no está destellando siempre y una suave también tiene sus momentos.
export function createThreshold() {
  const m = [0.5, 0.5, 0.5];
  const d = [0.1, 0.1, 0.1];
  return {
    pass(band, strength) {
      const b = band | 0;
      const x = strength / (BAND_W[b] ?? 1);
      const ok = x >= FLOOR && x > m[b] + K_DEV * d[b] + MARGIN;
      d[b] += (Math.abs(x - m[b]) - d[b]) * ALPHA;
      m[b] += (x - m[b]) * ALPHA;
      return ok;
    },
  };
}

/// Forma del destello a los `ms` de empezar: sube en 30 ms y cae de forma
/// exponencial en unos 280 ms.
export function envelope(ms) {
  if (ms <= 0) return 0;
  if (ms < ATTACK_MS) return ms / ATTACK_MS;
  return Math.exp(-(ms - ATTACK_MS) / TAU);
}

/// Qué bordes enciende cada banda: graves abajo y a los lados; medios a los
/// lados; agudos arriba, más tenue.
export function edgesFor(band) {
  if (band === 0) return { top: 0, bottom: 1, left: 0.7, right: 0.7 };
  if (band === 1) return { top: 0, bottom: 0.35, left: 0.6, right: 0.6 };
  return { top: 0.55, bottom: 0, left: 0, right: 0 };
}

/// Brillo máximo de un destello: intensidad del panel (0–1) y fuerza del
/// golpe (0–1, normalizada).
export function peakOpacity(intensity, strength) {
  const base = Math.min(MAX_OPACITY, (DEFAULT_OPACITY * Math.max(0, intensity)) / 0.4);
  const s = Math.max(0, Math.min(1, strength));
  return base * (0.55 + 0.45 * s);
}

/// ¿Se dibuja? Solo en Simple, fuera de mini, sonando, con la ventana a la
/// vista, sin Mínimas ni «reducir movimiento», encendido y con intensidad.
export function shouldRun({ mode, mini, playing, hidden, still, on, intensity }) {
  return mode === "simple" && !mini && playing && !hidden && !still && on && intensity > 0;
}

const CERO = Object.freeze({ top: 0, bottom: 0, left: 0, right: 0 });

/// Controlador. `apply(v)` pinta la opacidad de cada borde; `onStart(t)`
/// (opcional) avisa de cada destello que empieza (para el aviso de la primera
/// vez y para las pruebas).
export function createEdgeFlash({ apply, onStart = () => {} }) {
  const lim = createLimiter();
  const thr = createThreshold();
  let flashes = [];
  let lit = false;

  return {
    /// Ataques del análisis (`t` en segundos, al llegar) y el adelanto `la`
    /// (s) con el que llega el análisis: el destello cae cuando suena.
    push(onsets, la, intensity) {
      for (const o of onsets) {
        const at = Math.round(o.t * 1000 + la * 1000);
        if (!thr.pass(o.b, o.s)) continue;
        if (!lim.allow(at)) continue;
        const x = o.s / (BAND_W[o.b] ?? 1);
        flashes.push({ t0: at, peak: peakOpacity(intensity, x), w: edgesFor(o.b) });
        onStart(at);
      }
    },
    /// Fotograma en `t` (ms). Devuelve si queda algo por dibujar.
    tick(t) {
      flashes = flashes.filter((f) => t - f.t0 < ATTACK_MS + DECAY_MS * 2);
      if (!flashes.length) {
        if (lit) {
          lit = false;
          apply({ ...CERO });
        }
        return false;
      }
      const v = { top: 0, bottom: 0, left: 0, right: 0 };
      for (const f of flashes) {
        const e = f.peak * envelope(t - f.t0);
        for (const k of Object.keys(v)) v[k] = Math.max(v[k], e * f.w[k]);
      }
      lit = true;
      apply(v);
      return true;
    },
    /// Apaga todo ya (pausa, Studio, ventana oculta…).
    clear() {
      flashes = [];
      if (lit) {
        lit = false;
        apply({ ...CERO });
      }
    },
  };
}
