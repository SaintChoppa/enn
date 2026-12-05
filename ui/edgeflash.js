// Destello de bordes (Sprint 5, T5).
//
// Un resplandor plateado (mezclado con el color de la canción) nace en los
// bordes de la ventana A CADA PULSO de la canción y se apaga enseguida. Solo
// en Simple.
//
// Al compás (2026-11-24, petición del propietario): el tempo es el BPM de la
// canción (Deezer, Sprint 3; `track_bpm`) y, si no se sabe, se estima de los
// golpes de graves. Los golpes de graves (los ataques que el motor ya calcula
// para el visualizador, `on` de get_viz_frame) colocan el pulso en su sitio:
// sin ellos sería el tempo bueno pero a destiempo. Sin golpes un rato, quieto.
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
/// Cuánto se corrige la fase del pulso hacia cada golpe de graves (0–1).
const PHASE_PULL = 0.35;
/// Un golpe a más de esta fracción del pulso no cuenta (contratiempo); tres
/// seguidos así = la música saltó (buscar en la barra): se vuelve a enganchar.
const LOCK_WINDOW = 0.2;
/// Sin ningún golpe este rato (o 3 pulsos, lo que sea más), no hay pulso.
const QUIET_MS = 2500;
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

/// Periodo del pulso (ms) para `bpm`. Si los pulsos fueran más seguidos que
/// lo que permite la norma (350 ms, por encima de ~171 BPM), a medio tiempo.
/// BPM que no es creíble → null.
export function beatPeriod(bpm) {
  const b = Number(bpm);
  if (!Number.isFinite(b) || b < 40 || b > 250) return null;
  let p = 60000 / b;
  while (p < MIN_GAP_MS) p *= 2;
  return p;
}

/// Tempo estimado (periodo en ms) de una lista de golpes de graves (ms, en
/// orden). Cada intervalo (entre golpes seguidos y saltando uno) se lleva a
/// 350–1000 ms doblando o partiendo por la mitad, y gana el grupo con más
/// votos (a ±3 %). Con menos de 5 votos, no se sabe.
export function estimatePeriod(times) {
  const iv = [];
  for (let i = 1; i < times.length; i++) {
    for (const j of [i - 1, i - 2]) {
      if (j < 0) continue;
      let x = times[i] - times[j];
      if (!(x > 0)) continue;
      while (x < MIN_GAP_MS) x *= 2;
      while (x >= 1000) x /= 2;
      iv.push(x);
    }
  }
  let best = null;
  for (const c of iv) {
    const near = iv.filter((x) => Math.abs(x - c) <= c * 0.03);
    if (!best || near.length > best.length) best = near;
  }
  if (!best || best.length < 5) return null;
  return best.reduce((a, b) => a + b, 0) / best.length;
}

/// Reloj del pulso. `setBpm` al empezar cada canción (null = estimarlo);
/// `onset(t, banda, fuerza)` con cada golpe (ms, en el tiempo en que suena);
/// `next(t)` = siguiente pulso después de `t`, o null (sin tempo, sin fase o
/// en silencio).
export function createBeatClock() {
  let period = null;
  let fromBpm = false;
  let phase = null;
  let lastHit = -Infinity;
  let misses = 0;
  const bass = [];
  return {
    setBpm(bpm) {
      period = beatPeriod(bpm);
      fromBpm = period !== null;
      phase = null;
      misses = 0;
      lastHit = -Infinity;
      bass.length = 0;
    },
    onset(t, band) {
      lastHit = Math.max(lastHit, t); // cualquier golpe dice que hay música
      if (band !== 0) return; // solo los graves marcan el pulso
      if (!fromBpm) {
        bass.push(t);
        if (bass.length > 24) bass.shift();
        const est = estimatePeriod(bass);
        if (est) period = est;
      }
      if (!period) return;
      if (phase === null) {
        phase = t;
        return;
      }
      const k = Math.round((t - phase) / period);
      const pred = phase + k * period;
      const err = t - pred;
      if (Math.abs(err) <= LOCK_WINDOW * period) {
        phase = pred + PHASE_PULL * err;
        misses = 0;
      } else if (++misses >= 3) {
        phase = t;
        misses = 0;
      }
    },
    next(t) {
      if (!period || phase === null) return null;
      if (t - lastHit > Math.max(QUIET_MS, 3 * period)) return null;
      const k = Math.floor((t - phase) / period) + 1;
      return phase + k * period;
    },
    period: () => period,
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
/// vez y para las pruebas). Quien lo usa programa `fire` en cada `nextBeat`.
export function createEdgeFlash({ apply, onStart = () => {} }) {
  const lim = createLimiter();
  const clock = createBeatClock();
  const recent = []; // golpes recientes { t, x }: lo fuerte que es cada pulso
  let flashes = [];
  let lit = false;

  return {
    /// Al empezar cada canción: su BPM (null = estimarlo de los graves).
    setBpm(bpm) {
      clock.setBpm(bpm);
      recent.length = 0;
    },
    /// Ataques del análisis (`t` en segundos, al llegar) y el adelanto `la`
    /// (s) con el que llega: se colocan en el tiempo en que suenan.
    push(onsets, la = 0) {
      for (const o of onsets) {
        const at = Math.round(o.t * 1000 + la * 1000);
        clock.onset(at, o.b);
        recent.push({ t: at, x: o.s / (BAND_W[o.b] ?? 1) });
      }
      if (recent.length > 64) recent.splice(0, recent.length - 64);
    },
    /// Siguiente pulso después de `t` (ms), o null.
    nextBeat(t) {
      return clock.next(t);
    },
    /// Periodo del pulso en uso (ms), o null.
    period: () => clock.period(),
    /// Destello del pulso de `t`, tan fuerte como el golpe que haya en él
    /// (si no hay golpe justo ahí, uno medio). El limitador manda.
    fire(t, intensity) {
      if (!lim.allow(t)) return false;
      const win = (clock.period() || 500) * 0.15;
      let acc = 0;
      for (const r of recent) if (Math.abs(r.t - t) <= win) acc = Math.max(acc, r.x);
      flashes.push({ t0: t, peak: peakOpacity(intensity, acc || 0.5), w: edgesFor(0) });
      onStart(t);
      return true;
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
