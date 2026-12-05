import { test } from "node:test";
import assert from "node:assert/strict";
import { isOfflineError, previewErrorText } from "../search.js";

// Prueba sin conexión (2026-11-26): los textos que da el motor sin red
test("reconoce los errores por falta de red", () => {
  assert.ok(isOfflineError("no hay conexión a internet o el servidor no respondió a tiempo (yt-dlp, código 1)"));
  assert.ok(isOfflineError("sin conexión a internet"));
  assert.ok(isOfflineError(new Error("Sin conexion")));
});

test("los demás errores no son «sin conexión»", () => {
  assert.equal(isOfflineError("el vídeo es privado (yt-dlp, código 1)"), false);
  assert.equal(isOfflineError("disco lleno"), false);
  assert.equal(isOfflineError(""), false);
  assert.equal(isOfflineError(undefined), false);
});

test("el aviso de la vista previa no enseña el detalle técnico", () => {
  assert.equal(previewErrorText("no hay conexión a internet o el servidor no respondió a tiempo (yt-dlp, código 1)"), "Sin vista previa sin conexión");
  assert.equal(
    previewErrorText("no se pudo cortar la vista previa Error opening input files: Server returned 403 Forbidden (access denied)"),
    "Sin vista previa: YouTube no deja abrir esta canción ahora",
  );
  assert.equal(previewErrorText("sin vista previa: es un directo"), "Sin vista previa: es un directo");
  assert.equal(previewErrorText("algo raro"), "Sin vista previa");
});
