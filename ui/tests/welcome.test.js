import { test } from "node:test";
import assert from "node:assert/strict";
import { startScreen, WHATS_NEW } from "../welcome.js";

test("primer arranque con la biblioteca vacía: bienvenida", () => {
  assert.equal(startScreen({ first_run: true, upgraded_from: null }, 0), "welcome");
});

test("primer arranque pero ya hay música: nada", () => {
  assert.equal(startScreen({ first_run: true, upgraded_from: null }, 12), null);
});

test("al venir de la 0.1: novedades, tenga o no música", () => {
  assert.equal(startScreen({ first_run: false, upgraded_from: 1, backup: "x" }, 104), "whatsnew");
  assert.equal(startScreen({ first_run: false, upgraded_from: 1 }, 0), "whatsnew");
});

test("arranque normal o sin datos del motor: nada", () => {
  assert.equal(startScreen({ first_run: false, upgraded_from: null }, 5), null);
  assert.equal(startScreen(null, 0), null);
});

test("las novedades son pocas y con texto", () => {
  assert.ok(WHATS_NEW.length >= 3 && WHATS_NEW.length <= 7);
  for (const [t, s] of WHATS_NEW) assert.ok(t && s && s.length < 120);
});
