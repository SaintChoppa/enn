import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { shippedPackages, groupTexts } from "../../scripts/licenses.mjs";

const UI = join(dirname(fileURLToPath(import.meta.url)), "..");

test("solo cuenta lo que va dentro del ejecutable (no desarrollo ni compilación)", () => {
  const meta = {
    packages: [
      { id: "enn", name: "enn", version: "0.2.0" },
      { id: "a", name: "a", version: "1.0.0" },
      { id: "b", name: "b", version: "1.0.0" },
      { id: "dev", name: "dev", version: "1.0.0" },
      { id: "build", name: "build", version: "1.0.0" },
    ],
    resolve: {
      nodes: [
        { id: "enn", deps: [
          { pkg: "a", dep_kinds: [{ kind: null }] },
          { pkg: "dev", dep_kinds: [{ kind: "dev" }] },
          { pkg: "build", dep_kinds: [{ kind: "build" }] },
        ] },
        { id: "a", deps: [{ pkg: "b", dep_kinds: [{ kind: null }] }] },
        { id: "b", deps: [] },
        { id: "dev", deps: [] },
        { id: "build", deps: [] },
      ],
    },
  };
  assert.deepEqual(shippedPackages(meta).map((p) => p.name), ["a", "b"]);
});

test("los textos iguales se juntan una vez", () => {
  const g = groupTexts([
    { crate: "a 1", file: "LICENSE-MIT", text: "MIT\r\ntexto\n" },
    { crate: "b 1", file: "LICENSE", text: "MIT\ntexto" },
    { crate: "c 1", file: "LICENSE", text: "otra" },
    { crate: "d 1", file: "LICENSE", text: "  " },
  ]);
  assert.equal(g.length, 2);
  assert.deepEqual(g[0].crates, ["a 1", "b 1"]);
});

test("cada pestaña de «Licencias» tiene su archivo", () => {
  const html = readFileSync(join(UI, "index.html"), "utf8");
  const files = [...html.matchAll(/data-(?:file|list)="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(files.length >= 5);
  for (const f of files) {
    const p = join(UI, "licenses", f);
    assert.ok(existsSync(p), `falta ui/licenses/${f}`);
    assert.ok(statSync(p).size > 200, `ui/licenses/${f} está casi vacío`);
  }
  assert.match(readFileSync(join(UI, "licenses", "GPL-3.0.txt"), "utf8"), /Version 3, 29 June 2007/);
  assert.match(readFileSync(join(UI, "licenses", "OFL-1.1.txt"), "utf8"), /SIL OPEN FONT LICENSE Version 1\.1/);
});
