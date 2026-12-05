---
resumen: Reparto del Sprint 6 (Video de fondo) en tareas con prueba primero. Abre con la prueba corta desechable (video real de fondo, nítido y borroso, midiendo CPU y GPU) antes de construir nada. Respuestas de apertura del propietario: 480p por defecto, portada viva cuando no hay video, la biblioteca existente solo al reproducir.
estado: hecho, falta la revisión del propietario
actualizado: 2026-11-25
tags: [enn, beta, sprint, video, tareas]
---

# Sprint 6 — Tareas

Diseño en [[Sprint 6 - Video de fondo]]. Resultados en `05 Registro/Pruebas - Sprint 6.md`.

## Apertura (2026-11-25)

Copia de seguridad en `.snapshots/sprint-6-inicio-2026-11-25.zip` (175 archivos; vale también como cierre de lo hecho tras el Sprint 5: volumen, destello al compás y estilo A, todo aún sin commitear).

Respuestas del propietario a las preguntas de la nota:

| Pregunta | Respuesta | Qué cambia |
|---|---|---|
| 1. Calidad por defecto | **480p** (la nota recomendaba 360p) | ≈ 7 MB por canción de 3 min en vez de ≈ 4 MB. El objetivo de disco del plan maestro (≤ 5 MB de media, pensado para 360p) pasa a **≤ 8 MB**. Con el tope de 2 GB caben ~280 videos. La prueba corta mide 480p como caso principal (y 360p y 240p para comparar); la opción «Alta» de la nota pasa a ser la de fábrica y 360p queda como «Ahorro» |
| 2. Canciones sin video oficial | **Portada viva** (la recomendada) | Lo que dice la nota |
| 3. La biblioteca que ya tienes | **Al reproducirlas**: solo cuando suena una canción que no tiene video, en segundo plano | No hay búsqueda masiva ni botón de lote; las descargas nuevas lo traen con el audio |
| 4. «o migre» | Sin preguntar: el plan maestro ya lo dejó decidido («cuando la canción cambia» y «al traer la biblioteca existente»); con la respuesta 3, lo segundo es al reproducir | — |

## Tareas

| # | Tarea | Hecho cuando |
|---|---|---|
| T1 | **Prueba corta desechable**: un video real en 240p, 360p y 480p de fondo en Enn real (rama de pruebas, nada se queda), nítido y con el borroso barato (lienzo de 160×90 a 15 fps ampliado); sonda de códec (`mediaCapabilities`); CPU y GPU con video nítido, borroso y apagado | Medidas apuntadas; presupuesto (≤ +3 % CPU, ≤ +8 % GPU) confirmado o diseño ajustado; el propietario ve las tres calidades |
| T2 | **Qué video corresponde** (`video.rs`): tipo del id de YouTube, búsqueda del oficial por artista, título y duración (± 3 s → sincronizado; otra duración → ambiente; nada → ninguno), canción local por etiquetas con umbral, detección de imagen fija (5 fotogramas con ffmpeg) | Pruebas de emparejado e imagen fija (clips sintéticos) en verde |
| T3 | **Almacén**: `Video/<id>.<ext>` en la carpeta de datos, campo `video` en `insights`, tope (2 GB) con borrado de los menos vistos, borrado con la canción (contado entre FLAC y M4A del mismo id), limpieza de huérfanos, ids validados antes de formar rutas, protocolo de archivos limitado a `Video/` | Pruebas del almacén en verde |
| T4 | **Descarga**: por el grupo de descargas con menos prioridad que el audio; con cada descarga nueva y al reproducir una canción sin video; reintento con espera creciente; nunca retrasa el audio; respeta la conexión de uso medido | Un video llega solo al reproducir y al descargar; el audio no espera |
| T5 | **Capa de video** (`ui/bgvideo.js`): estados (reposo nítido; uso, Studio borroso; mini, oculto, ahorro apagado; pausa desaturado), fundido de entrada ≥ 800 ms tras el primer fotograma, cruce de 600 ms, precarga 5 s antes del final, sincronía (80 ms → velocidad ± 3 % hasta 20 ms; 500 ms → salto), modo ambiente en bucle | `bgvideo.test.js` (sincronía con relojes simulados, máquina de estados) y arnés del navegador sin fotograma negro |
| T6 | **Portada viva y controles**: portada viva; «Video» en Fondo del panel; Ajustes → Almacenamiento (cuántos, cuánto, tope, calidad, borrar todos); menú de la canción («No usar video», «Elegir otro video», «Quitar video»); pregunta en el primer uso | Visto en Enn real |
| T7 | **Medidas y cierre** a 1080p: CPU y GPU, tamaño medio en 20 descargas reales, una hora sonando sin crecer la memoria; pruebas a mano de la nota | `Pruebas - Sprint 6.md` |

## Estado (2026-11-25)

T1 hecha: presupuesto de CPU cumplido de sobra (+0,2); GPU en el límite (+6 a +9 de 3D) por repintar la interfaz translúcida encima del video, no por el video; frente al visualizador de hoy, el video ahorra. Detalle en [[Pruebas - Sprint 6]].

T2 hecha: con la búsqueda real, el 75 % de la biblioteca tiene video (57 % sincronizado); el resto, portada viva.

**T1–T7 hechas (2026-11-25).** Medidas en [[Pruebas - Sprint 6]]: el video 1080p cuesta +1,6 de CPU (✅) y +11 de GPU 3D más +6 de decodificación (❌ frente a +8; a 480p cabía), pero gasta mucho menos que el visualizador de antes. Prueba de una hora hecha el mismo día: 16 videos en radio, la memoria no crece (842 → 829 MB de mediana). Faltan: Studio sin video como referencia, la precarga comprobada a mano y la revisión del propietario. Copia de cierre en `.snapshots/sprint-6-fin-2026-11-25.zip`.

## Decisiones de la ejecución

- **T1 — protocolo propio `ennvideo://`** (`video.rs`, se queda) en vez del protocolo de archivos de Tauri: no hace falta activar otra función de Tauri, solo sirve nombres validados (letras, cifras, `-`, `_`; `.mp4` o `.webm`) de la carpeta `Video/`, con rangos de bytes para buscar dentro del video, y cada petición se atiende fuera del hilo principal. 3 pruebas.
- **T1 — el diseño se mantiene**: 480p, AV1 → VP9 → H.264 (los tres admitidos y de bajo consumo en esta máquina; AV1 el más pequeño y el más barato), borroso por lienzo de 160×90 a 15 fps.
- **T1 — ajuste nuevo**: con video detrás, los paneles usan un desenfoque de fondo más barato o un fondo casi opaco (lo que cuesta GPU es repintar la interfaz translúcida en cada fotograma del video). Se mide en la T7.
- **T2 — módulo aparte, `video_match.rs`** (no dentro de `video.rs`, que sirve los archivos): la lógica es pura y con pruebas; solo `fetch_meta`, `search` y `sample_frames` llaman a yt-dlp y ffmpeg.
- **T2 — cuándo vale la propia subida**: si no es solo audio («Provided to YouTube by», «Auto-generated by YouTube», canal «- Topic»), no es cuadrada (las portadas fijas suelen ser 1:1), su título no delata audio, letra o visualizador, y dura al menos 30 s. Entonces sincronía exacta (o ambiente si dura otra cosa).
- **T2 — cómo se elige el oficial**: búsqueda «primer artista + título + official video» (8 resultados). Vale si el título contiene el título de la canción (sin lo que va entre paréntesis ni tras « - ») como palabras enteras, el canal o el título nombran a alguno de sus artistas («TorrenteVEVO» cuenta como Torrente), no es otra subida «- Topic», dura al menos 30 s y como mucho 2,5 veces la canción, y su título no dice reacción, karaoke, cover, 8D, slowed, sped up, nightcore, remix, en vivo, directo, instrumental, letra, lyric, visualizer, audio, 1 hora, loop… (salvo que la canción lo lleve: un remix busca su remix). Gana el primero sincronizado (± 3 s) en el orden de la búsqueda; si no hay, el primero de ambiente.
- **T2 — imagen fija**: cinco fotogramas grises de 32×18 (al 10, 30, 50, 70 y 90 %); si la mayor diferencia media entre dos seguidos es menor que 1,5 (de 255), es una imagen. Entonces se prueba el siguiente candidato (`resolve` acepta los ids ya descartados).
- **T2 — canción local sin artista**: si el nombre es «A - B», se prueban las dos lecturas («título - artista» y al revés) sobre la misma búsqueda.
- **T2 — no se aceptan videos de letra** aunque sean del artista («Letra Oficial»): el propietario eligió portada viva antes que cualquier video que no sea el oficial. Se puede revisar si se quiere más cobertura.
- **T3/T4/T5 adelantadas en lo básico** (2026-11-25, el propietario quería ver los videos con sus canciones): índice `Video/index.json` por canción (`ok` con id, archivo, modo y desfase; `none` caduca a los 7 días), descarga al sonar (480p sin audio, `FORMAT` en `video_store.rs`), imagen fija → siguiente candidato (hasta 3), capa `ui/bgvideo.js` con estados, fundidos, sincronía y velo. El visualizador se apaga mientras se ve el video. Lo que falta de cada tarea sigue en la tabla.
- **T5 — el primer fotograma se espera con el evento `playing`**, no con `requestVideoFrameCallback`: con el video invisible (opacidad 0 hasta el fundido) Chromium no presenta fotogramas y la llamada no llegaba nunca.
- **T5 — sincronía proporcional**: velocidad = 1 − desfase (s), con tope de ±3 %: recupera el desfase en un segundo y converge por debajo de 20 ms (con un valor fijo de 3 % se quedaba en ~30 ms).
- **T3 — «los menos vistos» = los que hace más que no se ven** (`last_used`, se apunta cada vez que se pinta); el que suena nunca se borra por el tope. La limpieza corre al quitar pistas, al vaciar o refrescar la biblioteca y 30 s después de arrancar; un archivo suelto solo se borra si lleva más de 10 min (uno recién bajado aún no está en el índice) y una descarga a medias, más de una hora.
- **T4 — reintentos en memoria** (no se guardan: al reiniciar Enn se vuelve a intentar). Conexión de uso medido con la API de Windows (`NetworkInformation`, coste Fijo o Variable, itinerancia o límite superado); si no se puede saber, se baja.
- **T6 — menú de la canción**: «Buscar otro video», «Sin video en esta canción», «Volver a usar video» (solo con «Fondo: Video»). «Elegir otro video» a mano (pegar un enlace) queda fuera: «Buscar otro» cubre el caso del video equivocado. La pregunta del primer uso va con el Sprint 7 (distribución).
- **T5 — dos videos y «espera» al cambiar de canción**: el de antes sigue sin sincronía hasta saber qué va (así no pasa por negro); el nuevo se carga atrás y se cruza en 600 ms. La precarga (5 s antes del final) solo mira lo guardado: `video_for` con `peek` no empieza descargas.
- **T7 — portada viva a 15 pasos por segundo** desde JS en vez de una animación CSS: la animación se recomponía a la frecuencia de la pantalla y costaba +15 de GPU; ahora, nada medible.
- **Petición del propietario — calidad 1080p de fábrica** (cambia la respuesta de apertura, 480p): «Calidad del video» en Fondo (480/720/1080), el índice guarda la altura de cada video y uno de menos calidad que la pedida se vuelve a bajar. Disco: ≈ 12 MB por canción de 3 min (el objetivo del plan pasa de ≤ 8 a ≤ 13 MB de media; con el tope de 2 GB, unos 165 videos). Coste de GPU a medir en la T7 (en la T1, 240p y 480p costaban lo mismo).
- **T6 adelantada en parte**: «Video» es una opción de Fondo (de fábrica), con la portada viva cuando la canción no tiene video; la intensidad del fondo vale también para el video. Botón de Personalizar con una paleta (petición del propietario).
- **Petición del propietario — barra de descarga del video** (`ui/videobar.js`): abajo a la izquierda junto al menú lateral, solo mientras se descarga, con rebote al entrar y ✓ al terminar. Contrato con el motor: evento `video://dl` `{ key, title, state: start | progress | done | fail, pct }`. La T4 lo emite desde la descarga real; `fail` (no hay video) la quita sin aviso.
- **T1 — hallazgo de la biblioteca**: casi todas las canciones de la biblioteca están en YouTube como audio con una imagen cuadrada fija (1080×1080). La búsqueda del video oficial (T2) es lo que decide si la mayoría tiene video o portada viva.
