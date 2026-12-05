// Pruebas del modelo del panel de personalización (Sprint 5, T2). Sin DOM: el
// panel se construye solo a partir del esquema de prefs.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PREFS_SCHEMA, createPrefs } from "../prefs.js";
import { PANEL_GROUPS, panelModel, panelProblems, focusNext, groupIds, valueText, placePanel, buttonShown, backgroundLook } from "../personalize.js";

const ids = (group) => group.items.map((i) => i.id);
const grupo = (model, id) => model.find((g) => g.id === id);

test("el esquema real no tiene problemas para el panel", () => {
  assert.deepEqual(panelProblems(PREFS_SCHEMA), []);
});

test("cada opción del panel existe, tiene sección y un valor por defecto válido", () => {
  const p = createPrefs();
  for (const e of PREFS_SCHEMA.filter((x) => x.panel)) {
    assert.ok(PANEL_GROUPS.some(([g]) => g === e.panel.group), `${e.id}: sección ${e.panel.group}`);
    assert.ok(e.panel.label, `${e.id}: sin nombre`);
    // el valor por defecto pasa la validación del propio almacén
    assert.equal(p.get(e.id), e.default, e.id);
    assert.equal(p.set(e.id, e.default), false, `${e.id}: el defecto no es un valor válido`);
  }
});

test("el panel trae las secciones del diseño, en su orden y con sus opciones", () => {
  const m = panelModel(PREFS_SCHEMA);
  assert.deepEqual(m.map((g) => g.id), ["color", "estilo", "fondo", "efectos", "radio", "reco"]);
  assert.deepEqual(m.map((g) => g.title), ["Color", "Estilo", "Fondo", "Efectos", "Radio", "Recomendaciones"]);
  assert.deepEqual(ids(grupo(m, "color")), ["color.intensity", "color.follow", "color.waves"]);
  assert.deepEqual(ids(grupo(m, "estilo")), ["nowplaying.view"]);
  assert.deepEqual(ids(grupo(m, "fondo")), ["background.kind", "video.quality", "background.intensity", "background.blur"]);
  assert.deepEqual(ids(grupo(m, "efectos")), ["edge.on", "edge.intensity", "motion.level", "motion.feel", "idle.ms"]);
  assert.deepEqual(ids(grupo(m, "radio")), ["radio.variety", "radio.selection", "radio.coherence"]);
  assert.deepEqual(ids(grupo(m, "reco")), ["reco.frequency"]);
});

test("lo que no lleva `panel` no sale en el panel", () => {
  const todos = panelModel(PREFS_SCHEMA).flatMap(ids);
  for (const id of ["shell.mode", "library.width", "eq.open", "downloads.format"]) assert.ok(!todos.includes(id), id);
});

test("añadir una opción al esquema la hace aparecer sin tocar el panel", () => {
  const nueva = { id: "prueba.brillo", type: "toggle", default: false, section: "prueba", since: "0.2", panel: { group: "efectos", label: "Brillo de prueba" } };
  const m = panelModel([...PREFS_SCHEMA, nueva]);
  assert.ok(ids(grupo(m, "efectos")).includes("prueba.brillo"));
  const item = grupo(m, "efectos").items.find((i) => i.id === "prueba.brillo");
  assert.equal(item.label, "Brillo de prueba");
  assert.equal(item.control, "switch");
});

test("las experimentales van a «Próximamente», al final", () => {
  const exp = { id: "prueba.futuro", type: "toggle", default: false, section: "prueba", since: "0.2", experimental: true, panel: { group: "fondo", label: "Algo nuevo" } };
  const m = panelModel([...PREFS_SCHEMA, exp]);
  assert.equal(m.at(-1).id, "proximamente");
  assert.equal(m.at(-1).title, "Próximamente");
  assert.deepEqual(ids(m.at(-1)), ["prueba.futuro"]);
  assert.ok(!ids(grupo(m, "fondo")).includes("prueba.futuro"));
});

test("el control sale del tipo (y la opción puede pedir otro)", () => {
  const m = panelModel(PREFS_SCHEMA);
  const item = (id) => m.flatMap((g) => g.items).find((i) => i.id === id);
  assert.equal(item("color.follow").control, "switch");
  assert.equal(item("color.intensity").control, "slider");
  assert.equal(item("motion.level").control, "segmented"); // 3 opciones
  assert.equal(item("idle.ms").control, "select"); // 4 opciones
  assert.equal(item("nowplaying.view").control, "cards"); // pedido por la opción
  assert.deepEqual(item("idle.ms").options, [
    { value: 0, label: "Nunca" },
    { value: 3000, label: "3 s" },
    { value: 5000, label: "5 s" },
    { value: 10000, label: "10 s" },
  ]);
  assert.deepEqual(
    [item("color.intensity").min, item("color.intensity").max, item("color.intensity").unit],
    [0, 100, "%"],
  );
});

test("panelProblems avisa de lo que el panel no sabría pintar", () => {
  const malas = [
    { id: "a", type: "toggle", default: false, panel: { group: "efectos" } }, // sin nombre
    { id: "b", type: "toggle", default: false, panel: { group: "nada", label: "B" } }, // sección que no existe
    { id: "c", type: "choice", default: 1, options: [1, 2], panel: { group: "efectos", label: "C", labels: { 1: "Uno" } } }, // falta el nombre de 2
    { id: "d", type: "slider", default: 1, panel: { group: "efectos", label: "D" } }, // deslizador sin min/max
  ];
  const p = panelProblems(malas);
  for (const id of ["a", "b", "c", "d"]) assert.ok(p.some((x) => x.startsWith(`${id}:`)), `${id} → ${p.join(" | ")}`);
});

// ---------------------------------------------------------------- Sprint 5, T3: comportamiento del panel

test("foco atrapado: Tab y Mayús+Tab dan la vuelta dentro del panel", () => {
  assert.equal(focusNext(5, 4, false), 0); // del último, al primero
  assert.equal(focusNext(5, 0, true), 4); // del primero hacia atrás, al último
  assert.equal(focusNext(5, 2, false), 3);
  assert.equal(focusNext(5, -1, false), 0); // el foco estaba fuera: entra por el primero
  assert.equal(focusNext(5, -1, true), 4);
  assert.equal(focusNext(0, 0, false), -1); // nada que enfocar
});

test("«Restablecer» de una sección toca solo sus opciones", () => {
  const m = panelModel(PREFS_SCHEMA);
  assert.deepEqual(groupIds(m, "color"), ["color.intensity", "color.follow", "color.waves"]);
  assert.deepEqual(groupIds(m, "nada"), []);
  // y de verdad deja esas a su valor por defecto sin tocar las demás
  const p = createPrefs();
  p.set("color.intensity", 30);
  p.set("color.follow", false);
  p.set("edge.intensity", 80);
  for (const id of groupIds(m, "color")) p.reset(id);
  assert.equal(p.get("color.intensity"), 100);
  assert.equal(p.get("color.follow"), true);
  assert.equal(p.get("edge.intensity"), 80);
});

test("texto del valor de un deslizador, con su unidad", () => {
  assert.equal(valueText({ unit: "%" }, 40), "40 %");
  assert.equal(valueText({ unit: "px" }, 8), "8 px");
  assert.equal(valueText({ unit: "" }, 3), "3");
});

test("el panel nace bajo su botón, cabe en la ventana y se desplaza si no cabe", () => {
  const btn = { left: 900, right: 930, top: 10, bottom: 40 };
  const a = placePanel(btn, { width: 340 }, { width: 1366, height: 768 });
  assert.equal(a.top, 48); // 8 px bajo el botón
  assert.equal(a.right, 1366 - 930); // alineado con el borde derecho del botón
  assert.equal(a.maxHeight, 768 - 48 - 12);
  assert.equal(a.origin, "top right");
  // botón casi en el borde izquierdo: el panel no se sale
  const b = placePanel({ left: 20, right: 50, top: 10, bottom: 40 }, { width: 340 }, { width: 1366, height: 768 });
  assert.ok(1366 - b.right - 340 >= 8, `sale por la izquierda: right=${b.right}`);
  // ventana muy baja: alto mínimo y se desplaza por dentro
  const c = placePanel(btn, { width: 340 }, { width: 1366, height: 200 });
  assert.equal(c.maxHeight, 160);
});

test("el botón solo existe en Simple y fuera del modo mini", () => {
  assert.equal(buttonShown({ mode: "simple", mini: false }), true);
  assert.equal(buttonShown({ mode: "studio", mini: false }), false);
  assert.equal(buttonShown({ mode: "simple", mini: true }), false);
});

// ---------------------------------------------------------------- Sprint 5, T4: fondo
test("fondo: qué visualizador, si se dibuja, su opacidad y su desenfoque", () => {
  assert.deepEqual(backgroundLook({ kind: "traza", intensity: 100, blur: 8 }), { enabled: true, version: "traza", k: 1, blur: 8 });
  assert.deepEqual(backgroundLook({ kind: "cinta", intensity: 40, blur: 0 }), { enabled: true, version: "cinta", k: 0.4, blur: 0 });
  // «Ninguno» o intensidad 0: no se dibuja (ni gasta GPU); la versión se conserva
  assert.equal(backgroundLook({ kind: "ninguno", intensity: 100, blur: 8 }).enabled, false);
  assert.equal(backgroundLook({ kind: "ninguno", intensity: 100, blur: 8 }).version, null);
  assert.equal(backgroundLook({ kind: "traza", intensity: 0, blur: 8 }).enabled, false);
});
