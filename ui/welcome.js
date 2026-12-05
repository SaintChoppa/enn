// Primer arranque y novedades (Sprint 7, T4).
//
// - Primer arranque (el motor no encontró datos): bienvenida en dos pasos,
//   «Tu música» (carpeta o Descargas) y «Lo que usa internet» (tres
//   interruptores con lo que se envía). Como el primer uso de Spotify: corta,
//   saltable y todo se puede cambiar luego en Ajustes.
// - Al venir de la 0.1 (el motor hizo la copia de los datos): «Novedades de
//   Enn 0.2», una vez.

/// Lo nuevo de la 0.2, para el aviso de novedades (título y una línea).
export const WHATS_NEW = [
  ["Descargas dentro de Enn", "Busca en YouTube Music, escucha 10 s antes de bajar y descarga álbumes enteros."],
  ["Radio y recomendaciones", "Sigue el hilo de lo que suena con tu propia música, sin cuentas."],
  ["Simple y Studio", "Dos caras: una tranquila para escuchar y otra con ecualizador y telemetría."],
  ["Videos de fondo", "El video de cada canción detrás de la música (se puede apagar)."],
  ["Personalizar", "Colores de la carátula, fondo, destello de bordes y movimiento."],
  ["Colecciones", "Artistas, álbumes, géneros y años, con orden a tu gusto."],
];

/// ¿Qué se enseña al arrancar? `info` es lo que dice el motor (`start_info`).
/// La bienvenida solo con la biblioteca vacía: si alguien ya tiene música (p. ej.
/// copió los datos a mano), no hace falta.
export function startScreen(info, libCount) {
  if (!info) return null;
  if (info.first_run && !libCount) return "welcome";
  if (info.upgraded_from) return "whatsnew";
  return null;
}

/// Monta los dos diálogos. Todo lo de la app llega por `deps`:
/// `pickFolder()` → ruta o null, `addFolder(ruta)`, `goDownloads()`,
/// `getNet()` → {enrich, video, tools}, `setNet({enrich, video, tools})`.
export function mountWelcome(deps) {
  const $ = (id) => document.getElementById(id);
  const dlg = $("welcome-dlg");
  const news = $("whatsnew-dlg");
  let toDownloads = false;

  function step(n) {
    dlg.querySelectorAll(".wl-step").forEach((s) => { s.hidden = s.dataset.step !== String(n); });
    const first = dlg.querySelector(`.wl-step[data-step="${n}"] button, .wl-step[data-step="${n}"] input`);
    if (first) first.focus();
  }

  function finish() {
    deps.setNet({ enrich: $("wl-enrich").checked, video: $("wl-video").checked, tools: $("wl-tools").checked });
    if (dlg.open) dlg.close();
    if (toDownloads) deps.goDownloads();
  }

  if (dlg) {
    $("wl-folder").addEventListener("click", async () => {
      const dir = await deps.pickFolder();
      if (!dir) return;
      const note = $("wl-folder-note");
      note.textContent = `Añadiendo «${dir.split(/[\\/]/).pop() || dir}»… sigue mientras tanto.`;
      note.hidden = false;
      deps.addFolder(dir); // en segundo plano: no se espera a que acabe
      step(2);
    });
    $("wl-dl").addEventListener("click", () => { toDownloads = true; step(2); });
    $("wl-later").addEventListener("click", () => step(2));
    $("wl-back").addEventListener("click", () => step(1));
    $("wl-done").addEventListener("click", finish);
    // Esc: como «Empezar» con lo que esté marcado (nunca se queda a medias)
    dlg.addEventListener("cancel", (e) => { e.preventDefault(); finish(); });
  }
  if (news) {
    $("wn-ok").addEventListener("click", () => news.close());
  }

  return {
    welcome() {
      if (!dlg) return;
      const n = deps.getNet();
      $("wl-enrich").checked = n.enrich;
      $("wl-video").checked = n.video;
      $("wl-tools").checked = n.tools;
      step(1);
      dlg.showModal();
      step(1);
    },
    whatsNew(info) {
      if (!news) return;
      const list = $("wn-list");
      list.textContent = "";
      for (const [title, text] of WHATS_NEW) {
        const li = document.createElement("li");
        const b = document.createElement("strong");
        b.textContent = title;
        const s = document.createElement("span");
        s.textContent = text;
        li.append(b, s);
        list.appendChild(li);
      }
      const note = $("wn-backup");
      note.hidden = !(info && info.backup);
      if (info && info.backup) note.textContent = "Tus datos de antes están copiados en la carpeta «Respaldo 0.1», junto a los de Enn.";
      news.showModal();
    },
  };
}
