// Sprint 5, T4: la intensidad del color escala el tinte; al 0 % todo es plata.
import { test } from "node:test";
import assert from "node:assert/strict";
import { paletteVars, SILVER } from "../palette.js";

const ROJO = { h: 0, accent: [200, 40, 40], accent2: [150, 30, 30], grey: false };
const alpha = (v) => Number(/,\s*([\d.]+)\)$/.exec(v)[1]);

test("al 100 % el tinte es el de siempre", () => {
  const v = paletteVars(ROJO, 1);
  assert.equal(v["--accent"], "rgb(200, 40, 40)");
  assert.equal(alpha(v["--tint"]), 0.055);
  assert.equal(alpha(v["--tint-strong"]), 0.1);
  assert.equal(alpha(v["--halo"]), 0.3);
});

test("al 50 % el tinte, el halo y los fondos suaves pesan la mitad; el acento no cambia", () => {
  const v = paletteVars(ROJO, 0.5);
  assert.equal(v["--accent"], "rgb(200, 40, 40)");
  assert.ok(Math.abs(alpha(v["--tint"]) - 0.0275) < 1e-6);
  assert.ok(Math.abs(alpha(v["--halo"]) - 0.15) < 1e-6);
  assert.ok(Math.abs(alpha(v["--accent-soft"]) - 0.08) < 1e-6);
});

test("al 0 % la interfaz queda en plata", () => {
  assert.deepEqual(paletteVars(ROJO, 0), paletteVars(SILVER, 1));
});

test("la plata no tiñe a ninguna intensidad", () => {
  assert.equal(paletteVars(SILVER, 1)["--tint"], "rgba(0, 0, 0, 0)");
});
