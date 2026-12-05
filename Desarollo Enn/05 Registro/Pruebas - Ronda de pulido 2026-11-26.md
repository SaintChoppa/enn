---
resumen: Ronda de pulido pedida por el propietario antes de seguir con el Sprint 7. Barrido automático de solapes en 3 tamaños de ventana, avisos rediseñados, colecciones con orden (Artistas, Álbumes, Géneros, Por año, Actividad), géneros reales, video de la siguiente canción por adelantado y las issues #1, #4, #5, #6 y #7.
estado: hecho, falta la revisión del propietario
actualizado: 2026-11-26
tags: [enn, beta, pruebas, interfaz, rendimiento, issues]
---

# Pruebas — Ronda de pulido (2026-11-26)

Pedido del propietario: «hagamos más pruebas y pon cosas pendientes nuevamente»: interfaz mal colocada, fallos, velocidad y memoria, avisos sin adaptar, ordenar artistas, Géneros/Por año/Actividad con el diseño del resto, video más rápido y las issues sin hacer. El Sprint 7 queda en pausa (T1 y T2 hechas; ver [[Sprint 7 - Tareas]]).

## Interfaz que se pisaba

**Cómo**: `ui/tests/overlap-audit.js` (nuevo, solo para pruebas) busca en la vista de pruebas del navegador cada botón o texto **tapado** por otro elemento o **cortado** por su contenedor (sin contar lo que está fuera de una lista desplazable). Se pasó por las 9 vistas del menú, en Simple y en Studio, a **1024×700, 1366×768 y 1920×1040**.

| Hallazgo | Arreglo |
|---|---|
| Studio: la barra de sensibilidad «×1.0» tapaba las bandas paramétricas (la captura del propietario) | Va en la fila de arriba del ecualizador, a la derecha |
| Simple: la cola «Siguientes» (560 px) llegaba por debajo del panel y su «×» quedaba bajo el asa de redimensionar | Con el panel abierto, la cola se estrecha para acabar 12 px antes |
| Simple a ≤ 1300 px: el panel tapaba el final de la barra de progreso | Ahí la tarjeta se centra en el hueco libre (entre el menú y el panel); en ventanas anchas sigue en el centro (ADR #105) |
| Studio a 1024 px: ecualizador, telemetría y biblioteca cortados | Hasta 1280 px, en Studio el menú lateral queda en iconos (antes solo por debajo de 1020) |
| Studio: el panel de pistas plegado era una caja vacía a toda altura; elegir otra vista no lo desplegaba | Plegado ocupa solo su cabecera; elegir otra vista lo despliega |
| Auditoría n.º 7: panel de pistas de Studio estrecho (320 px) | 400 px de fábrica (`oldDefault` 320) |

Resultado: **0 hallazgos** a 1366×768 y 1920×1040. A 1024×700 queda una barra de desplazamiento en las bandas del ecualizador cuando el paramétrico está abierto (no tapa nada).

## Avisos (toasts)

Antes: pastilla blanca en mitad de la pantalla (en Simple caía encima de la cola), texto cortado con «…». Ahora: cristal oscuro como los paneles, con un punto de color (acento; rojo los errores; verde lo hecho); en Studio encima de la barra de reproducción, en Simple arriba en el centro; hasta 2 líneas; los largos y los errores duran más (hasta 6 s). Los «canción(es) agregada(s)» pasan a singular o plural. `ui/toastkit.js` con 3 pruebas.

## Colecciones

- **Orden** en Artistas (Nombre, Canciones, Más escuchados, Añadidos hace poco), Álbumes (+ Artista, Año), Géneros y Por año, con el sentido invertible; se recuerda por vista. «Sin artista / Sin género / Sin año» siempre al final. `ui/collections.js` con 6 pruebas.
- **Géneros, Por año y Actividad** con el diseño de Artistas: pastillas con carátula que abren su página (volver, imagen, nombre, cuántas y sus canciones). Antes eran acordeones con «▶».
- **Géneros reales**: la vista leía la etiqueta del archivo, y lo bajado de YouTube dice «Music» (con la biblioteca real salían 2 grupos: «Music» 123 y «Sin género» 2). Ahora usa el género principal que Enn ya sabe de cada canción (el de la radio): **9 géneros** (Pop latino 58, Hip-hop 38, Electrónica 6, Pop 4…, Sin género 11). Comando `library_genres` y `insights::main_genre` (2 pruebas).
- La cabecera dice cuántos hay («9 géneros»).

## Video más rápido

**Medido** (56 videos de la prueba de una hora): **19 s de mediana** desde que empieza la canción hasta el video, y casi igual para 1,6 MB que para 28 MB: el tiempo se va en pasos fijos, no en bajar. Por pasos (yt-dlp a mano): arrancar 1,2 s · datos de la subida 3,5 s · búsqueda 2,6 s · bajar 3,3 s (pero varía con la red: el mismo video 4,1 s o 13,9 s) · comprobar imagen fija ~1,5 s. Bajar por trozos en paralelo (`-N 4/8`) no cambia nada.

| Cambio | Efecto |
|---|---|
| **Video de la siguiente por adelantado** (a los 15 s de la actual, como YouTube Music; respeta el tope y la conexión medida; sin barra de descarga) | La siguiente de la cola o de la radio empieza **con su video ya puesto**. Visto en Enn real: «Sweat And Gloria» bajado mientras sonaba «Fight!» |
| Búsqueda del oficial a la vez que se mira la propia subida | −2,6 s cuando la propia subida no vale |
| Bajar la propia subida con su JSON ya leído (`--load-info-json`) | 1,3 s en vez de ~3,3 s (prueba con red) |
| Las 5 comprobaciones de imagen fija a la vez | 0,7 s en vez de ~1,5 s |

Cada video deja en el registro cuánto tardó cada paso.

## Issues

| # | Qué | Estado |
|---|---|---|
| 7 | Fade cambiado a mitad de canción: no encadenaba y la siguiente volvía a empezar | **Arreglado**. La entrada mantiene el Fade de la carga; la salida y la ventana de cruce siguen al ajuste (salvo ya dentro del tramo final); una canción preparada toma el mando al acabar aunque no haya cruce. 3 pruebas nuevas (fallaban antes). Falta oírlo en Enn real |
| 6 | Auditoría pendiente | **Hecha**: n.º 2 ya resuelto por `modeswitch.js` (Sprint 4: instantáneo con la ventana oculta y tope de tiempo); n.º 4, 5, 6 y 7 corregidos (Sprint 7, T3, y esta ronda) |
| 1 | Memoria | **Mejorado**: escondida en la bandeja, WebView2 pasa a «memoria baja». Medido: visible 514 MB en RAM → **140 MB** a los 60 s en la bandeja (privada 324 → 243 MB); al volver, 161 MB. Sigue lejos de 200 MB visible |
| 4 | Vista previa en frío (4–6 s) | **Medido**: ninguna opción de yt-dlp ayuda (como hoy 4,1 s de mediana; `--no-check-formats` 3,8 s; los clientes alternativos fallan). Lo único que la acorta es resolver de antemano más resultados (más red y CPU al buscar): **decide el propietario** |
| 5 | Revisión de concurrencia | **Parcial**: búsqueda de cerrojos mantenidos durante red o procesos (solo guardados pequeños, a propósito); arreglada una carrera en la vista previa (el resultado se guardaba después de quitarla de «en curso» → yt-dlp repetido); actualizador de yt-dlp revisado (seguro). Quedan por leer a fondo `downloader.rs` (cancelar/terminar) y el hilo de audio |
| 3 | Revisión visual de las animaciones de descarga | **Del propietario** (es a ojo) |
| 2 | Sin conexión | **Probada** (ver abajo): 7 casos; 4 fallos encontrados y arreglados |

Las issues no se tocaron en GitHub (ni comentarios ni cierres): eso, con el visto bueno del propietario.

## Prueba sin conexión (issue #2)

**Cómo**: en vez de quitar la red al equipo, el cortafuegos de Windows bloqueó la salida solo a la compilación de pruebas (`enn.exe`, su `yt-dlp.exe` y `ffmpeg.exe`, y el `yt-dlp.exe` actualizado de `%APPDATA%`). Para el motor es igual que no tener red (`ConnectionFailed`), pero el navegador de la ventana sigue creyendo que hay conexión: es el caso «Wi-Fi conectado sin internet». Al acabar, las reglas se borraron.

| Caso | Lo previsto | Qué pasó | Arreglo |
|---|---|---|---|
| Buscar en Descargas | Aviso «Sin conexión a internet»; al volver la red, se repite sola | El aviso, al instante. **No** se repetía al volver la red (solo escuchaba el aviso `online` del navegador, que aquí no llega) | Con el aviso a la vista, se reintenta en silencio cada 20 s; comprobado: los resultados aparecieron solos al quitar el bloqueo |
| Vista previa | «Sin vista previa sin conexión»; nada cargando | «Sin vista previa: no hay conexión a internet o el servidor no respondió a tiempo (yt-dlp, código 1)» | Texto corto según la causa (sin conexión, YouTube no deja abrirla, directo, no disponible); el detalle va al registro |
| Descargar | Error claro con reintentar; nada a medias | Botón rojo «Reintentar»; el motivo **solo al pasar el ratón** y sin rastro en el registro | Aviso «No se pudo descargar «…»: sin conexión a internet» (una vez por descarga, no si se canceló) y línea en el registro |
| Cortar a mitad de una descarga | Nada a medias en la carpeta | **Dejó la miniatura** («Around the World - Daft Punk.jpg») en Música: los restos solo se borraban al cancelar | Se borran siempre que falla, salvo si se va a reintentar sola (429). Comprobado: la miniatura estaba a mitad y desapareció al fallar |
| Abrir un álbum | Aviso de sin conexión | Un aviso genérico y vuelta a los resultados | El mismo aviso «Sin conexión a internet» del buscador, y se reabre solo al volver la red |
| Etiquetas («Buscar ahora») | Termina, usa lo local, reintenta en 1 h | Así; el registro lo dice, la pantalla no | La línea de Ajustes añade «· sin conexión, se reintenta en una hora» |
| Radio y recomendaciones | Siguen con lo guardado | Bien: la radio siguió («Sigue el hilo: Hip-hop») | — |
| Abrir Enn sin conexión | Arranca normal; yt-dlp falla en silencio | Bien: arranque normal, sin avisos | — |
| **Video de fondo** (no estaba en la lista) | Sin video, portada viva; al volver la red, lo busca | **Fallo serio**: sin red, yt-dlp sale con código 0 y una lista vacía (el error solo va por stderr), así que Enn apuntaba «esta canción no tiene video» **durante 7 días** (le pasó a «K», «Take A Step Back» y «Akatsuki») | Una búsqueda que no llegó a hacerse ya no es «no tiene»: se reintenta en 1 min, 2, 4… (2 pruebas nuevas con la salida real de yt-dlp). Las 3 marcas falsas se quitaron de `Video/index.json` (copia en el scratchpad) |

**Al volver la red** sin reiniciar Enn: búsqueda (sola) y álbum bien. Una vista previa falló con «403 Forbidden» de YouTube dos veces seguidas (ya se reintentaba con otra URL); la siguiente sonó bien: es esa canción, no la red (queda en el tablero).

**No cubierto**: con el cable quitado de verdad, el navegador sí sabe que no hay red (`navigator.onLine`) y los avisos salen sin preguntar al motor; ese camino ya existía y no cambió.

De paso: la tarjeta «Te puede encajar» salía encima del panel de Descargas y tapaba los resultados. Ahora no sale con Descargas abierto y se esconde si se abre.

## Otros fallos encontrados

- `dev-mock.js` tenía un error de sintaxis (de la T1 del Sprint 7) que rompía la vista de pruebas del navegador sin que nada avisara: ahora `npm run lint` también hace `node --check ui/dev-mock.js`.

## Puertas

`cargo fmt --check`, `cargo clippy -D warnings`, **179** pruebas de Rust (+3 con red ignoradas que pasan), `npm run lint`, **170** de interfaz, `node --check`.
