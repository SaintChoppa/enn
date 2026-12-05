// Barra de volumen (2026-11-24, arreglo pedido por el propietario).
//
// Antes la barra mandaba al motor una amplitud lineal (posición / 100): casi
// todo el cambio de oído pasaba en el primer tercio (la mitad de la barra era
// solo −6 dB) y de ahí en adelante «sonaba igual». Además, como la barra
// enseña el volumen que se oye (el tuyo × la normalización de la canción) y el
// tuyo tenía tope 1,5, en una canción normalizada a −6 dB todo lo que pasaba
// del 75 era el mismo volumen.
//
// Ahora la posición es perceptiva: hasta el 100 % la amplitud es posición³
// (la mitad de la barra, −18 dB) y del 100 al 150 % sube en dB hasta +6 dB.
// El motor admite hasta +18 dB (MASTER_MAX) para que una canción que la
// normalización bajó también llegue arriba, con un limitador por encima del
// 100 % (player.rs) en vez de recortar a lo bruto.
//
// Módulo puro, importable desde Node (ui/tests/volume.test.js).

export const MAX_POS = 150;
/// Igual que MASTER_MAX en player.rs (+18 dB).
export const MASTER_MAX = 8;
const BOOST_DB = 6; // lo que da el tramo del 100 al 150 %

/// Amplitud que se oye en la posición `pos` (0–150) de la barra.
export function gainFor(pos) {
  const p = Math.max(0, Math.min(MAX_POS, Number(pos) || 0)) / 100;
  if (p <= 1) return p ** 3;
  return 10 ** (((p - 1) / 0.5) * BOOST_DB / 20);
}

/// Posición de la barra (0–150, con decimales) para una amplitud que se oye.
export function posFor(gain) {
  const g = Number(gain) || 0;
  if (g <= 0) return 0;
  if (g <= 1) return 100 * Math.cbrt(g);
  return Math.min(MAX_POS, 100 * (1 + (0.5 * 20 * Math.log10(g)) / BOOST_DB));
}

/// Volumen para el motor (tu volumen) desde la posición de la barra y el
/// factor lineal de normalización de la canción que suena.
export function masterFor(pos, factor = 1) {
  const f = factor > 0 ? factor : 1;
  return Math.min(MASTER_MAX, gainFor(pos) / f);
}

/// Posición entera de la barra para tu volumen y la normalización.
export function posForMaster(master, factor = 1) {
  const f = factor > 0 ? factor : 1;
  return Math.round(posFor((Number(master) || 0) * f));
}
