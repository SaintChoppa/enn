// Licencias de lo que va dentro de Enn (Sprint 7, T6).
//
//   node scripts/licenses.mjs
//
// Lee `cargo metadata` (Windows x64), recorre solo las dependencias que se
// compilan dentro del ejecutable (ni las de desarrollo ni las de compilación) y
// junta los textos LICENSE/COPYING/NOTICE de cada crate desde la copia local de
// cargo (no descarga nada). Los textos idénticos se agrupan una sola vez.
//
// Escribe:
//   ui/licenses/crates.json   lista para «Acerca de → Licencias» (nombre, versión, licencia)
//   ui/licenses/THIRD-PARTY.txt  los textos completos, agrupados
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "ui", "licenses");
const TEXT_FILE = /^(licen[cs]e|copying|notice|unlicense)([-_.].*)?$/i;

/// Paquetes que van dentro del ejecutable: desde la raíz, solo aristas «normales».
export function shippedPackages(meta, rootName = "enn") {
  const byId = new Map(meta.packages.map((p) => [p.id, p]));
  const nodes = new Map(meta.resolve.nodes.map((n) => [n.id, n]));
  const root = meta.resolve.nodes.find((n) => byId.get(n.id)?.name === rootName);
  if (!root) throw new Error(`no está el paquete ${rootName}`);
  const seen = new Set();
  const stack = [root.id];
  while (stack.length) {
    const id = stack.pop();
    if (seen.has(id)) continue;
    seen.add(id);
    for (const d of nodes.get(id)?.deps || []) {
      const normal = (d.dep_kinds || []).some((k) => k.kind === null);
      if (normal) stack.push(d.pkg);
    }
  }
  seen.delete(root.id);
  return [...seen].map((id) => byId.get(id)).filter(Boolean)
    .sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version));
}

/// Agrupa los textos: cada texto distinto una vez, con los crates que lo usan.
export function groupTexts(entries) {
  const groups = new Map();
  for (const { crate, file, text } of entries) {
    const norm = text.replace(/\r\n/g, "\n").trim();
    if (!norm) continue;
    const h = createHash("sha256").update(norm).digest("hex");
    if (!groups.has(h)) groups.set(h, { text: norm, crates: new Set(), files: new Set() });
    groups.get(h).crates.add(crate);
    groups.get(h).files.add(file);
  }
  return [...groups.values()].map((g) => ({ text: g.text, crates: [...g.crates].sort(), files: [...g.files].sort() }))
    .sort((a, b) => b.crates.length - a.crates.length || a.crates[0].localeCompare(b.crates[0]));
}

function main() {
  const meta = JSON.parse(execFileSync("cargo", ["metadata", "--format-version", "1", "--offline", "--filter-platform", "x86_64-pc-windows-msvc", "--manifest-path", join(ROOT, "src-tauri", "Cargo.toml")], { maxBuffer: 256 * 1024 * 1024 }).toString());
  const pkgs = shippedPackages(meta);
  const list = [];
  const texts = [];
  const missing = [];
  for (const p of pkgs) {
    const dir = dirname(p.manifest_path);
    const name = `${p.name} ${p.version}`;
    list.push({ name: p.name, version: p.version, license: p.license || (p.license_file ? "ver texto" : "?"), repository: p.repository || "" });
    let found = 0;
    for (const f of readdirSync(dir)) {
      if (!TEXT_FILE.test(f)) continue;
      try { texts.push({ crate: name, file: f, text: readFileSync(join(dir, f), "utf8") }); found++; } catch { /* carpeta o binario */ }
    }
    if (!found) missing.push(`${name} (${p.license || "?"})`);
  }
  const groups = groupTexts(texts);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "crates.json"), JSON.stringify(list) + "\n");
  const head = [
    "Enn — licencias de las bibliotecas de Rust que van dentro del programa",
    `Generado con scripts/licenses.mjs: ${pkgs.length} bibliotecas, ${groups.length} textos distintos.`,
    missing.length ? `Sin texto en el paquete (se aplica la licencia declarada, SPDX): ${missing.join(", ")}` : "",
    "",
  ].filter((l) => l !== undefined).join("\n");
  const body = groups.map((g) => `${"=".repeat(78)}\nUsado por: ${g.crates.join(", ")}\n${"-".repeat(78)}\n\n${g.text}\n`).join("\n");
  writeFileSync(join(OUT, "THIRD-PARTY.txt"), head + "\n" + body);
  process.stdout.write(`${pkgs.length} bibliotecas, ${groups.length} textos, ${missing.length} sin texto\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) main();
