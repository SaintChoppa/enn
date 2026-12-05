// Destello de bordes (Sprint 5, T5): limitador, umbral, envolvente y cuándo
// se dibuja. Lógica pura: los «elementos» son un objeto que recibe opacidades.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_PER_SEC,
  MIN_GAP_MS,
  createLimiter,
  beatPeriod,
  estimatePeriod,
  createBeatClock,
  envelope,
  edgesFor,
  peakOpacity,
  shouldRun,
  createEdgeFlash,
} from "../edgeflash.js";

/// Generador pseudoaleatorio con semilla (las pruebas siempre iguales).
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/// Comprueba la norma: nunca dos a menos de MIN_GAP_MS ni más de MAX_PER_SEC en un segundo.
function cumpleLaNorma(tiempos) {
  for (let i = 1; i < tiempos.length; i++) {
    assert.ok(tiempos[i] - tiempos[i - 1] >= MIN_GAP_MS, `dos a ${tiempos[i] - tiempos[i - 1]} ms`);
  }
  let j = 0;
  for (let i = 0; i < tiempos.length; i++) {
    while (tiempos[i] - tiempos[j] >= 1000) j++;
    assert.ok(i - j + 1 <= MAX_PER_SEC, `${i - j + 1} destellos en un segundo`);
  }
}

test("la norma de seguridad: 3 por segundo como mucho y 350 ms entre dos (WCAG 2.3.1)", () => {
  assert.equal(MAX_PER_SEC, 3);
  assert.equal(MIN_GAP_MS, 350);
});

test("limitador: con 10 000 ataques al azar nunca se pasa", () => {
  const r = rng(7);
  const lim = createLimiter();
  const ok = [];
  let t = 0;
  for (let i = 0; i < 10_000; i++) {
    t += r() * 120; // ataques muy seguidos: de 0 a 120 ms entre uno y otro
    if (lim.allow(t)) ok.push(t);
  }
  assert.ok(ok.length > 100, `solo ${ok.length}`);
  cumpleLaNorma(ok);
});

test("limitador: ataques simultáneos (los tres bandas a la vez) cuentan como uno", () => {
  const lim = createLimiter();
  assert.equal(lim.allow(1000), true);
  assert.equal(lim.allow(1000), false);
  assert.equal(lim.allow(1349), false);
  assert.equal(lim.allow(1350), true);
});

test("envolvente: sube en 30 ms y cae en ~280 ms", () => {
  assert.equal(envelope(-5), 0);
  assert.equal(envelope(0), 0);
  assert.ok(Math.abs(envelope(15) - 0.5) < 1e-9);
  assert.equal(envelope(30), 1);
  assert.ok(envelope(30 + 280) <= 0.06, `${envelope(310)}`);
  let prev = 1;
  for (let ms = 40; ms <= 400; ms += 10) {
    const v = envelope(ms);
    assert.ok(v < prev, `no baja en ${ms}`);
    prev = v;
  }
});

test("bordes: graves abajo y a los lados; agudos arriba y más tenue", () => {
  const g = edgesFor(0);
  assert.ok(g.bottom === 1 && g.left > 0 && g.right > 0 && g.top === 0);
  const a = edgesFor(2);
  assert.ok(a.top > 0 && a.top < g.bottom && a.bottom === 0);
});

test("brillo: al 40 % por defecto nunca pasa de 0,35; ni al 100 % de 0,6", () => {
  assert.ok(Math.abs(peakOpacity(0.4, 1) - 0.35) < 1e-9);
  assert.ok(peakOpacity(0.4, 0.5) < 0.35);
  assert.ok(peakOpacity(1, 1) <= 0.6);
  assert.equal(peakOpacity(0, 1), 0);
});

test("solo en Simple, sonando, con la ventana a la vista y sin Mínimas", () => {
  const ok = { mode: "simple", mini: false, playing: true, hidden: false, still: false, on: true, intensity: 40 };
  assert.equal(shouldRun(ok), true);
  for (const k of [{ mode: "studio" }, { mini: true }, { playing: false }, { hidden: true }, { still: true }, { on: false }, { intensity: 0 }]) {
    assert.equal(shouldRun({ ...ok, ...k }), false, JSON.stringify(k));
  }
});

// ---------------------------------------------------------------- al compás (2026-11-24)

/// Ataques de graves en los pulsos de `bpm` desde `t0` (ms), con un poco de
/// imprecisión y algún golpe a destiempo, como en la música de verdad.
function graves(bpm, t0, n, r, { jitter = 12, extra = true } = {}) {
  const p = 60000 / bpm;
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push(t0 + i * p + (r() - 0.5) * 2 * jitter);
    if (extra && i % 3 === 1) out.push(t0 + i * p + p * 0.5 + (r() - 0.5) * 20); // contratiempo
  }
  return out.sort((a, b) => a - b);
}

test("periodo del pulso: el BPM de la canción; por encima de ~171 BPM, a medio tiempo", () => {
  assert.equal(beatPeriod(120), 500);
  assert.ok(Math.abs(beatPeriod(81) - 740.74) < 0.01);
  assert.equal(beatPeriod(200), 600, "200 BPM: 300 ms < 350 → cada dos pulsos");
  for (const b of [null, undefined, 0, NaN, -5, 1000]) assert.equal(beatPeriod(b), null, String(b));
});

test("sin BPM conocido: se estima de los graves (con contratiempos y algo de imprecisión)", () => {
  const r = rng(21);
  const p = estimatePeriod(graves(128, 1000, 16, r));
  assert.ok(p && Math.abs(p - 60000 / 128) / (60000 / 128) < 0.02, `periodo ${p}`);
  assert.equal(estimatePeriod([1000, 1500]), null, "con dos golpes no se sabe");
});

test("con BPM: se engancha a los graves y los pulsos caen sobre ellos", () => {
  const r = rng(4);
  const c = createBeatClock();
  c.setBpm(120);
  const hits = graves(120, 1000, 20, r);
  for (const t of hits) c.onset(t, 0, 0.8);
  // los pulsos siguientes caen a ±25 ms de donde están de verdad (1000 + 500·k)
  let t = hits.at(-1);
  for (let i = 0; i < 4; i++) {
    const nb = c.next(t);
    const real = 1000 + Math.round((nb - 1000) / 500) * 500;
    assert.ok(Math.abs(nb - real) <= 25, `pulso en ${nb}, el real en ${real}`);
    t = nb;
  }
});

test("sin BPM: también va al compás, con el tempo estimado", () => {
  const r = rng(9);
  const c = createBeatClock();
  c.setBpm(null);
  const hits = graves(96, 0, 24, r);
  for (const t of hits) c.onset(t, 0, 0.8);
  const p = 60000 / 96;
  const nb = c.next(hits.at(-1));
  const real = Math.round(nb / p) * p;
  assert.ok(Math.abs(nb - real) <= 30, `pulso en ${nb}, el real en ${real}`);
});

test("en silencio (sin golpes un rato) no hay pulso; vuelve con la música", () => {
  const c = createBeatClock();
  c.setBpm(120);
  for (let i = 0; i < 8; i++) c.onset(1000 + i * 500, 0, 0.8);
  assert.notEqual(c.next(4600), null);
  assert.equal(c.next(1000 + 7 * 500 + 3000), null, "3 s sin nada: quieto");
  c.onset(8000, 0, 0.8);
  assert.notEqual(c.next(8000), null);
});

test("si la música salta (buscar en la barra), se vuelve a enganchar en pocos golpes", () => {
  const c = createBeatClock();
  c.setBpm(120);
  for (let i = 0; i < 10; i++) c.onset(1000 + i * 500, 0, 0.8);
  // salto: los pulsos ahora caen 230 ms más tarde
  for (let i = 0; i < 6; i++) c.onset(6230 + i * 500, 0, 0.8);
  const nb = c.next(8730);
  assert.ok(Math.abs(nb - 9230) <= 30, `pulso en ${nb}, debería ser 9230`);
});

test("el controlador al compás: 10 000 pulsos al azar respetan la norma y la luz se apaga sola", () => {
  const r = rng(11);
  const starts = [];
  let last = { top: 0, bottom: 0, left: 0, right: 0 };
  const fx = createEdgeFlash({ apply: (v) => (last = v), onStart: (t) => starts.push(t) });
  let t = 1000;
  let bpm = 120;
  fx.setBpm(bpm);
  for (let i = 0; i < 10_000; i++) {
    if (i % 400 === 0) fx.setBpm((bpm = 70 + Math.floor(r() * 140))); // otra canción
    fx.push([{ b: 0, s: 0.3 + r() * 0.7, t: t / 1000 }], 0, 0.4);
    const nb = fx.nextBeat(t);
    if (nb !== null) {
      fx.fire(nb, 0.4);
      fx.tick(nb);
    }
    t += (60000 / bpm) * (0.9 + r() * 0.2);
  }
  assert.ok(starts.length > 1000, `solo ${starts.length}`);
  cumpleLaNorma(starts);
  for (const v of Object.values(last)) assert.ok(v <= 0.35 + 1e-9);
  assert.equal(fx.tick(t + 2000), false);
  assert.deepEqual(last, { top: 0, bottom: 0, left: 0, right: 0 });
});

test("el pulso se mide en el tiempo en que suena: análisis + adelanto", () => {
  const fx = createEdgeFlash({ apply() {} });
  fx.setBpm(120);
  // el análisis llega 90 ms antes de que suene: el golpe es en 2090
  for (let i = 0; i < 6; i++) fx.push([{ b: 0, s: 1, t: 2 + i * 0.5 }], 0.09, 0.4);
  const nb = fx.nextBeat(2090 + 5 * 500);
  assert.ok(Math.abs(nb - (2090 + 6 * 500)) <= 5, `pulso en ${nb}`);
});
