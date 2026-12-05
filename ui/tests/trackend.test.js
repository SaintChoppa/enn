import { test } from "node:test";
import assert from "node:assert/strict";
import { trackEnd } from "../trackend.js";

test("el final de verdad (la cuenta sube) pasa a la siguiente", () => {
  assert.deepEqual(trackEnd(3, true, { state: "idle", ended: 4 }), { ended: true, seq: 4 });
});

test("cerrar la ventana o Ctrl+Alt+S (reposo sin final) no pasa de canción", () => {
  // stop: el motor queda sin pista y la cuenta no cambia
  assert.deepEqual(trackEnd(3, true, { state: "idle", path: null, ended: 3 }), { ended: false, seq: 3 });
  // pausa (cerrar ahora pausa): ni siquiera es reposo
  assert.equal(trackEnd(3, true, { state: "paused", ended: 3 }).ended, false);
});

test("al arrancar no hay cuenta anterior: no se inventa un final", () => {
  assert.deepEqual(trackEnd(null, true, { state: "idle", ended: 7 }), { ended: false, seq: 7 });
});

test("sin estar sonando antes, no es un final; con crossfade la cuenta sube sin reposo", () => {
  assert.equal(trackEnd(3, false, { state: "idle", ended: 4 }).ended, false);
  assert.deepEqual(trackEnd(3, true, { state: "playing", ended: 4 }), { ended: false, seq: 4 });
});

test("un estado sin cuenta conserva la anterior", () => {
  assert.deepEqual(trackEnd(5, true, { state: "idle" }), { ended: false, seq: 5 });
  assert.deepEqual(trackEnd(5, true, null), { ended: false, seq: 5 });
});
