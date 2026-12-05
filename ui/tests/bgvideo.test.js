import { test } from "node:test";
import assert from "node:assert/strict";
import { layerFor, syncStep, driftAt, DRIFT_S } from "../bgvideo.js";

const base = { hasVideo: true, mode: "simple", idle: false, mini: false, hidden: false };

test("la capa de cada estado de la app", () => {
  assert.equal(layerFor({ ...base, idle: true }), "sharp", "Simple en reposo: nítido");
  assert.equal(layerFor(base), "blur", "Simple en uso: borroso");
  assert.equal(layerFor({ ...base, mode: "studio" }), "blur", "Studio: borroso");
  assert.equal(layerFor({ ...base, mode: "studio", idle: true }), "blur", "Studio siempre borroso");
  assert.equal(layerFor({ ...base, mini: true }), "off", "mini: apagado");
  assert.equal(layerFor({ ...base, hidden: true, idle: true }), "off", "ventana oculta: apagado");
  assert.equal(layerFor({ ...base, hasVideo: false, idle: true }), "off", "sin video ni carátula: nada");
});

test("portada viva, modo de fondo e intensidad", () => {
  assert.equal(layerFor({ ...base, hasVideo: false, hasCover: true }), "cover", "sin video: su portada en movimiento");
  assert.equal(layerFor({ ...base, hasCover: true, idle: true }), "sharp", "con video, el video manda");
  assert.equal(layerFor({ ...base, videoMode: false }), "off", "con Traza, Cinta o Ninguno no hay video");
  assert.equal(layerFor({ ...base, hasVideo: false, hasCover: true, videoMode: false }), "off");
  assert.equal(layerFor({ ...base, k: 0 }), "off", "intensidad 0: nada (ni decodifica)");
  assert.equal(layerFor({ ...base, hasVideo: false, hasCover: true, mini: true }), "off", "mini: nada");
});

test("sincronía: salto si va muy desfasado, velocidad si poco, nada si va bien", () => {
  assert.deepEqual(syncStep(5), { rate: 1, jump: true });
  assert.deepEqual(syncStep(-0.6), { rate: 1, jump: true });
  assert.deepEqual(syncStep(0.2), { rate: 0.97, jump: false }, "el video va por delante: más despacio");
  assert.deepEqual(syncStep(-0.2), { rate: 1.03, jump: false }, "va por detrás: más deprisa");
  assert.deepEqual(syncStep(0.01, 0.97), { rate: 1, jump: false }, "por debajo de 20 ms: velocidad normal");
  assert.deepEqual(syncStep(0.05, 0.97), { rate: 0.97, jump: false }, "entre 20 y 80 ms sigue corrigiendo");
  assert.equal(syncStep(0.025, 0.97).rate, 0.975, "cerca del final, proporcional");
  assert.deepEqual(syncStep(0.05, 1), { rate: 1, jump: false }, "entre 20 y 80 ms, si no corregía, no empieza");
  assert.deepEqual(syncStep(NaN), { rate: 1, jump: true });
});

test("sincronía con relojes simulados: converge por debajo de 20 ms sin oscilar", () => {
  for (const start of [0.3, -0.3, 0.09, -0.45]) {
    let drift = start, rate = 1, sign = Math.sign(start), flips = 0;
    for (let s = 0; s < 40; s++) {
      const st = syncStep(drift, rate);
      rate = st.rate;
      if (st.jump) drift = 0;
      // un segundo de reloj: el video avanza `rate` s, el audio 1 s
      drift += rate - 1;
      if (Math.sign(drift) !== sign && Math.abs(drift) > 0.02) { flips++; sign = Math.sign(drift); }
    }
    assert.ok(Math.abs(drift) < 0.02, `desde ${start}: queda en ${drift}`);
    assert.ok(flips <= 1, `desde ${start}: oscila (${flips})`);
  }
});

test("un salto de 5 s se resuelve con una sola recolocación", () => {
  let jumps = 0, drift = 5, rate = 1;
  for (let s = 0; s < 10; s++) {
    const st = syncStep(drift, rate);
    if (st.jump) { jumps++; drift = 0; }
    rate = st.rate;
    drift += rate - 1;
  }
  assert.equal(jumps, 1);
});

test("portada viva: el vaivén va y vuelve, suave en los extremos", () => {
  assert.equal(driftAt(0), 0);
  assert.ok(Math.abs(driftAt(DRIFT_S) - 1) < 1e-9, "al final de la ida, en el otro extremo");
  assert.ok(Math.abs(driftAt(2 * DRIFT_S)) < 1e-9, "y de vuelta al principio");
  assert.ok(Math.abs(driftAt(DRIFT_S / 2) - 0.5) < 1e-9);
  // suave: cerca de los extremos se mueve muy poco por paso (15 por segundo)
  assert.ok(driftAt(1 / 15) < 0.001);
});
