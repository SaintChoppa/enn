// Avisos (2026-11-26): de qué tipo es cada mensaje y cuánto se queda. Sin DOM.

const ERROR_START = /^(no se pudo|no se puede|error|ninguno se pudo|fall[óo])/i;

/// «No se pudo…», «Error…» → "error"; lo demás → "info".
export function toastKind(text) {
  const t = String(text || "").trim();
  if (ERROR_START.test(t) || /\berror\b/i.test(t.slice(0, 40))) return "error";
  return "info";
}

/// 2,6 s de base; los textos largos y los errores, más (hasta 6 s), para que
/// dé tiempo a leerlos.
export function toastMs(text, kind) {
  const n = String(text || "").length;
  const base = 2600 + Math.max(0, n - 40) * 35;
  return Math.min(6000, kind === "error" ? base + 1400 : base);
}

/// plural(1, "canción", "canciones") → «1 canción»; plural(3, …) → «3 canciones».
export function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}
