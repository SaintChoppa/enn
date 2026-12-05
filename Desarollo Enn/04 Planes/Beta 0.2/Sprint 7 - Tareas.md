---
resumen: Reparto del Sprint 7 (Beta) en tareas con prueba primero. Decisiones de apertura del propietario (firma con SignPath, beta pública en GitHub, «Copiar diagnóstico», logo sin confirmar) y decisiones generales tomadas como Spotify/YouTube Music.
estado: en curso
actualizado: 2026-12-02
tags: [enn, beta, sprint, lanzamiento, tareas]
---

# Sprint 7 — Tareas

Diseño en [[Sprint 7 - Beta]]; pruebas en [[Pruebas - Sprint 7]]. Copia de inicio: `.snapshots/sprint-7-inicio-2026-11-25.zip`.

## Decisiones de apertura (propietario, 2026-11-25)

| Pregunta | Respuesta | Qué implica |
|---|---|---|
| Firma del instalador | **Solicitar SignPath ya** | Se deja todo listo para SignPath Foundation (flujo de CI, configuración, requisitos). La solicitud la envía el propietario (es su cuenta y su proyecto). Mientras no esté aprobada, el instalador sale sin firma solo en pruebas; la publicación espera a la firma o a que el propietario decida salir sin ella. |
| Beta abierta o cerrada | **Pública en GitHub** | Publicación marcada como *pre-release* en el repositorio público. |
| Informes de fallos | **«Copiar diagnóstico»** | Nada sale de la app sola. Botón en Ajustes que copia un texto sin rutas ni títulos. |
| Logo (ADR 132) | **Aún no lo sabe** | Todo lo demás sigue; la **publicación queda bloqueada** hasta que el propietario confirme el permiso. |

## Decisiones generales (como Spotify / YouTube Music)

| Tema | Decisión |
|---|---|
| Registro | `enn.log` en la carpeta de datos de la app (`logs/`), 1 MB por archivo y uno anterior (`enn.1.log`): como mucho 2 MB. Los pánicos del motor quedan escritos con su lugar. |
| Diagnóstico | Versión, Windows, núcleos, salida de audio (formato y si es exclusiva), cortes de audio, tamaño de la biblioteca y de los videos, fondo elegido y los últimos 30 avisos y errores **con las rutas y el texto entre comillas tapados**. Se copia al portapapeles; nunca se envía. |
| Actualizaciones | Comprueba al arrancar (a los 30 s) y cada 6 h; descarga en silencio; punto en Ajustes y «Reiniciar para actualizar». Nunca reinicia sola ni corta la música. |
| Canal beta | `latest.json` en una publicación fija `canal-beta` (las *pre-release* no salen en «latest» de GitHub). |
| Instalador | NSIS por usuario, sin administrador; WebView2 con el instalador en línea. |

## Tareas

- [ ] **T1 — Registro y diagnóstico**: `enn.log` con rotación, captura de pánicos y «Copiar diagnóstico». Pruebas: rotación, tapado de rutas y títulos, formato del diagnóstico.
- [ ] **T2 — Seguridad**: CSP propia, permisos de Tauri al mínimo, revisión de lo que llega a yt-dlp y ffmpeg y de las rutas formadas con datos de fuera (`security-review`).
- [ ] **T3 — Auditoría pendiente**: n.º 4 contraste, n.º 5 texto diminuto, n.º 6 objetivos pequeños, n.º 7 panel de pistas en Studio y la ALTA del cajón del ecualizador enfocable (`inert`).
- [ ] **T4 — Primer uso y migración**: carpeta de música, pantalla de lo que usa red, análisis en segundo plano; copia de `library.json` y `settings.json` al venir de la 0.1.
- [ ] **T5 — Empaquetado**: versión `0.2.0-beta.1`, NSIS por usuario, `tauri-plugin-updater` con claves propias, flujo de publicación en la CI, todo listo para SignPath.
- [ ] **T6 — Cumplimiento y documentación**: licencias de lo empaquetado, «Acerca de», aviso de uso responsable, `README`, `CHANGELOG`, problemas conocidos.
- [ ] **T7 — Pruebas de aceptación**: matriz (lo que se pueda en este equipo), resistencia de 8 h (con permiso del propietario), revisión de código completa, instalación limpia y encima de la 0.1.

## Estado

- **T1 hecha**: `enn.log` con rotación (1 MB + 1 anterior) en `logs/`, pánicos al registro, «Copiar diagnóstico» en Ajustes → Acerca de (comprobado en Enn real: sin rutas, títulos ni nombre del dispositivo). Errores de la interfaz y bloqueos de la CSP van al registro por `dbg_log`.
- **T2 casi hecha**: CSP propia en `tauri.conf.json` (recorrida la app entera sin un bloqueo); `playlist_save` solo escribe `.m3u`/`.m3u8`; argumentos de yt-dlp e ids ya validados; ningún `innerHTML` con datos de fuera. Falta la revisión `security-review` completa (T7).
- **T3 en curso**: n.º 1 ya estaba hecha (`inert`); n.º 4 (`--text-faint` #80858e), n.º 5 («off» quitado, etiqueta a 9,5 px; telemetría ya a 10 px mínimo) y n.º 6 (24×24, asa de 24 px) hechas **sin compilar ni probar**. Falta n.º 7 (ancho por defecto del panel en Studio: 400 px con `oldDefault` 320).
- **T3 hecha** en la ronda de pulido del 2026-11-26 (n.º 7 incluido) → [[Pruebas - Ronda de pulido 2026-11-26]].
- Ronda de pulido y prueba sin conexión (issue #2) el 2026-11-26; el propietario pidió volver al sprint.
- **T4 hecha** (2026-11-26): `migrate.rs` (marca `version.json`, copia en `Respaldo 0.1/`), bienvenida en dos pasos, «Novedades de Enn 0.2», «Actualizar el descargador solo» y avance del análisis en la biblioteca → [[Pruebas - Sprint 7]].
- **T5 hecha** (2026-11-26), falta lo del propietario → [[Pruebas - Sprint 7#T5 — Empaquetado y actualizaciones]]:
  - versión `0.2.0-beta.1`;
  - NSIS por usuario en español e inglés, con WebView2 por instalador en línea;
  - `updates.rs`: busca a los 30 s y cada 6 h, baja y comprueba la firma, punto en Ajustes y «Reiniciar para actualizar»;
  - claves propias en `%USERPROFILE%\.tauri\` (fuera del repositorio y de OneDrive);
  - flujo `.github/workflows/release.yml` y `scripts/latest-json.mjs`.

  **Le toca al propietario**:
  1. Copia cifrada de `enn-updater.key` fuera del equipo.
  2. Secretos de GitHub `TAURI_SIGNING_PRIVATE_KEY` y `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` (vacío).
  3. Solicitud a SignPath Foundation; al aprobarla, la variable `SIGNPATH_ORGANIZATION_ID` y compañía.

  No hecho: ffmpeg reducido (el instalador pesa 51 MB).
- **T6 hecha** (2026-12-02) → [[Pruebas - Sprint 7#T6 — Licencias y documentación]]:
  - `ui/licenses/`: herramientas y fuente, 338 bibliotecas de Rust (`scripts/licenses.mjs`), GPL-3.0, OFL 1.1, MIT;
  - «Ver licencias» en Ajustes → Acerca de;
  - aviso de uso responsable en Descargas;
  - `README` (instalar, SmartScreen, privacidad, uso responsable, informar de fallos, problemas conocidos, licencias), `CHANGELOG.md` y plantilla de fallos con «Copiar diagnóstico»;
  - [[Arquitectura]] y [[Características actuales]] al día.
- **T7 en curso** (2026-12-02): instalada la beta encima de la 0.1 del propietario, con permiso; todo se conserva. Arreglado de paso el doble clic que reproducía dos veces → [[Pruebas - Sprint 7#T7 — Instalación encima de la 0.1 (2026-12-02, con permiso del propietario)]]. Revisión de código: 7 arreglos → [[Pruebas - Sprint 7#T7 — Revisión de código (2026-12-02)]]. Prueba de 3 horas: 68 canciones sin fallos, el proceso de Rust no crece; WebView2 sube ~90 MB y se queda plano; 17 cortes de audio por localizar → [[Pruebas - Sprint 7#T7 — Prueba de 3 horas (2026-12-02, 12:45–15:46, pedida por el propietario)]]. Falta: 8 h (con permiso), revisión de código y seguridad, actualización real, matriz, publicación de prueba.
