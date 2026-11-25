// Destello de bordes (Sprint 5, T5): limitador, umbral, envolvente y cuándo
// se dibuja. Lógica pura: los «elementos» son un objeto que recibe opacidades.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_PER_SEC,
  MIN_GAP_MS,
  createLimiter,
  createThreshold,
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

test("umbral adaptativo: una canción densa y pareja casi no destella", () => {
  const th = createThreshold();
  let pasan = 0;
  for (let i = 0; i < 400; i++) if (th.pass(0, 0.8)) pasan++;
  assert.ok(pasan < 400 * 0.05, `${pasan} de 400`);
});

test("umbral adaptativo: en una canción suave los golpes que destacan sí pasan", () => {
  const th = createThreshold();
  const r = rng(3);
  let pasan = 0;
  for (let i = 0; i < 400; i++) {
    const golpe = i % 10 === 0;
    if (th.pass(0, golpe ? 0.75 : 0.35 + r() * 0.05) && golpe) pasan++;
  }
  assert.ok(pasan >= 30, `solo ${pasan} de 40 golpes`);
});

test("umbral: lo muy flojo (voz, música casi en silencio) nunca fuerza un destello", () => {
  const th = createThreshold();
  for (let i = 0; i < 200; i++) assert.equal(th.pass(1, 0.6 * 0.3), false);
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

test("el controlador: 10 000 ataques al azar respetan la norma y la luz se apaga sola", () => {
  const r = rng(11);
  const starts = [];
  let last = { top: 0, bottom: 0, left: 0, right: 0 };
  const fx = createEdgeFlash({ apply: (v) => (last = v), onStart: (t) => starts.push(t) });
  let t = 0;
  for (let i = 0; i < 10_000; i++) {
    t += r() * 90;
    // el análisis llega 90 ms antes de que suene: se enciende al sonar
    fx.push([{ b: Math.floor(r() * 3), s: 0.3 + r() * 0.7, t: t / 1000 }], 0.09, 0.4);
    fx.tick(t);
  }
  assert.ok(starts.length > 50, `solo ${starts.length}`);
  cumpleLaNorma(starts);
  for (const v of Object.values(last)) assert.ok(v <= 0.35 + 1e-9);
  // un segundo sin ataques: todo a cero y nada que dibujar
  assert.equal(fx.tick(t + 1000), false);
  assert.deepEqual(last, { top: 0, bottom: 0, left: 0, right: 0 });
});

test("el destello cae en el momento en que suena (análisis + adelanto)", () => {
  const starts = [];
  const fx = createEdgeFlash({ apply() {}, onStart: (t) => starts.push(t) });
  fx.push([{ b: 0, s: 1, t: 2 }], 0.09, 0.4);
  assert.deepEqual(starts, [2090]);
});
