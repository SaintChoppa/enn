import { test } from "node:test";
import assert from "node:assert/strict";
import { toastKind, toastMs, plural } from "../toastkit.js";

test("los fallos salen como error; lo demás, como aviso", () => {
  assert.equal(toastKind("No se pudo guardar: disco lleno"), "error");
  assert.equal(toastKind("Error al indexar: x"), "error");
  assert.equal(toastKind("Ninguno se pudo leer: ?"), "error");
  assert.equal(toastKind("Agregada a la cola"), "info");
  assert.equal(toastKind("Radio apagada"), "info");
  assert.equal(toastKind(""), "info");
});

test("los largos y los errores duran más, con tope", () => {
  assert.equal(toastMs("Agregada a la cola", "info"), 2600);
  assert.ok(toastMs("x".repeat(120), "info") > 2600);
  assert.ok(toastMs("No se pudo", "error") > toastMs("No se pudo", "info"));
  assert.equal(toastMs("x".repeat(1000), "error"), 6000);
});

test("plural sin «(es)»", () => {
  assert.equal(plural(1, "canción agregada", "canciones agregadas"), "1 canción agregada");
  assert.equal(plural(0, "canción agregada", "canciones agregadas"), "0 canciones agregadas");
  assert.equal(plural(5, "archivo", "archivos"), "5 archivos");
});
