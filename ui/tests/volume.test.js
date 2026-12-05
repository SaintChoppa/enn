// Barra de volumen (2026-11-24): curva perceptiva y sin tramo muerto.
import { test } from "node:test";
import assert from "node:assert/strict";
import { gainFor, posFor, masterFor, posForMaster, MASTER_MAX } from "../volume.js";

const dB = (g) => 20 * Math.log10(g);

test("los extremos: 0 calla, 100 es el nivel real, 150 son +6 dB", () => {
  assert.equal(gainFor(0), 0);
  assert.equal(gainFor(100), 1);
  assert.ok(Math.abs(dB(gainFor(150)) - 6) < 0.01);
});

test("curva perceptiva: la mitad de la barra ya baja de verdad (antes, −6 dB)", () => {
  assert.ok(dB(gainFor(50)) < -15, `${dB(gainFor(50))}`);
  // cada tramo de la barra cambia el volumen de forma pareja de oído: del
  // 50 al 100 hay tanto recorrido como del 10 al 50, no casi nada
  assert.ok(dB(gainFor(100)) - dB(gainFor(50)) > 15);
  let prev = -Infinity;
  for (let p = 1; p <= 150; p++) {
    const g = gainFor(p);
    assert.ok(g > prev, `no sube en ${p}`);
    prev = g;
  }
});

test("ida y vuelta: la posición de un volumen es la misma", () => {
  for (const p of [0, 1, 7, 33, 50, 80, 100, 101, 120, 150]) assert.ok(Math.abs(posFor(gainFor(p)) - p) < 1e-6, String(p));
});

test("sin tramo muerto: con la canción normalizada hasta −12 dB, toda la barra sube el volumen", () => {
  for (const normDb of [0, -6, -9, -12]) {
    const factor = 10 ** (normDb / 20);
    let prev = -1;
    for (let p = 1; p <= 150; p++) {
      const m = masterFor(p, factor);
      assert.ok(m > prev, `normalización ${normDb} dB: no sube en ${p} (${m})`);
      assert.ok(m <= MASTER_MAX);
      prev = m;
    }
  }
});

test("la barra enseña lo que se oye: posición desde el volumen guardado y la normalización", () => {
  const factor = 10 ** (-6 / 20);
  assert.equal(posForMaster(masterFor(80, factor), factor), 80);
  assert.equal(posForMaster(1, 1), 100);
  assert.equal(posForMaster(0, 1), 0);
});
