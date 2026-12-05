import { test } from "node:test";
import assert from "node:assert/strict";
import { buildLatest, changelogSection } from "../../scripts/latest-json.mjs";

const URL = "https://github.com/SaintChoppa/enn/releases/download/v0.2.0-beta.1/Enn_0.2.0-beta.1_x64-setup.exe";

test("latest.json con la forma que pide el actualizador", () => {
  const j = buildLatest({ version: "v0.2.0-beta.1", signature: "firma\n", url: URL, notes: " hola ", pubDate: "2026-11-26T12:00:00Z" });
  assert.equal(j.version, "0.2.0-beta.1");
  assert.equal(j.notes, "hola");
  assert.equal(j.pub_date, "2026-11-26T12:00:00.000Z");
  assert.deepEqual(j.platforms["windows-x86_64"], { signature: "firma", url: URL });
});

test("sin firma, sin https o con una versión rara, no se publica", () => {
  assert.throws(() => buildLatest({ version: "0.2.0", signature: "", url: URL }));
  assert.throws(() => buildLatest({ version: "0.2.0", signature: "x", url: "http://x" }));
  assert.throws(() => buildLatest({ version: "beta", signature: "x", url: URL }));
});

test("notas sacadas del CHANGELOG", () => {
  const md = "# Cambios\n\n## [0.2.0-beta.1] - 2026-11-26\n\n- Uno\n- Dos\n\n## [0.1.0]\n\n- Viejo\n";
  assert.equal(changelogSection(md, "v0.2.0-beta.1"), "- Uno\n- Dos");
  assert.equal(changelogSection(md, "0.1.0"), "- Viejo");
  assert.equal(changelogSection(md, "9.9.9"), "");
});
