---
resumen: Pruebas del Sprint 6 (Video de fondo). T1, prueba corta: un video de 480p AV1 de fondo cuesta ≈ +0,2 puntos de CPU y +6 a +9 de GPU 3D (más 2 del motor de video) sobre la app sin nada detrás; en cambio, frente al visualizador de hoy ahorra ~8,5 de CPU y ~16–19 de GPU. Cero fotogramas perdidos. Hallazgo: el visualizador, con la ventana maximizada, es lo que más gasta de Enn.
estado: hecho, falta la revisión del propietario
actualizado: 2026-11-25
tags: [enn, beta, sprint, pruebas, video, rendimiento]
---

# Pruebas — Sprint 6

Diseño en [[Sprint 6 - Video de fondo]]; reparto y decisiones en [[Sprint 6 - Tareas]].

## T7 — Medidas (2026-11-25)

**Cómo**: Enn real maximizado (1920×1032, Radeon 760M, 12 hilos), sonando, Simple en reposo salvo donde se dice; CPU y memoria privada de Enn y todos sus procesos, GPU de esos procesos por motor; 30 s por estado (se descartan los 4 primeros). Dos rondas (la portada viva se volvió a medir tras su arreglo).

| Fondo | CPU | GPU 3D | GPU video | Memoria |
|---|---|---|---|---|
| Nada detrás | 5,2–5,7 % | 11,5–16,8 % | 0 % | 472–569 MB |
| **Video 1080p nítido** («woa», sincronizado) | 6,8 % | 22,5 % | 5,9 % | 658 MB |
| Portada viva (animación CSS, antes del arreglo) | 6,2 % | 26,8 % | 0 % | 581 MB |
| **Portada viva a 15 pasos por segundo** | 5,4 % | 15,4 % | 0 % | 439 MB |
| Visualizador Traza (lo de antes) | 12,6 % | 46,4 % | 0 % | 659 MB |
| Video 1080p borroso, en Studio | 9,1 % | 40,8 % | 4,1 % | 834 MB |

**Lectura**
- **CPU**: el video 1080p cuesta **+1,6 puntos** sobre no tener nada (presupuesto +3 ✅).
- **GPU**: **+11 de 3D y +6 del motor de video** sobre no tener nada (presupuesto +8 ❌). En la T1, a 480p, era +6–9 y +2: la calidad Máxima que pidió el propietario cuesta unos 6 puntos más. Con «Ahorro» (480p) se vuelve al límite.
- **Frente a lo de antes** (el visualizador, que era lo de fábrica): el video gasta **5,8 puntos menos de CPU y 24 menos de GPU 3D**. Pasar de Traza a Video hace que Enn gaste menos.
- **Portada viva**: con una animación CSS se recomponía a la frecuencia de la pantalla y costaba +15 de GPU, más que el propio video. Movida a `bgvideo.js` a 15 pasos por segundo (el vaivén es tan lento que no se nota), ya no cuesta nada medible.
- **Memoria**: +89 MB con el video 1080p (dos decodificadores durante el cruce; el que sale se suelta). El total con WebView2 (440–660 MB) sigue lejos del objetivo del plan (≤ 280 MB), pero eso ya pasaba sin video (issue #1 de Zaphkl).
- **Studio** no tiene medida sin video (la suya propia, con ecualizador y espectro, ya es más pesada): queda pendiente compararlo.
- **Tamaño de los videos** (15 bajados de verdad): 480p 7,6 MB de media (9), 720p 19,1 MB (3), 1080p 13,8 MB (3). Los de 720p pesan más que los de 1080p porque esos videos no tenían AV1 a 720p y fueron en VP9 o H.264. Media de todo: 11 MB por video.

**Prueba de una hora** (2026-11-25, 17:15–18:17, con permiso del propietario): Enn de pruebas sonando sola en modo radio, en Simple y en reposo, con Fondo en Video a 720p (lo que había elegido el propietario). Muestra cada 15 s de la memoria privada de Enn y todos sus procesos (248 muestras).
- **Qué sonó**: al menos 20 canciones. 16 con video (15 sincronizados y 1 de ambiente; 15 bajados mientras sonaba su canción y 1 que ya estaba guardado; los cinco que se miraron son AV1 a 720p o menos, de 12 a 21 MB) y 4 sin video («none», portada viva).
- **Memoria: no crece.** La mediana del primer cuarto de hora es 842 MB y la del último, 829 MB; la recta ajustada baja 31 MB por hora. Sube y baja entre 723 y 975 MB según la canción; los picos coinciden con las descargas (yt-dlp y ffmpeg son procesos hijos un momento: 8 procesos pasan a 11). El proceso principal de Rust se queda en 19–22 MB toda la hora.
- **CPU**: 6,6 % de media de la máquina, con 15 descargas por medio. **GPU 3D**: 17–30 % por tramos de 5 minutos.
- **Lo que no midió**: el motor de video de la GPU. En esta Radeon se llama «Video Codec 0», no «VideoDecode», y el muestreo no lo reconoció (siempre 0). Al terminar, sí aparecía en uso (3–9 %).

La memoria total (unos 820 MB de media) es más alta que en la T7 (658 MB), sobre todo por los procesos hijos de WebView2 que se reparten la carga de la portada, el video y la radio. Pero no crece con el tiempo, que es lo que se pedía.

## T5 — Cruce entre canciones (2026-11-25)

Dos videos: el que se ve y el de atrás. Al cambiar de canción, el de antes sigue (sin sincronía) hasta saber qué va; si la nueva tiene video, se carga atrás y se cruzan en 600 ms cuando ya decodifica (en el borroso, el lienzo mezcla los dos); si no, entra su portada viva. 5 s antes del final se precarga el video de la próxima canción de la cola, solo si ya está guardado (no adelanta descargas). Comprobado en Enn real: de «woa» a «Charmander», el video de «woa» seguía a los 0,3 s y el de «Charmander» entró en 68 ms. **La precarga no se comprobó a mano** (necesita una canción con video guardado justo detrás en la cola).

## T2 — Qué video corresponde (2026-11-25)

**Automáticas** (`video_match.rs`, 11 pruebas): subidas de solo audio («Provided to YouTube by», «- Topic») y portadas cuadradas; la propia subida vale si es un video (sincronizada o de ambiente), no si es cuadrada, dice «Official Audio» o dura menos de 30 s; con los resultados de verdad de la búsqueda de «GUARAPEATE», gana el oficial sincronizado (150 s frente a 149) y no el de reacción ni el de otra canción; otra duración → ambiente; un sincronizado más abajo gana a un ambiente más arriba; recopilación de una hora → no; letra, lyric, audio, slowed, en vivo, remix, traducción → no (un remix sí busca su remix); otro artista con el mismo título → no; canal «TorrenteVEVO» cuenta como Torrente; canción local sin artista «Girls - aespa» se lee en los dos sentidos; **imagen fija con dos clips sintéticos de ffmpeg** (uno quieto, uno en movimiento) bien clasificados. Más 2 con red (ignoradas por defecto).

**Con tu biblioteca de verdad** (114 canciones distintas, búsqueda real en YouTube):

| Resultado | Canciones |
|---|---|
| Su propia subida es un video | 26 |
| Video oficial encontrado, sincronizado (± 3 s) | 39 |
| Video oficial con otra duración (ambiente) | 20 |
| Ninguno → portada viva | 29 |

**75 % con video** (57 % sincronizado). Las que se quedan sin video son sobre todo canciones de artistas pequeños sin video oficial (Underaiki, Kid Lucilfer, AgusFortnite2008), muy cortas (14–57 s) o con solo video de letra («Chikiluki», «¿Llorarías por mí?»: el propietario eligió portada viva antes que videos que no sean el oficial). Tras el recuento se añadieron las canciones locales sin artista (aespa, ITZY: ahora encuentran su MV, de ambiente) y el filtro de traducciones (una subida de fans «[ENGLISH TRANSLATION]» había pasado).

**Muestra a mano** de 20 elegidos: 17 son el video oficial del artista o una resubida fiel (Jossie A, Great Yiyi, Aminé, ILLIT, Daft Punk, MY FIRST STORY, Kid Lucilfer…); 1 era la traducción de fans (ya filtrada); 2 son resubidas con la portada cuadrada fija (1080×1080), que la comprobación de imagen fija descarta al bajarlas, pasando al siguiente candidato (eso ocurre en la T4).

## T1 — Prueba corta (2026-11-25)

### Cómo se midió

- **Máquina**: pantalla de 1920×1080, AMD Radeon 760M (integrada), 12 hilos. Enn real (compilación de pruebas) **maximizado** (1920×1032), en Simple, sonando, con la lista de canciones abierta.
- **Video**: «woa» (underaiki), un video de verdad en movimiento, 16:9, 24 fps, sin sonido, en bucle detrás de toda la app (sin velo, el peor caso). Bajado con yt-dlp en AV1, VP9 y H.264. Servido por el protocolo nuevo `ennvideo://` (`video.rs`), que se queda.
- **Borroso**: el video se pinta en un lienzo de 160×90 a 15 imágenes por segundo, con desenfoque y oscurecido, y se amplía; el video nítido se oculta.
- **Estados** de 30 s cada uno, lanzados por una capa desechable (ya borrada) que dejaba la hora de cada cambio en el registro de depuración. Fuera, un muestreo por segundo de la CPU de Enn y todos sus procesos hijos (WebView2) y de la GPU de esos procesos por motor. Se descartan los 4 primeros segundos de cada estado. Dos rondas.
- **Sonda de códec** (`mediaCapabilities`, 854×480): AV1, VP9 y H.264, los tres **admitidos, fluidos y de bajo consumo** en esta máquina → AV1 primero, como dice el diseño.

### Resultados

CPU en % de la máquina entera (12 hilos); GPU en % de uso de cada motor, sumado para los procesos de Enn.

| Estado | CPU | GPU 3D | GPU video | Fotogramas perdidos |
|---|---|---|---|---|
| Hoy: visualizador encendido, sin video | 15,6–16,3 % | 56–58 % | 0 % | — |
| **Nada detrás** (sin visualizador ni video) | 7,1–7,3 % | 30–35 % | 0 % | — |
| 480p AV1 nítido | 7,4–7,6 % | 41,3–41,4 % | 2,2 % | 0 de 720 |
| 480p AV1 borroso | 7,4–7,6 % | 34,8–38,4 % | 2,2 % | 0 |
| 360p AV1 nítido | 7,1 % | 38,1 % | 1,7 % | — |
| 240p AV1 nítido | 7,1 % | 38,3 % | 0,1 % | — |
| 480p VP9 nítido | 7,8 % | 44,3 % | 2,2 % | — |
| 480p H.264 nítido | 7,4 % | 43,1 % | 1,9 % | — |

**Tamaño** (video de 117 s): 480p AV1 3,4 MB (≈ 5,2 MB por canción de 3 min), VP9 4,8 MB, H.264 8,9 MB; 360p AV1 2,4 MB; 240p AV1 1,5 MB.

### Lectura

- **CPU**: el video cuesta **+0,1 a +0,3 puntos** sobre la app sin nada. Decodificar es barato: lo hace la GPU (motor de video, 2 %). ✅ (presupuesto +3).
- **GPU**: +6 a +9 puntos de 3D más 2 del motor de video sobre la app sin nada; justo en el límite del presupuesto (+8) con la interfaz abierta encima. La resolución apenas cambia el 3D (240p y 480p, lo mismo): lo que cuesta no es el video sino **volver a pintar la interfaz translúcida encima** en cada fotograma (los paneles difuminan lo que tienen detrás, y detrás ahora hay algo que se mueve 24 veces por segundo). El ruido entre rondas es de ±3 puntos.
- **Frente a lo de hoy** (visualizador encendido, que es lo de fábrica): el video **ahorra** ~8,5 puntos de CPU y ~16–19 de GPU. Como el diseño dice que el video sustituye al visualizador, poner video hace que Enn gaste **menos** que ahora.
- **AV1** es el mejor en todo: el más pequeño y el más barato de pintar; VP9 y H.264 cuestan algo más de 3D y pesan más.

### Ajustes al diseño

- **Se mantiene** el diseño (480p AV1 → VP9 → H.264; borroso por lienzo pequeño). No hace falta bajar la calidad.
- **Nuevo**: con video detrás, los paneles de la interfaz usan un desenfoque de fondo más barato (o fondo casi opaco) y en reposo, donde el video va nítido, el cromo ya está escondido. Se mide en la T7 contra el presupuesto, con la app en reposo y en uso.
- **Hallazgo aparte**: el visualizador, a pantalla completa, es lo que más gasta de Enn (+8,5 de CPU y +25 de GPU sobre no tener nada). Va al tablero como tarea de rendimiento.

### Cómo se ve

El propietario ya eligió 480p. Las capturas (480p nítido, borroso, 360p y 240p) se le mandaron en el chat; en una captura reducida apenas se distinguen 360p y 480p detrás de la interfaz.
