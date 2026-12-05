// Colecciones de la biblioteca (2026-11-26): Artistas, Álbumes, Géneros y
// Por año comparten el mismo orden configurable, como en Spotify («Ordenar
// por: Nombre · Canciones · Más escuchados · Recientes»). Sin DOM: se prueba
// con `node --test`.

/// Órdenes que ofrece cada vista, en el orden en que salen en el selector.
export const GROUP_SORTS = {
  artist: [["name", "Nombre"], ["count", "Canciones"], ["plays", "Más escuchados"], ["recent", "Añadidos hace poco"]],
  albums: [["name", "Nombre"], ["artist", "Artista"], ["year", "Año"], ["count", "Canciones"], ["plays", "Más escuchados"], ["recent", "Añadidos hace poco"]],
  genre: [["count", "Canciones"], ["name", "Nombre"], ["plays", "Más escuchados"], ["recent", "Añadidos hace poco"]],
  year: [["year", "Año"], ["count", "Canciones"], ["plays", "Más escuchados"]],
};

/// Orden de fábrica de cada vista.
export const DEFAULT_SORT = { artist: "name", albums: "name", genre: "count", year: "year" };

/// Sentido natural de cada orden: los textos de la A a la Z; las cifras, de
/// más a menos (más canciones, más escuchas, más reciente, año más nuevo).
const ASC = new Set(["name", "artist"]);

/// «count-» → { by: "count", rev: true }. Lo que no se reconoce, al de fábrica.
export function parseSort(view, s) {
  const opts = GROUP_SORTS[view] || [];
  const raw = String(s || "");
  const rev = raw.endsWith("-");
  const by = rev ? raw.slice(0, -1) : raw;
  if (opts.some(([k]) => k === by)) return { by, rev };
  return { by: DEFAULT_SORT[view] || (opts[0] && opts[0][0]) || "name", rev: false };
}

export function formatSort({ by, rev }) {
  return rev ? `${by}-` : by;
}

const collator = new Intl.Collator("es", { sensitivity: "base", numeric: true });

/// Ordena grupos `{ name, count, plays, recent, year, artist, last }`.
/// `last: true` (Sin artista, Sin género, Sin año) va siempre al final, sea
/// cual sea el orden. Los empates se deshacen por nombre.
export function sortGroups(groups, by, rev = false) {
  const dir = (ASC.has(by) ? 1 : -1) * (rev ? -1 : 1);
  const val = (g) => {
    switch (by) {
      case "name": return g.name;
      case "artist": return g.artist || "";
      case "year": return g.year || 0;
      case "count": return g.count || 0;
      case "plays": return g.plays || 0;
      case "recent": return g.recent || 0;
      default: return g.name;
    }
  };
  return [...groups].sort((a, b) => {
    if (!!a.last !== !!b.last) return a.last ? 1 : -1;
    const x = val(a), y = val(b);
    const c = typeof x === "string" ? collator.compare(x, y) : x - y;
    return c * dir || collator.compare(a.name, b.name);
  });
}

/// Junta índices de pistas por clave (`keysOf(track)` devuelve una o varias
/// claves: una canción con dos artistas sale en los dos) y calcula lo que
/// necesitan los órdenes. `plays(track)`: escuchas de esa pista.
export function buildGroups(indices, library, keysOf, plays = () => 0) {
  const map = new Map();
  for (const i of indices) {
    const t = library[i];
    const keys = keysOf(t);
    for (const k of Array.isArray(keys) ? keys : [keys]) {
      let g = map.get(k);
      if (!g) {
        g = { name: k, items: [], count: 0, plays: 0, recent: 0, year: 0, artist: "" };
        map.set(k, g);
      }
      g.items.push(i);
      g.count++;
      g.plays += plays(t) || 0;
      g.recent = Math.max(g.recent, t.mtime || 0);
      g.year = Math.max(g.year, Number(t.year) || 0);
      if (!g.artist) g.artist = (t.artist || "").trim();
    }
  }
  return [...map.values()];
}
