/* global document, getComputedStyle, innerWidth, innerHeight */
// Barrido de interfaz (2026-11-26): busca controles y textos tapados por otro
// elemento o cortados por su contenedor. Solo para pruebas en el navegador
// (vista de pruebas con dev-mock); no lo carga la app.
//
//   const { overlapAudit } = await import("./tests/overlap-audit.js");
//   overlapAudit()  →  [{ kind, el, by, ... }]

const SEL = 'button, input, select, output, a[href], [role="button"], [role="slider"], label, .st, h1, h2, h3, h4, p, span, li';

function visible(el) {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    const c = getComputedStyle(n);
    if (parseFloat(c.opacity) < 0.05 || c.display === "none" || c.visibility === "hidden" || n.inert) return false;
  }
  return true;
}

function desc(e) {
  const cls = typeof e.className === "string" && e.className.trim() ? "." + e.className.trim().split(/\s+/).slice(0, 2).join(".") : "";
  const txt = (e.textContent || "").trim().slice(0, 24);
  return (e.id ? "#" + e.id : e.tagName.toLowerCase()) + cls + (txt ? ` «${txt}»` : "");
}

function hasOwnText(el) {
  return Array.from(el.childNodes).some((t) => t.nodeType === 3 && t.textContent.trim());
}

/// ¿El punto queda dentro de lo que dejan ver sus contenedores con desplazamiento
/// o recorte? (una fila desplazada fuera de su lista no está «tapada»)
function inView(el, x, y) {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const c = getComputedStyle(p);
    if (c.overflowX === "visible" && c.overflowY === "visible") continue;
    const r = p.getBoundingClientRect();
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) return false;
  }
  return true;
}

export function overlapAudit(root = document) {
  const out = [];
  for (const el of root.querySelectorAll(SEL)) {
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue;
    if (r.right <= 0 || r.bottom <= 0 || r.left >= innerWidth || r.top >= innerHeight) continue;
    if (el.matches("span, li, p, label") && !hasOwnText(el)) continue;
    if (!visible(el)) continue;
    // tapado: en varios puntos del elemento, lo de encima es otro
    const pts = [[0.5, 0.5], [0.15, 0.5], [0.85, 0.5]];
    let covered = null;
    for (const [fx, fy] of pts) {
      const x = r.left + r.width * fx, y = r.top + r.height * fy;
      if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
      if (!inView(el, x, y)) continue;
      const hit = document.elementFromPoint(x, y);
      if (!hit || hit === el || el.contains(hit) || hit.contains(el)) continue;
      if (getComputedStyle(hit).pointerEvents === "none") continue;
      covered = { hit, x: Math.round(x), y: Math.round(y) };
      break;
    }
    if (covered) {
      out.push({ kind: "tapado", el: desc(el), by: desc(covered.hit), at: [covered.x, covered.y] });
      continue;
    }
    // cortado: se sale de un contenedor que recorta (y no se desplaza)
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const c = getComputedStyle(p);
      if (/(auto|scroll)/.test(c.overflowX + c.overflowY)) break; // se desplaza: no está cortado
      if (!/(hidden|clip)/.test(c.overflowX)) continue;
      const pr = p.getBoundingClientRect();
      const over = Math.max(r.right - pr.right, pr.left - r.left, r.bottom - pr.bottom, pr.top - r.top);
      if (over > 2) out.push({ kind: "cortado", el: desc(el), by: desc(p), over: Math.round(over) });
      break;
    }
    // texto que no cabe en una línea y se corta sin puntos suspensivos
    if (hasOwnText(el) && el.scrollWidth > el.clientWidth + 2) {
      const c = getComputedStyle(el);
      if (c.textOverflow !== "ellipsis" && c.overflowX !== "visible" && c.whiteSpace === "nowrap") {
        out.push({ kind: "texto-cortado", el: desc(el), sobra: el.scrollWidth - el.clientWidth });
      }
    }
  }
  return out;
}
