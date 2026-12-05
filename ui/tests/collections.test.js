import { test } from "node:test";
import assert from "node:assert/strict";
import { GROUP_SORTS, DEFAULT_SORT, parseSort, formatSort, sortGroups, buildGroups } from "../collections.js";

const names = (gs) => gs.map((g) => g.name);

test("cada vista tiene su orden de fábrica entre sus opciones", () => {
  for (const [view, opts] of Object.entries(GROUP_SORTS)) {
    assert.ok(opts.some(([k]) => k === DEFAULT_SORT[view]), view);
  }
});

test("parseSort y formatSort van y vuelven; lo raro cae al de fábrica", () => {
  assert.deepEqual(parseSort("artist", "count-"), { by: "count", rev: true });
  assert.deepEqual(parseSort("artist", "plays"), { by: "plays", rev: false });
  assert.equal(formatSort({ by: "count", rev: true }), "count-");
  assert.deepEqual(parseSort("artist", "year"), { by: "name", rev: false }); // Artistas no ordena por año
  assert.deepEqual(parseSort("genre", ""), { by: "count", rev: false });
  assert.deepEqual(parseSort("year", undefined), { by: "year", rev: false });
});

test("nombre de la A a la Z, sin mirar tildes ni mayúsculas; números en orden natural", () => {
  const gs = [{ name: "Ñengo" }, { name: "aespa" }, { name: "Álvaro" }, { name: "Bad Bunny" }, { name: "2Pac" }, { name: "10cc" }];
  assert.deepEqual(names(sortGroups(gs, "name")), ["2Pac", "10cc", "aespa", "Álvaro", "Bad Bunny", "Ñengo"]);
  assert.deepEqual(names(sortGroups(gs, "name", true)), ["Ñengo", "Bad Bunny", "Álvaro", "aespa", "10cc", "2Pac"]);
});

test("canciones, escuchas, recientes y año: de más a menos; empates por nombre", () => {
  const gs = [
    { name: "B", count: 3, plays: 1, recent: 10, year: 2019 },
    { name: "A", count: 3, plays: 9, recent: 30, year: 2023 },
    { name: "C", count: 7, plays: 0, recent: 20, year: 2021 },
  ];
  assert.deepEqual(names(sortGroups(gs, "count")), ["C", "A", "B"]);
  assert.deepEqual(names(sortGroups(gs, "count", true)), ["A", "B", "C"]);
  assert.deepEqual(names(sortGroups(gs, "plays")), ["A", "B", "C"]);
  assert.deepEqual(names(sortGroups(gs, "recent")), ["A", "C", "B"]);
  assert.deepEqual(names(sortGroups(gs, "year")), ["A", "C", "B"]);
});

test("«Sin artista» y compañía van siempre al final", () => {
  const gs = [{ name: "Sin artista", count: 99, last: true }, { name: "Zoe", count: 1 }, { name: "Abba", count: 2 }];
  assert.deepEqual(names(sortGroups(gs, "count")), ["Abba", "Zoe", "Sin artista"]);
  assert.deepEqual(names(sortGroups(gs, "name", true)), ["Zoe", "Abba", "Sin artista"]);
});

test("buildGroups: una canción con dos artistas cuenta en los dos, con sus escuchas", () => {
  const lib = [
    { artist: "A, B", mtime: 5, year: 2020, path: "1" },
    { artist: "A", mtime: 9, year: 2018, path: "2" },
    { artist: "C", mtime: 1, path: "3" },
  ];
  const plays = { 1: 4, 2: 1 };
  const gs = buildGroups([0, 1, 2], lib, (t) => t.artist.split(", "), (t) => plays[t.path] || 0);
  const a = gs.find((g) => g.name === "A");
  assert.deepEqual(a.items, [0, 1]);
  assert.equal(a.count, 2);
  assert.equal(a.plays, 5);
  assert.equal(a.recent, 9);
  assert.equal(a.year, 2020);
  assert.equal(gs.find((g) => g.name === "B").count, 1);
  assert.equal(gs.find((g) => g.name === "C").year, 0);
});
