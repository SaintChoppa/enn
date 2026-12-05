---

kanban-plugin: board
resumen: Tablero de trabajo (plugin Kanban); una tarjeta por tarea, el detalle está en la nota enlazada.
estado: vivo
actualizado: 2026-11-09
tags: [enn, kanban, seguimiento]

---

## Por hacer
- [ ] Dependencias: pasar a Tauri 2.13 (wry 0.58, tao 0.38) después de la beta, con una ronda de pruebas; y `cargo audit` en la CI ([[Pruebas - Sprint 7]])

- [ ] Audio: ya instalada (2026-12-04); tras unas horas de uso normal, mirar `enn.log` (esperado: 0 «corte de audio» salvo al perder Windows el dispositivo) y en «Copiar diagnóstico» que diga «prioridad multimedia» ([[Pruebas - Sprint 7]])
- [ ] Memoria: la de WebView2 sube ~90 MB entre la 1.ª y la 2.ª hora y luego se queda plana; medir proceso a proceso (al acabar, el de la GPU tenía 310 MB) ([[Pruebas - Sprint 7]], issue #1)
- [ ] Ronda 2026-11-26 · Revisión del propietario: avisos nuevos, colecciones con orden, Géneros/Por año/Actividad, la tarjeta en ventanas estrechas ([[Pruebas - Ronda de pulido 2026-11-26]])
- [ ] Issue #7 (cerrada) · Propietario: oír el cruce tras subir el Fade a mitad de canción (el registro ya lo confirma en la Enn real, 2026-12-04) ([[Pruebas - Sprint 7]])
- [ ] Issue #4 · Decide el propietario: ¿resolver de antemano más resultados de la búsqueda (más red y CPU) para bajar la vista previa en frío de 4 s?
- [ ] Issue #5 · Terminar la revisión: `downloader.rs` (cancelar, terminar, reintentar) y el hilo de audio (`render_into`, `mix_preview`)
- [ ] Sprint 7 · Propietario: copia cifrada de `%USERPROFILE%\.tauri\enn-updater.key` fuera del equipo y secretos de GitHub `TAURI_SIGNING_PRIVATE_KEY` (contenido del archivo) y `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` (vacío)
- [ ] Sprint 7 · Propietario: solicitud a SignPath Foundation; al aprobarla, variables `SIGNPATH_ORGANIZATION_ID`, `SIGNPATH_PROJECT_SLUG`, `SIGNPATH_SIGNING_POLICY_SLUG` y secreto `SIGNPATH_API_TOKEN`
- [ ] Sprint 7 · Tamaño: ffmpeg reducido (solo lo que usa Enn) si baja de 40 MB sin perder funciones
- [ ] Playlists: viven en `Enn Playlists\Enn Playlists\` (carpeta repetida, ya era así en la 0.1); revisar `plstores.rs` sin perder las existentes
- [ ] Playlists: la vista sigue con acordeones «▶»; pasarla al diseño de pastillas y página como Géneros y Por año
- [ ] Vista previa: algunas canciones dan «403 Forbidden» de YouTube aunque se pida otra URL; probar a bajar el trozo con yt-dlp (`--download-sections`) en vez de abrir la URL con ffmpeg ([[Pruebas - Ronda de pulido 2026-11-26]])
- [ ] Issue #2 · Revisión del propietario: quitar el cable un momento y mirar los avisos (el camino «el navegador sabe que no hay red» no se probó)
- [ ] Issue #3 · Revisión a ojo del propietario de las animaciones de descarga y de la vista previa
- [ ] Issues #1–#6 · Comentar y cerrar en GitHub lo hecho (con el visto bueno del propietario; la #7 ya, 2026-12-04)
- [ ] Memoria visible (~500 MB en RAM, objetivo 200): siguiente paso, carátulas por protocolo en vez de base64 (issue #1, punto 3)
- [ ] Studio a 1024 px con el paramétrico abierto: las bandas necesitan barra de desplazamiento; ¿pasar el paramétrico debajo?
- [ ] Beta 0.2 · Sprint 6: revisión a mano del propietario y Studio sin video como referencia ([[Pruebas - Sprint 6]])
- [ ] Beta 0.2 · Rendimiento: el video 1080p pasa del presupuesto de GPU (+17 frente a +8; a 480p cabía): probar a bajar el repintado de la interfaz encima del video ([[Pruebas - Sprint 6]])
- [ ] Beta 0.2 · Sprint 5: revisión a mano por el propietario (cada opción del panel en vivo; el destello con una canción densa, una suave y una con mucho grave) ([[Pruebas - Sprint 5]])
- [ ] Beta 0.2 · Memoria: ~490 MB (objetivo 200 MB). Aplazado por el propietario (2026-11-21): «primero hagamos y luego pensamos en ahorrar» ([[Pruebas - Sprint 1]], issue #1)
- [ ] Beta 0.2 · Medir CPU con la ventana cerrada a la bandeja de verdad y CPU sonando en Simple
- [ ] Beta 0.2 · Vista previa en frío tarda 4–6 s (objetivo < 4 s): ¿resolver más resultados de antemano? Pregunta al propietario ([[Pruebas - Sprint 2]])
- [ ] Beta 0.2 · Revisión del propietario del *feel* de las descargas (llenado, «finalizando», anillos de la vista previa)
- [ ] Beta 0.2 · Descargas: preguntar antes de un lote de más de 10 con conexión de uso medido (Sprint 7)
- [ ] Beta 0.2 · Radio: 30 minutos con la biblioteca real apuntando los saltos que chirrían (objetivo ≤ 1 de cada 15) ([[Pruebas - Sprint 3]])
- [ ] Beta 0.2 · Etiquetas: «Pop latino» abarca casi todo el urbano en español (Deezer solo dice «Latin Music»). ¿Last.fm o reglas por artista? Pregunta al propietario
- [ ] Beta 0.2 · Etiquetas: K-pop y títulos con mucho ruido sin etiquetas (10 de 111); limpiar más el título (Sprint 7)
- [ ] Beta 0.2 · Sprint 4: revisión a mano del movimiento por el propietario (tacto en su monitor, a velocidad normal y a cámara lenta; y al día siguiente)
- [ ] Beta 0.2 · Rendimiento: el visualizador a pantalla completa gasta +8,5 puntos de CPU y +25 de GPU sobre no tener nada ([[Pruebas - Sprint 6]])
- [ ] Beta 0.2 · Rendimiento: tarea de 71–93 ms en la primera entrada a Studio de cada sesión ([[Pruebas - Sprint 4]])
- [ ] Beta 0.2 · Sprint 7 — Estabilizar, empaquetar y lanzar ([[Sprint 7 - Beta]]): T1–T6 hechas; T7 en curso: instalación encima de la 0.1, revisión de código y prueba de 3 h hechas; seguridad hecha (2026-12-04); faltan 8 h (si el propietario la quiere), actualización real y matriz ([[Sprint 7 - Tareas]])
- [ ] Logo: confirmar permiso o licencia del dibujo antes de publicar el repo (ADR #132)
- [ ] Probar de oído la salida exclusiva tras la corrección del 2026-11-09 (archivos de 44,1 / 96 kHz)
- [ ] Visualizador: revisión del propietario (difuminado, movimiento, sincronía del pulso con el golpe)
- [ ] Buscador: probar el aviso con la red cortada (la descarga real desde las pastillas ya se probó el 2026-11-17)
- [ ] Ecualizador: confirmar que no vuelve el +12 dB tras la corrección de los atajos de teclado (ADR #128). Si vuelve, buscar «EQ:» en el log
- [ ] Rediseño: revisión del propietario del *feel* de las animaciones (botones, cambio de modo, cajón, arrastre de la cola)
- [ ] Volumen de la app: quedó en 0 tras las pruebas del 2026-11-09 (antes 126); subirlo a mano
- [ ] Botón del mezclador `#btn-mixer`: decidir si se muestra (el código dice que se oculta a propósito, por Ctrl+Alt+M) — decide el propietario
- [ ] Reposo en Simple: el bloque queda algo alto porque la cola oculta sigue reservando su espacio
- [ ] Ecualizador desplegado en Simple: la portada hace scroll, conviene vigilarlo
- [ ] Revisar la decisión del ecualizador cuando el propietario la vea montada (salió reñida: 0,51 frente a 0,37)
- [ ] A ojo del propietario: el *feel* del cambio de modo y de las entradas; ¿la inactividad aplica en toda Simple o solo en «Reproduciendo»?
- [ ] Documentar el sistema de botones por tokens y los estados de foco en [[Diseño - Sistema visual]]
- [ ] La carpeta `C:\Users\hectr\Music` quedó casi vacía: confirmar si hay que volver a escanear la música

## En curso


- [ ] Zaphkl · [#1](https://github.com/SaintChoppa/enn/issues/1) Auditoría de memoria (~490 MB frente a 200 MB)
- [ ] Zaphkl · [#2](https://github.com/SaintChoppa/enn/issues/2) Probar sin conexión
- [ ] Zaphkl · [#3](https://github.com/SaintChoppa/enn/issues/3) Revisión visual de las animaciones de descarga
- [ ] Zaphkl · [#4](https://github.com/SaintChoppa/enn/issues/4) Latencia de la vista previa en frío
- [ ] Zaphkl · [#5](https://github.com/SaintChoppa/enn/issues/5) Revisión de código de los sprints 1–3
- [ ] Zaphkl · [#6](https://github.com/SaintChoppa/enn/issues/6) Pendientes de la auditoría de interfaz



## Hecho

- [x] Instalada la Enn con la revisión de código; la prueba pasa sobre la instalada sin tocar los datos (2026-12-05) ([[Pruebas - Sprint 7]])
- [x] Revisión de todo el código: guardado de `insights.json` a la vez, silueta de artista, videos que no se pueden bajar, listas `.M3U`, restos y docs (2026-12-05) ([[Pruebas - Sprint 7]])
- [x] Sprint 7, T7: revisión de seguridad, sin vulnerabilidades explotables (2026-12-04) ([[Pruebas - Sprint 7]])
- [x] Issue #7 comentada y cerrada en GitHub (2026-12-04)
- [x] Issue #7 · Comprobada en la Enn real: la prueba de reproducción sube el Fade a mitad y la siguiente entra con cruce (2 s); sin el arreglo, falla (2026-12-04) ([[Pruebas - Sprint 7]])
- [x] Instalada la Enn con la prueba de reproducción y la migración de escuchas arregladas; la prueba pasa sobre la instalada sin tocar los datos (2026-12-04) ([[Pruebas - Sprint 7]])
- [x] Escuchas: la migración a id de YouTube ya no le quita la clave a la misma canción en otro formato sin id (2026-12-04) ([[Pruebas - Sprint 7]])
- [x] Pruebas: `--bench-play` apaga radio y repetición mientras mide y no cuenta escuchas; pasa (2026-12-04) ([[Pruebas - Sprint 7]])
- [x] Audio: decodificado por adelantado en un hilo, MMCSS, umbral de corte según la cola del dispositivo y búsqueda exacta (2026-12-04) ([[Pruebas - Sprint 7]])
- [x] Audio: leído el registro de cortes tras 6 h con la Enn reinstalada (2026-12-04) ([[Pruebas - Sprint 7]])
- [x] Reinstalada la Enn del propietario con la revisión de código, el doble clic y los cortes al registro (2026-12-02) ([[Pruebas - Sprint 7]])
- [x] Audio: cada corte va al registro con su hora, lo que duró y si fue esperando al motor o pintando (`perf.rs`, anillo de atómicos y un hilo que lo vuelca cada 2 s) ([[Pruebas - Sprint 7]])
- [x] Sprint 7 · T6 Licencias y documentación: `ui/licenses/`, «Ver licencias», uso responsable, README, CHANGELOG ([[Pruebas - Sprint 7]])
- [x] Sprint 7 · T5 Empaquetado y actualizaciones: 0.2.0-beta.1, NSIS por usuario, actualizador firmado, `release.yml` ([[Pruebas - Sprint 7]])

- [x] Sprint 7 · T4 Primer uso y paso desde la 0.1: bienvenida, novedades, copia en `Respaldo 0.1/` y avance del análisis ([[Pruebas - Sprint 7]])

- [x] Issue #2 · Prueba sin conexión (cortafuegos solo para Enn): 9 casos, 5 fallos arreglados, entre ellos el video marcado «no tiene» 7 días ([[Pruebas - Ronda de pulido 2026-11-26]])

- [x] 2026-11-26 — **Ronda de pulido**: solapes arreglados en 3 tamaños, avisos nuevos, colecciones con orden y géneros reales, video de la siguiente por adelantado, issues #7, #6 y #1 (bandeja) ([[Pruebas - Ronda de pulido 2026-11-26]])
- [x] 2026-11-26 — Auditoría de interfaz: n.º 1 (`inert`, ya estaba) y n.º 2 (resuelto por `modeswitch.js` del Sprint 4)
- [x] 2026-11-25 — **Beta 0.2 · Sprint 6 hecho** (falta la revisión del propietario): video de cada canción de fondo (1080p, sincronizado o de ambiente), portada viva, cruce entre canciones, tope de espacio, borrado con la canción, reintentos, conexión medida, Ajustes y menú de la canción ([[Pruebas - Sprint 6]])
- [x] 2026-11-25 — Arreglo: cerrar Enn ya no pasa a la siguiente canción (cerrar pausa; la interfaz solo avanza con un final de verdad) ([[Registro de cambios]])
- [x] 2026-11-25 — Beta 0.2 · Sprint 6, T2: qué video corresponde a cada canción (75 % de la biblioteca con video, 57 % sincronizado) ([[Pruebas - Sprint 6]])
- [x] 2026-11-25 — Beta 0.2 · Sprint 6, T1: prueba corta del video de fondo (CPU +0,2; GPU +6–9; ahorra frente al visualizador) ([[Pruebas - Sprint 6]])
**Complete**
- [x] 2026-11-24 — **Beta 0.2 · Sprint 5 hecho** (falta la revisión a mano del propietario): preferencias en `prefs.json` con copia síncrona, panel «Personalizar» construido desde el esquema (botón con el logo, solo Simple), cada opción con su efecto, destello de bordes con limitador (≤ 3/s, sin coste medible) ([[Pruebas - Sprint 5]])
- [x] 2026-11-21 — **Beta 0.2 · Sprint 4 hecho** (falta la revisión a mano del propietario): rebote «suave» configurable, movimiento en controles y listas, ola de color según la causa, Simple ↔ Studio con elementos compartidos y sin cuelgues (auditoría n.º 2), Mínimas sin desplazamientos; percentil 95 de 5–10 ms a 1366×768 ([[Pruebas - Sprint 4]])
- [x] 2026-11-20 — Todo subido a GitHub (código y bóveda) y Zaphkl invitado como colaborador
- [x] 2026-11-17 — **Beta 0.2 · Sprint 3 cerrado**: 91 % de la biblioteca con etiquetas reales, radio que sigue el hilo y lo explica, almacén de escuchas, tarjeta de recomendaciones ([[Pruebas - Sprint 3]])
- [x] 2026-11-17 — **Beta 0.2 · Sprint 2 cerrado**: vista previa de 10 s, descargas en paralelo 2,55× más rápidas, yt-dlp al día solo y verificado, final animado, hallazgo n.º 3 cerrado ([[Pruebas - Sprint 2]])
- [x] 2026-11-16 — **Beta 0.2 · Sprint 1 cerrado**: arranque −40 %, reposo 62 % → ~0,5 %, primer ▶ 140 ms, 0 cortes con carga ([[Pruebas - Sprint 1]])
- [x] 2026-11-13 — Selector de formato encima de la búsqueda de Descargas (ADR #159)
- [x] 2026-11-13 — Cifras del ecualizador más claras, barra de sensibilidad, botones en pastilla (ADR #157, #158)
- [x] 2026-11-13 — Corregido: tras caer el dispositivo sin nada sonando no volvía a sonar nada
- [x] 2026-11-13 — Descargas se mantiene al cambiar de modo; perillas del ecualizador; espectro en lápiz con línea de pico (ADR #155, #156)
- [x] 2026-11-12 — Quitado el aleatorio: lo sustituye la radio (ADR #154)
- [x] 2026-11-12 — Radio al azar por toda la biblioteca, la cola espera (ADR #152)
- [x] 2026-11-12 — «Todas las pistas»: iconos, filas grandes, 4 vistas, buscar abre, segundo clic cierra (ADR #153)
- [x] 2026-11-12 — Igualar volumen entre canciones, automático, con la barra que se mueve sola (ADR #148, #149)
- [x] 2026-11-12 — «Siguientes» vacía al abrir; onda alineada; pastilla más grande; rueda suave (ADR #150, #151)
- [x] 2026-11-12 — Volumen de ancho fijo, sin alargarse (ADR #146)
- [x] 2026-11-12 — Revisión de la app: 7 bugs corregidos (ADR #147)
- [x] 2026-11-12 — Cancelar/salir borra los archivos a medias de la descarga; cancelar mata también ffmpeg (ADR #145)
- [x] 2026-11-12 — Corregidos los 5 bugs de la auditoría (descargador y bandeja, ventana congelada, `#EXTM3U` doble, duraciones ≥ 1 h) (ADR #144)
- [x] 2026-11-09 — Cola: botón ▶ por fila; la fila solo se arrastra (ADR #130)
- [x] 2026-11-09 — Desplegables propios legibles en toda la app (ADR #129)
- [x] 2026-11-09 — Telemetría de Studio en su propia fila a todo el ancho; mínimo de ventana 1366×768
- [x] 2026-11-09 — Biblioteca: «Todas las pistas» con filas completas y orden; «Artistas» en rejilla de 2 columnas con página
- [x] 2026-11-09 — Cola, «Ya en tu biblioteca», paleta en pausa, Simple centrado, lista vieja de Descargas fuera, atajos de teclado
- [x] 2026-11-09 — Buscador de descargas: YouTube Music en tiempo real, pastillas, álbumes oficiales, barras de progreso y telemetría sin recortes → [[Buscador de descargas 2026-11-09]]
- [x] 2026-11-09 — Rediseño: IBM Plex Sans, resortes, transiciones, ventana de Ajustes, Simple centrado con cajón, cola con arrastre, ecualizador con cifras → [[Rediseño de interfaz 2026-11-09]]
- [x] 2026-11-09 — Corregido el modo exclusivo: el motor ya conoce la tasa real del dispositivo (`set_output_format`) → [[Visualizador - Cinta y Traza]]
- [x] 2026-11-09 — Visualizador Cinta y Traza implementado y verificado en la ventana nativa: lookahead real en el motor, `get_viz_frame`, `ui/viz/`, vista Ajustes → [[Visualizador - Cinta y Traza]]
- [x] 2026-11-09 — Bóveda reorganizada para LLM, plugin Kanban instalado, roadmap movido a la bóveda, [[Registro de cambios]] creado y worktrees viejos borrados
- [x] 2026-10-04 — Segunda ronda: centrado en Simple, ecualizador movido a la portada y barra lateral inset → [[Plan de interfaz 2026-10-03]]
- [x] 2026-10-04 — Primera ronda: botón «↻ Reestablecer», cromo que se funde a los 3 s, cola en cristal en Simple, sin barras en Simple, filas de Studio que entran desde la derecha
- [x] 2026-10-03 — Verificación final: `node --check`, eslint, `fmt`, `clippy -D warnings`, 19/19 tests, build y ventana nativa
- [x] 2026-10-03 — Fase 6: notas [[Diseño - Producto]] y [[Diseño - Sistema visual]]
- [x] 2026-10-03 — Fase 5: botones por tokens, `:focus-visible`, `:active` con escala y escala tipográfica
- [x] 2026-10-03 — Fase 4: panel de pistas colapsable y redimensionable, con su estado recordado
- [x] 2026-10-03 — Ecualizador completo en Studio a todo el ancho del escenario; en Simple, plegado detrás de su botón
- [x] 2026-10-03 — Un solo visualizador por modo
- [x] 2026-10-03 — Fases 3 y 3b: ecualizador usable en Studio y movido al escenario
- [x] 2026-10-03 — Fases 2 y 2b: estado sin canciones (4 casos + error de escaneo), sin pista fantasma
- [x] 2026-10-03 — Fase 1: descargas que se abren y cierran a voluntad
- [x] 2026-10-03 — Plan de interfaz escrito y aprobado → [[Plan de interfaz 2026-10-03]]
- [x] 2026-10-03 — Auditoría de bugs con sus correcciones → [[Auditoría de bugs 2026-10-03]]




%% kanban:settings
```
{"kanban-plugin":"board","list-collapse":[false,false,true],"show-checkboxes":true}
```
%%
