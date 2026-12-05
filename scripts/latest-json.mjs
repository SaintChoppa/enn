// `latest.json` para el actualizador de Enn (Sprint 7, T5).
//
// Uso (CI, flujo «Publicar beta»):
//   node scripts/latest-json.mjs <versión> <instalador.exe> <instalador.exe.sig> <url> [notas.md] > latest.json
//
// La firma es el contenido del `.sig` que deja `tauri build` (o `tauri signer
// sign` después de SignPath). El actualizador compara `version` con la suya y
// comprueba la firma con la clave pública de `tauri.conf.json`.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/// Arma el objeto (sin leer archivos: para las pruebas).
export function buildLatest({ version, signature, url, notes = "", pubDate = new Date() }) {
  const v = String(version || "").replace(/^v/, "");
  if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(v)) throw new Error(`versión no válida: ${version}`);
  const sig = String(signature || "").trim();
  if (!sig) throw new Error("falta la firma (.sig)");
  if (!/^https:\/\//.test(url || "")) throw new Error(`la dirección debe ser https: ${url}`);
  return {
    version: v,
    notes: String(notes || "").trim(),
    pub_date: new Date(pubDate).toISOString(),
    platforms: {
      "windows-x86_64": { signature: sig, url },
    },
  };
}

/// Sección de una versión en el CHANGELOG (de «## [x]» o «## x» a la siguiente).
export function changelogSection(md, version) {
  const v = String(version).replace(/^v/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = String(md || "").match(new RegExp(`^## \\[?v?${v}\\]?.*$([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, "m"));
  return m ? m[1].trim() : "";
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const [version, , sigPath, url, notesPath] = process.argv.slice(2);
  let notes = "";
  if (notesPath) {
    try { notes = changelogSection(readFileSync(notesPath, "utf8"), version); } catch { notes = ""; }
  }
  const out = buildLatest({ version, signature: readFileSync(sigPath, "utf8"), url, notes });
  process.stdout.write(JSON.stringify(out, null, 2) + "\n");
}
