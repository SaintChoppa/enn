import { test } from "node:test";
import assert from "node:assert/strict";
import { reduce, initialState, announce, fitWidth, MAX_W, MIN_W } from "../videobar.js";

const run = (evs, s = initialState()) => evs.reduce(reduce, s);

test("empieza, avanza, termina", () => {
  let s = run([{ key: "a", title: "Charmander", state: "start" }]);
  assert.equal(s.phase, "loading");
  assert.equal(s.title, "Charmander");
  s = run([{ key: "a", state: "progress", pct: 40 }], s);
  assert.equal(s.pct, 40);
  assert.equal(s.title, "Charmander");
  s = run([{ key: "a", state: "done" }], s);
  assert.equal(s.phase, "done");
  assert.equal(s.pct, 100);
});

test("el progreso nunca va hacia atrás y se acota a 0–100", () => {
  const s = run([
    { key: "a", title: "x", state: "start" },
    { key: "a", state: "progress", pct: 60 },
    { key: "a", state: "progress", pct: 10 },
  ]);
  assert.equal(s.pct, 60);
  assert.equal(run([{ key: "a", state: "progress", pct: 250 }], s).pct, 100);
  assert.equal(run([{ key: "b", title: "y", state: "start", pct: -5 }]).pct, 0);
});

test("un progreso sin «start» cuenta como empezar", () => {
  const s = run([{ key: "a", title: "x", state: "progress", pct: 30 }]);
  assert.equal(s.phase, "loading");
  assert.equal(s.pct, 30);
});

test("una descarga nueva reemplaza a la anterior; los avisos de la vieja no cuentan", () => {
  let s = run([
    { key: "a", title: "A", state: "start" },
    { key: "a", state: "progress", pct: 80 },
    { key: "b", title: "B", state: "start" },
  ]);
  assert.equal(s.key, "b");
  assert.equal(s.pct, 0);
  s = run([{ key: "a", state: "done" }, { key: "a", state: "fail" }], s);
  assert.equal(s.phase, "loading");
  assert.equal(s.key, "b");
});

test("sin video no se muestra: fallar o terminar sin haber empezado no hace nada", () => {
  assert.deepEqual(run([{ key: "a", state: "done" }]), initialState());
  assert.deepEqual(run([{ key: "a", state: "fail" }]), initialState());
  const s = run([{ key: "a", title: "A", state: "start" }, { key: "a", state: "fail" }]);
  assert.equal(s.phase, "fail");
  assert.deepEqual(run([{ state: "hide" }], s), initialState());
});

test("eventos raros no rompen nada", () => {
  const s0 = initialState();
  assert.equal(reduce(s0, null), s0);
  assert.equal(reduce(s0, {}), s0);
  assert.equal(reduce(s0, { state: "otro" }), s0);
});

test("lo que se anuncia: solo al empezar y al acabar", () => {
  assert.equal(announce(run([{ key: "a", title: "Charmander", state: "start" }])), "Descargando el video de Charmander");
  assert.equal(announce({ ...initialState(), phase: "done" }), "Video listo");
  assert.equal(announce(initialState()), "");
});

test("el ancho se ajusta al hueco libre sin tapar el panel de al lado", () => {
  assert.equal(fitWidth(226, null), MAX_W);
  assert.equal(fitWidth(226, { left: 679 }), MAX_W); // 1920 px: sobra sitio
  assert.equal(fitWidth(226, { left: 417 }), 179); // 1366 px: el hueco
  assert.equal(fitWidth(226, { left: 300 }), MIN_W); // muy estrecho: el mínimo
  assert.equal(fitWidth(226, { left: 100 }), MAX_W); // panel a la izquierda: no estorba
});
