---
resumen: Pruebas del Sprint 7 (beta). T1 registro y diagnóstico, T2 seguridad, T3 auditoría (en la ronda de pulido), T4 primer uso y paso desde la 0.1.
estado: en curso
actualizado: 2026-11-26
tags: [enn, beta, pruebas, sprint]
---

# Pruebas — Sprint 7

Plan en [[Sprint 7 - Tareas]]. La T3 se probó en [[Pruebas - Ronda de pulido 2026-11-26]].

## T1 y T2 (2026-11-25)

- «Copiar diagnóstico» en Enn real: sin rutas, títulos ni nombre del dispositivo.
- CSP propia: recorrida la app entera sin un bloqueo en el registro.

## T4 — Primer uso y paso desde la 0.1 (2026-11-26)

**Qué hace**

- `migrate.rs` mira `version.json` en la carpeta de datos antes de leer nada:
  - **Sin marca ni datos**: primer arranque.
  - **Sin marca y con datos** (0.1 o compilaciones de desarrollo): copia `library.json`, `settings.json`, `insights.json`, `prefs.json`, `download_dir.json` y `exclusive.json` a **`Respaldo 0.1/`**. Nunca pisa una copia anterior: usaría «Respaldo 0.1 (2)». Después escribe la marca. Si la copia falla, no marca y lo vuelve a intentar en el siguiente arranque.
  - **Marca al día**: nada.
- **Bienvenida** (solo en el primer arranque y con la biblioteca vacía), en dos pasos:
  1. «Elegir mi carpeta de música» (se indexa en segundo plano, sin esperar), «Empezar por Descargas» o «Más tarde».
  2. «Lo que usa internet», con lo que envía cada cosa: **Datos de las canciones**, **Videos de fondo** y **Actualizar el descargador**, encendidos de fábrica.

  Esc equivale a «Empezar». Todo se puede cambiar después en Ajustes.
- **Novedades de Enn 0.2**: sale una vez al venir de la 0.1, con 6 novedades y la nota de dónde está la copia.
- **Ajuste nuevo**: «Actualizar el descargador solo» (Ajustes → Descargas). Apagado, yt-dlp solo se actualiza con «Buscar ahora», ni siquiera cuando una descarga falla por un yt-dlp desfasado.
- **Avance del análisis** bajo la cuenta de canciones: «Midiendo el volumen · 12 de 40» o «Buscando géneros · …», con una barra fina. No bloquea nada y desaparece al acabar.

**Comprobado**

| Caso | Resultado |
|---|---|
| Enn real con los datos del propietario (sin marca) | «Novedades de Enn 0.2» y `Respaldo 0.1/` con sus 5 archivos; los originales intactos |
| Volver a abrir | Ni novedades ni segunda copia |
| Modo portable con la carpeta de datos vacía | Bienvenida; «Más tarde» → «Lo que usa internet» → «Empezar»; `settings.json` con `tools_auto: true`. Datos de la prueba borrados |
| Vista de pruebas (`?primera`) | «Empezar por Descargas» con «Videos de fondo» y «Actualizar el descargador» apagados: Fondo pasa a Traza, la casilla de Ajustes se apaga y se abre Descargas |
| Vista de pruebas (`?de01`) | Novedades con la nota de la copia |
| Avance del análisis (evento simulado) | En su propia línea bajo «6 canciones» |

**Pruebas automáticas**: 4 de Rust (`migrate`: carpeta vacía, copia antes de marcar, no pisar una copia anterior, marca dañada) y 5 de interfaz (`welcome.test.js`). Totales: 183 de Rust y 175 de interfaz.

**Sin probar**: elegir una carpeta desde la bienvenida en la app real (necesita el selector de Windows; usa la misma función que «Añadir carpeta»).

## T5 — Empaquetado y actualizaciones (2026-11-26)

**Qué hay**

- **Versión** `0.2.0-beta.1` en `package.json`, `Cargo.toml` y `tauri.conf.json`.
- **Instalador** NSIS por usuario, sin administrador, en español e inglés; WebView2 con el instalador en línea, en silencio. Pesa **51 MB** (yt-dlp y ffmpeg dentro). ffmpeg sin reducir.
- **Claves de las actualizaciones**, generadas el 2026-11-26 con `tauri signer generate`, sin contraseña:
  - privada: `C:\Users\hectr\.tauri\enn-updater.key`, fuera del repositorio y de OneDrive;
  - pública: en `tauri.conf.json` → `plugins.updater.pubkey`.

  **Si se pierde la privada, no se puede actualizar a nadie**: hay que guardar una copia cifrada fuera del equipo.
- **Actualizador** (`updates.rs`, `tauri-plugin-updater`):
  - busca a los 30 s de abrir y cada 6 h (no en las compilaciones de desarrollo), en `canal-beta/latest.json`;
  - baja en silencio y comprueba la firma; si no coincide, la descarta;
  - aviso «Enn X está lista», punto en el botón de Ajustes y, en Ajustes → Acerca de, «Reiniciar para actualizar» y «Buscar ahora»;
  - nunca instala ni reinicia sola.
- **Publicación** (`.github/workflows/release.yml`), con la etiqueta `v*`:
  1. Puertas.
  2. `tauri build`.
  3. SignPath si está configurado, y vuelve a firmar la actualización sobre el ejecutable firmado.
  4. `latest.json` (`scripts/latest-json.mjs`, notas del CHANGELOG).
  5. Publicación *pre-release*, **en borrador si no hay SignPath**.
  6. `latest.json` también en `canal-beta`.

**Comprobado**

| Caso | Resultado |
|---|---|
| `tauri build` en este equipo | `Enn_0.2.0-beta.1_x64-setup.exe` (51 MB) |
| Firma de la actualización | `.sig` creado con la clave y contraseña vacía por variables de entorno (como en la CI). Ojo: en PowerShell, `$env:X = ""` borra la variable y la herramienta se queda pidiendo contraseña |
| Ejecutable de la compilación, sin publicación aún | A los 30 s: `WARN buscar actualización: Could not fetch a valid release JSON`; en pantalla solo «No se pudo comprobar» en Ajustes |
| Vista de pruebas (`?nueva`) | Punto en Ajustes, «Enn 0.2.0-beta.2 lista para instalar», botón «Reiniciar para actualizar» |

Pruebas automáticas: 3 de `latest.json` (forma, rechazos, notas del CHANGELOG). Totales: 183 de Rust y 178 de interfaz.

**Sin probar (T7, con permiso)**: ejecutar el instalador (se instalaría encima de la Enn del propietario), una actualización de verdad de una beta a otra y el flujo de publicación en un repositorio de prueba.

## T6 — Licencias y documentación (2026-12-02)

**Qué hay**

- `ui/licenses/` (va dentro del instalador, porque es parte de la interfaz):
  - `TOOLS.txt`: yt-dlp (The Unlicense), FFmpeg (compilación «essentials» de gyan.dev con `--enable-gpl --enable-version3`, GPLv3; se ejecuta como programa aparte; dónde está el código fuente), IBM Plex Sans (OFL 1.1), servicios consultados con atribución (Deezer, iTunes, YouTube Music, Last.fm «Powered by Audioscrobbler») y uso responsable.
  - `crates.json` y `THIRD-PARTY.txt`: **338** bibliotecas de Rust que van dentro del ejecutable (sin las de desarrollo ni de compilación), con sus textos de licencia sacados de la copia local de cargo; los idénticos se juntan (196 textos, 620 KB). 26 crates no traen texto: vale la licencia SPDX declarada. Licencias: MIT/Apache sobre todo, BSD, ISC, Zlib, Unicode, CDLA-Permissive y **MPL-2.0** (Symphonia, selectors). Ninguna choca con la MIT de Enn.
  - `GPL-3.0.txt` (copiado de la instalación de Git, el texto oficial), `OFL-1.1.txt` (el `LICENSE.txt` del repositorio de IBM Plex, con su copyright) y `ENN-MIT.txt`.
- **Ajustes → Acerca de → «Ver licencias»**: diálogo con pestañas (Herramientas y fuente, Bibliotecas, Textos completos, GPL-3.0, OFL 1.1, Enn). Los textos se leen al abrir cada pestaña.
- **Descargas**: «Descarga solo lo que tienes derecho a descargar: lo tuyo, lo que su autor permite bajar o lo que la ley te autoriza para uso personal».
- `README.md` (en inglés, para GitHub): características de la 0.2, instalar (SmartScreen mientras no haya firma, paso desde la 0.1), privacidad y red (qué se envía y adónde), uso responsable, informar de un fallo («Copiar diagnóstico»), problemas conocidos, licencias. Los botones, con su nombre en español.
- `CHANGELOG.md` (en español, porque son las notas que ve el usuario al actualizar; `release.yml` las saca de ahí).
- Plantilla de fallos: pide el diagnóstico y avisa de que el registro puede llevar nombres de archivo.

**Comprobado**

| Caso | Resultado |
|---|---|
| Enn real: Ajustes → Acerca de → «Ver licencias» | Se abre; «Herramientas y fuente» y «OFL 1.1» con su texto (la CSP deja leer `licenses/`) |
| Vista de pruebas: todas las pestañas | 338 filas en «Bibliotecas», 620 KB en «Textos completos», GPL-3.0 |
| Aviso en Descargas | Bajo el buscador, en letra discreta |
| Notas de la versión desde el CHANGELOG | `changelogSection` saca la sección de la 0.2.0-beta.1 |

Pruebas nuevas: 3 de interfaz (`licenses.test.js`: solo lo que va dentro, textos agrupados, cada pestaña con su archivo y textos reconocibles). Totales: 183 de Rust y 181 de interfaz.

**Nota**: `OFL-1.1.txt` se bajó de `raw.githubusercontent.com/IBM/plex` (4,4 KB); no había copia en el equipo.

## T7 — Instalación encima de la 0.1 (2026-12-02, con permiso del propietario)

**Antes**: Enn 0.1.0 instalada por usuario en `C:\Users\hectr\AppData\Local\Enn` (solo `enn.exe` y `uninstall.exe`), 139 pistas, 2 playlists, volumen 0,24 y ecualizador propio, acceso en el menú Inicio. Copia manual de los datos en `%APPDATA%\com.enn.player\Respaldo antes de la beta (2026-12-02)\` (la marca `version.json` ya la habían escrito las compilaciones de prueba, así que esta vez la migración no copiaba).

**Instalador** `Enn_0.2.0-beta.1_x64-setup.exe` (51 MB, compilado con el código de hoy y la firma de la actualización hecha al compilar):

| Paso | Qué pasó |
|---|---|
| Bienvenida | En español, sin pedir administrador (instalación por usuario). Sin SmartScreen porque el archivo se compiló aquí (no tiene la marca de «descargado de internet») |
| «Ya está instalado» | Detecta la 0.1 y propone «Desinstalar antes de instalar» (de fábrica) |
| Desinstalador de la 0.1 | Sale el viejo, **en inglés** (es el de la 0.1; no se puede cambiar). «Delete the application data» desmarcado: los datos se quedan |
| Carpeta | La misma, `AppData\Local\Enn`; 135,5 MB |
| Fin | «Ejecutar Enn» y «Crear acceso directo en el escritorio» marcados de fábrica; el segundo se desmarcó (el propietario no tenía) |

**Después**:
- Enn 0.2.0-beta.1 en el registro, con `yt-dlp.exe` y `ffmpeg.exe` al lado.
- Las **139 pistas**, las **2 playlists** («Prueba» y «Una baybty»), el volumen y el ecualizador, iguales.
- Acceso en el menú Inicio.
- Interactiva en 0,69 s.
- Suena («Trap Life»), el video de la caché entra en 51 ms y las etiquetas se ponen al día (128 de 139).
- El actualizador falla en silencio porque aún no hay publicación.
- No salieron las novedades: la marca ya estaba (el caso de la 0.1 de verdad se probó el 2026-11-26).

**Fallo encontrado y arreglado**:
- **Qué pasaba**: un doble clic en una fila mandaba la orden de reproducir **dos veces** (las filas suenan con un clic; el segundo clic del doble volvía a empezarla). En el registro aparecía `ENGINE play cmd` repetido en 1 ms desde hace semanas.
- **Arreglo**: se ignora el segundo clic de un doble clic en la biblioteca, el historial y las playlists.
- **Comprobado** en la vista de pruebas, contando las órdenes: 1. La Enn instalada aún no lo lleva; entrará con la próxima compilación.

**Visto de paso**: las playlists viven en `Enn Playlists\Enn Playlists\` (carpeta repetida). Ya era así antes de instalar y funcionan; queda en el tablero para revisarlo.

**Falta de la T7**: prueba de 8 h (con permiso), revisión de código y de seguridad completa, actualización de una beta a otra con el actualizador (necesita una publicación), matriz de pruebas, flujo de publicación en un repositorio de prueba.

## T7 — Revisión de código (2026-12-02)

Revisión a fondo de todo lo que no está en commit (Sprints 5–7: motor, comandos nuevos, videos, registro, migración, actualizador, publicación e interfaz). 7 hallazgos, **todos arreglados**:

| # | Dónde | Qué pasaba | Arreglo |
|---|---|---|---|
| 1 | `downloader.rs` | La limpieza de restos al fallar (de la prueba sin conexión) borraba también el **audio ya convertido** si yt-dlp fallaba después (p. ej. al incrustar la carátula) | Al fallar se borran los restos y se queda el audio terminado (`is_finished_audio`); al cancelar, todo. 1 prueba |
| 2 | `release.yml` | Las notas iban a `gh` por `<(...)`: el `gh.exe` de Windows no puede abrir esa ruta y la publicación **habría fallado siempre** | Las notas a un archivo (`release-notes.md`) |
| 3 | `updates.rs` | Si instalar fallaba, la música ya se había **parado** y la actualización se **perdía** | Solo pausa, y la actualización sigue lista si falla |
| 4 | `updates.rs` | El instalador bajado (~51 MB) se quedaba **en memoria** hasta reiniciar (semanas en la bandeja) | Espera en un archivo temporal (`enn-update-<versión>.bin`) y se lee al instalar. 1 prueba |
| 5 | `migrate.rs` | Si la copia de los datos fallaba, «Novedades» salía **en cada arranque** | Sin copia no hay novedades (se reintenta igual) |
| 6 | `video.rs` | Una petición sin rango leía el video **entero** a memoria | Como mucho 1 MB (206); el resto por rangos. 1 prueba |
| 7 | `updates.rs` + `app.js` | «Buscar ahora» durante la búsqueda automática salía como **error** | Se muestra «Buscando…» |

Puertas tras los arreglos: `cargo fmt`, `clippy -D warnings`, **186** pruebas de Rust (+3), lint y **181** de interfaz.

## T7 — Prueba de 3 horas (2026-12-02, 12:45–15:46, pedida por el propietario)

**Cómo**: la Enn **instalada** del propietario (0.2.0-beta.1, sin los arreglos de la revisión de código, que llegaron después de instalar), sonando sola en modo radio con Fondo en Video a 720p, en Simple y en reposo. Muestra cada 30 s de la memoria privada y el conjunto de trabajo de Enn y todos sus procesos (WebView2), su CPU y su GPU por motor, ya con el motor de video de la Radeon («Video Codec»), que en el Sprint 6 no se medía. 363 muestras, 180,9 minutos. Nada pesado en el equipo mientras tanto.

Un primer intento no valió: al prepararlo se apagó la radio sin querer y Enn se paró al acabar la canción (lo correcto con la cola vacía). Se encendió y se volvió a empezar.

**Qué sonó**: **68 canciones** seguidas, todas distintas, sin un fallo del motor. 37 con video (28 sincronizados y 9 de ambiente, todos ya guardados y precargados, listos en milisegundos) y 3 sin video (portada viva). Un video (`prnyTkNzwiM`) no estaba en disco y se reintentó con espera (60 s, 120 s), como debe.

| Medida | Resultado | Lectura |
|---|---|---|
| Memoria del proceso de Rust | 13,3 → 15,1 MB (+1,8; +0,7 MB/h) | ✅ no crece |
| Memoria privada total (con WebView2) | mediana 497 MB el primer cuarto de hora, 599 MB el último; entre 457 y 669 MB | ⚠️ ver abajo |
| CPU | **70 % de un núcleo de media** (5,8 % de la máquina de 12 hilos); p95 76 %, máx 93 % | igual que en el Sprint 6 (6,6 % con descargas) |
| GPU 3D | mediana 18 %, p95 25 %, máx 53 % | igual que en el Sprint 6 (17–30 %) |
| GPU motor de video | mediana 2,9 %, máx 9 % | decodifica la GPU, barato |
| Cortes de audio («Copiar diagnóstico») | **17** de 1 289 887 llamadas; p99 255 µs; la más larga **443 ms** | ⚠️ ver abajo |

**Memoria total, por cuartos de hora**: plana la primera hora (467–508 MB de mediana), sube entre el minuto 60 y el 120 (493 → 581 MB) y se queda plana la tercera hora (574–599 MB); los mínimos también suben (457 → 528 MB). No sigue creciendo, pero tampoco vuelve. Al acabar, por proceso: el de la GPU de WebView2 tiene 310 MB privados, el de la interfaz 146 MB, el navegador 41 MB y Enn 16 MB. Lo más probable es la caché de texturas y fotogramas del proceso de la GPU (85 videos distintos pasan por él), pero eso no se midió proceso a proceso a lo largo de la prueba. Aun así el total es **más bajo** que en la prueba de una hora del Sprint 6 (723–975 MB).

**Cortes de audio**: el contador cuenta desde que se abrió Enn (12:17, tras instalar), así que incluye el arranque, el primer intento parado y los minutos antes de la prueba; no se sabe cuántos caen dentro de las 3 horas ni cuándo fue el de 443 ms (una llamada de audio que tarda eso es un corte que se oye). 17 en unas 3,6 horas son unos 5 por hora. El p99 de 255 µs dice que el audio va holgado casi siempre. Para saberlo hace falta que cada corte quede en el registro con su hora (tarjeta en el Kanban).

**Actualizaciones**: Ajustes dice «No se pudo comprobar» (aviso «Could not fetch a valid release JSON»): es lo esperado mientras no exista la publicación `canal-beta`.

### Cortes de audio al registro (2026-12-02, tras la prueba)

Para saber cuándo y por qué pasan, cada corte queda ahora en `enn.log` como aviso (y por tanto en «Avisos recientes» de «Copiar diagnóstico»):

- `corte de audio: la llamada tardó 443.0 ms con un búfer de 10.0 ms, 440.0 ms esperando al motor (hace 1.2 s)` — la propia llamada tardó más que su búfer; dice si se le fue el tiempo **esperando al cerrojo del motor** (otro hilo lo tenía) o **pintando** (mezcla, ecualizador, decodificado).
- `corte de audio: 35.0 ms sin llamada (una cada 10.0 ms) (hace 0.4 s)` — Windows tardó en llamar (más de dos búferes de hueco). El hueco que deja una llamada lenta no se repite.

Cómo, sin tocar el tiempo real: el hilo de audio solo escribe atómicos en un anillo de 64 huecos (como un seqlock); el hilo `enn-audio-cortes` lo lee cada 2 s y escribe como mucho 8 líneas (si hay más, «y N más seguidos»). La hora exacta es la de la línea menos lo que dice «hace». El contador de «Cortes de audio» del diagnóstico no cambia de criterio.

Probado: 2 pruebas nuevas en `perf.rs` (los dos tipos con su causa, sin repetir el hueco de una lenta; el anillo cuenta lo que pisó). Puertas: `cargo fmt`, `clippy -D warnings`, **188** pruebas de Rust. **No probado en la Enn real**: la instalada no lo lleva (hay que compilar e instalar de nuevo) y no se paró la del propietario para probarlo.

## T7 — Reinstalación con los arreglos (2026-12-02, 17:52, con permiso del propietario)

**Instalador** `Enn_0.2.0-beta.1_x64-setup.exe` (51 MB, firmado al compilar) con todo lo de hoy: los 7 arreglos de la revisión de código, el doble clic que ya no reproduce dos veces y los cortes de audio al registro.

| Paso | Qué pasó |
|---|---|
| «Ya está instalado» | Misma versión: propone «Añadir o reinstalar componentes» (de fábrica) |
| Carpeta | La misma, `AppData\Local\Enn`, 135,5 MB |
| Enn abierta | «¡Enn está abierto! Pulse aceptar para cerrarlo»: se aceptó y la cerró sola |
| Fin | «Ejecutar Enn» marcado; el acceso del escritorio se desmarcó otra vez |

**Después**: `enn.exe` nuevo (17:50), «Enn 0.2.0-beta.1 arrancando», interactiva en 0,66 s. Tras reiniciar la cola está vacía y el play no hace nada («Añade música para empezar»); se puso una canción desde la biblioteca y suena, con el video de ambiente listo en 38 ms. El actualizador sigue con su aviso esperado (no hay publicación).

**Cortes de audio**: el hilo que los escribe arranca con Enn; en los primeros 10 minutos (4 canciones seguidas, pasando solas de una a otra) no salió ninguna línea «corte de audio» ni ningún error. Queda mirar el registro cuando haya alguno (tarjeta en el Kanban).

### Lo que apuntó el registro de cortes (2026-12-02 18:13 → 2026-12-03 00:24, leído el 2026-12-04)

La Enn reinstalada sonó unas 6 horas sola. El registro de cortes **funciona**: 241 líneas.

| Tipo | Cuántos | Lectura |
|---|---|---|
| Hueco de ~20 ms sin llamada (búfer de 10 ms) | 194 entre 20,0 y 21 ms, 19 entre 21 y 25 | Justo en el umbral (más de 2 búferes). Con 46 ms de retardo de salida no deberían oírse: el criterio cuenta como corte el temblor normal de Windows. Hay que subir el umbral |
| Hueco grande sin llamada | 3 entre 25 y 46 ms, 8 de 46 ms o más (el mayor, 105 ms) | Posibles cortes de verdad; sin causa clara todavía |
| Llamada lenta | 16 | **10 en una sola canción** (`Espresso Martini - Rauw Alejandro.m4a`, 18:24–18:27): de 41 a 112 ms «pintando», no esperando al motor. 3 a las 18:59, justo cuando Windows perdió el dispositivo de salida (4 errores «device is no longer available»): no es culpa de Enn. 1 esperando al motor (32 ms) |

«Pintando» incluye el tiempo que Windows quita el hilo, así que lo de «Espresso Martini» puede ser trabajo de más (decodificar esa canción) o el hilo apartado; que pase en una sola canción apunta a la canción. Siguiente paso: ponerla en la compilación de pruebas y medir.

### Arreglo de los cortes (2026-12-04)

**Qué se midió**: `Espresso Martini` decodificada sola, en trozos de 10 ms como la llamada de audio: 19 127 llamadas, la peor de **0,6 ms**. El decodificador no era. Lo que sí hacía la llamada de audio, y puede tardar decenas de ms si el disco o Windows se entretienen:

- leer el archivo del disco (decodificaba dentro de la llamada);
- al cambiar de canción, escribir en `enn.log` (abrir, mirar el tamaño, escribir, cerrar) y leer el tamaño del archivo.

**Qué se cambió** (como los reproductores de escritorio):

| Cambio | Dónde |
|---|---|
| Un hilo por pista (`enn-decodifica`, prioridad por encima de lo normal) lee y decodifica ~1,5 s por delante en un anillo sin cerrojos; la llamada de audio solo copia de memoria. Al abrir se llenan 0,35 s antes de entregar la pista. Si el hilo se atrasa, silencio sin dar la pista por acabada | `ahead.rs` (nuevo), `player.rs` |
| La línea `ENGINE … cmd` la escribe quien manda la orden; el tamaño del archivo se lee al abrirlo | `player.rs`, `decode.rs` |
| El hilo de audio entra en la prioridad multimedia de Windows (MMCSS, «Pro Audio»), compartida y exclusiva; «Copiar diagnóstico» dice si lo consiguió | `jobs.rs`, `perf.rs`, `diag.rs` |
| Un retraso solo cuenta como corte si vacía la cola del dispositivo (el mayor de 2 búferes y la latencia de salida, 44 ms aquí): los 213 huecos de 20–25 ms dejan de contar | `perf.rs` |
| Buscar cae en la muestra exacta: Symphonia salta al principio del paquete y no se descartaba lo de antes (hasta un paquete de más); y se reinicia el decodificador tras buscar, como pide Symphonia | `decode.rs` |

**Pruebas**: 5 nuevas (con hilo da exactamente lo mismo que sin hilo; llena antes de entregar; buscar salta el audio viejo y cae en la muestra exacta; soltar la pista para el hilo; con 44 ms en cola un retraso corto no es corte). Las del hilo, 20 veces seguidas sin un fallo. Puertas: `cargo fmt`, `clippy -D warnings`, **193** pruebas de Rust.

**Instalada en la Enn del propietario** (2026-12-04, 16:03, con su permiso). Enn estaba cerrada; el propietario no estaba delante, así que en vez del asistente se usó el modo de actualización en silencio, `/S /UPDATE` (el mismo que usará el actualizador): no desinstala, conserva el acceso del menú Inicio y no crea el del escritorio. `enn.exe` nuevo (15:57).

**Prueba de reproducción** (`--bench-play`: dos canciones a volumen 0, pausa, reanudar, buscar al final y 8 s con todos los núcleos analizando la biblioteca). Antes se copiaron `insights.json`, `prefs.json`, `settings.json` y `library.json`; al acabar solo había cambiado `insights.json` (las escuchas de la prueba) y se devolvió.

| Paso | Resultado |
|---|---|
| Arranque hasta sonar | 285 ms |
| Pausa / reanudar | 53 / 197 ms |
| Llamadas de audio | 1 789, **0 cortes**, la peor **1,4 ms** (antes: 112 ms en `Espresso Martini` y 443 ms en la prueba de 3 h), p99 127 µs |
| Con todos los núcleos ocupados 8 s (61 análisis) | **0 cortes**, avanzó 8,8 s |
| Buscar a 1,5 s del final | la siguiente entró sola a los 1,6 s (el final de pista funciona con el hilo) |

La prueba marca `ok: false` solo por «siguiente sola»: espera la segunda canción que ella puso, pero la radio del propietario está encendida y eligió otra (`Charmander`). Es la prueba, no el motor: la prueba debería apagar la radio (tarjeta en el Kanban). Que el hilo entra en MMCSS no se vio directamente (el informe de la prueba no lo trae; sí «Copiar diagnóstico»).

### La prueba de reproducción, arreglada (2026-12-04)

`--bench-play` (`playSmoke` en `app.js`) ahora apaga la **radio** y la **repetición** mientras mide, sin guardarlo, y las devuelve al acabar: la radio manda sobre la cola (ADR #154) y con ella encendida la prueba esperaba una canción y sonaba otra. Tampoco cuenta como **escucha** (`benchQuiet`): corre sobre la biblioteca real y no debe tocar las estadísticas.

Pasada con una compilación de pruebas: **`ok: true`**. Arranque 214 ms, pausa 118 ms, reanudar 193 ms, la siguiente entra sola a los 1,8 s; 1 220 llamadas de audio, **0 cortes**, la peor 1,25 ms, también con todos los núcleos ocupados. `prefs.json`, `settings.json` y `library.json` intactos.

**Visto de paso**: `insights.json` cambió igualmente, por la migración del arranque («escuchas: 1 canciones pasan a su id de YouTube», la de `girls - aespa`). Esa línea sale en **25 arranques**: la migración no se queda hecha y se repite cada vez (tarjeta en el Kanban). Se devolvió el archivo a como estaba.

### La migración de escuchas que se repetía (2026-12-04)

**Causa**: la biblioteca tiene la misma canción dos veces, `Girls - aespa.flac` (con id de YouTube) y `Girls - aespa.mp3` (sin id). La clave de las escuchas sin id es la ruta **sin extensión**, así que las dos comparten `f:…/girls - aespa`. Al arrancar, la migración tomaba esa clave como la vieja de la FLAC y la pasaba a `yt:MBbqqWqLPlI`; pero era la clave viva de la MP3, que se quedaba sin datos, se volvía a analizar (BPM, energía, brillo) y la clave volvía. Así 25 arranques: lo de la MP3 se iba sumando a la FLAC y el análisis se repetía cada vez.

**Arreglo**: `insights::id_migrations` no mueve una clave que otra pista sin id sigue usando (`lib.rs`, `fill_yt_ids`). Prueba nueva (`no_le_quita_la_clave_a_otra_pista_que_aun_la_usa`): 194 pruebas de Rust, `clippy -D warnings`.

**Comprobado** con una compilación de pruebas sobre los datos reales (copiados antes): ya no sale «pasan a su id» y **ningún archivo cambió**, tampoco `insights.json` (así que la prueba de reproducción ya no toca las estadísticas). La prueba volvió a pasar, 0 cortes.

Lo que ya se mezcló en estos 25 arranques (datos de la MP3 sumados a la FLAC) no se puede separar; son la misma canción.

### Reinstalación con la prueba y la migración arregladas (2026-12-04, 18:06)

Instalador firmado nuevo (`Enn_0.2.0-beta.1_x64-setup.exe` + `.sig`, 18:06) instalado encima de la Enn del propietario, a petición suya, en silencio (`/S /UPDATE`; Enn estaba cerrada). El `enn.exe` instalado es el compilado salvo los 3 bytes con los que el instalador marca el tipo de paquete.

Prueba de reproducción sobre la Enn instalada y los datos reales (copiados antes):

| Paso | Resultado |
|---|---|
| Resultado | **`ok: true`** |
| Arranque / pausa / reanudar | 262 / 162 / 66 ms |
| La siguiente entra sola | 1,8 s |
| Llamadas de audio | 1 333, **0 cortes**, la peor 1,5 ms, p99 127 µs |
| Con todos los núcleos ocupados 9,6 s (57 análisis) | **0 cortes**, avanzó 9,4 s |
| Archivos de datos | `insights.json`, `prefs.json`, `settings.json` y `library.json` **sin cambios**; no salió «pasan a su id» |

### Issue #7 comprobada en la Enn real (2026-12-04)

El arreglo del motor es de la ronda de pulido ([[Pruebas - Ronda de pulido 2026-11-26]]): la entrada conserva el Fade de la carga, la salida y la ventana de cruce siguen al ajuste salvo ya dentro del tramo final, y una preparada toma el mando aunque no haya cruce. Tenía sus 3 pruebas de Rust, pero faltaba verlo en la app real (y ahora, además, con el decodificado por adelantado).

**La prueba de reproducción lo comprueba sola** (`playSmoke`, paso «cruce»): la segunda canción se carga con Fade 0, a mitad se sube a 2 s, se busca a 6 s del final y se espera a la tercera. Pasa si el motor la toma con cruce: **1 cruce, 0 finales y la nueva ya lleva ≥ 1 s sonando** al tomar el mando (sin cruce, el relevo sin hueco la haría entrar desde 0). El Fade del propietario se devuelve al acabar y no se guarda; durante la prueba tampoco se apunta el historial (`recordHistory` respeta `benchQuiet`).

| Compilación | Registro | Resultado |
|---|---|---|
| Con el arreglo | `ENGINE prime cmd: Top` → `UI: XFADE: empieza Top`, sin `ENGINE play cmd` de la misma | **`ok: true`**, la nueva entra a **1,97–2,01 s** (el Fade entero), 0 cortes |
| Sin el arreglo (mutante temporal: `set_fade` no toca la pista en curso) | lo mismo, pero sin cruce | **`ok: false`**: la nueva entra a **0,01 s** |

La prueba distingue el fallo. Datos del propietario copiados antes de cada pasada: ningún archivo cambió. 194 pruebas de Rust y 181 de interfaz, lint limpio.

**Queda para el propietario**: oír el cruce (la prueba suena a volumen 0) y, con su visto bueno, comentar y cerrar la issue.

Cerrada en GitHub el 2026-12-04 con el visto bueno del propietario (comentario con el arreglo y esta comprobación).

### T7 — Revisión de seguridad (2026-12-04)

Sobre todo lo que aún no está en GitHub (Sprints 4–7, con o sin commit). Se buscaba lo explotable de verdad; quedan fuera los ataques que ya necesitan ser el mismo usuario de Windows.

| Zona | Visto | Resultado |
|---|---|---|
| Interfaz (WebView2) | CSP: `script-src 'self'` sin `unsafe-inline` ni `eval`, `object-src 'none'`, `form-action 'none'`, imágenes solo de los dominios de YouTube; permisos (`capabilities/default.json`) sin `fs`, `shell` ni `opener` | Aunque entrara HTML de un título o de unas notas de versión, no puede ejecutar código. Los `innerHTML` nuevos (`videobar.js`, iconos) solo llevan plantillas fijas |
| Actualizador | `latest.json` por HTTPS de la publicación `canal-beta`; firma minisign con la clave pública de `tauri.conf.json`, comprobada al bajar; nombre del archivo en temporales limpiado (`staged_path`, con prueba) | Bien. El instalador espera en `%TEMP%` del usuario y no se vuelve a comprobar al instalar, pero solo podría cambiarlo el propio usuario, y se instala sin permisos de administrador (`currentUser`) |
| Protocolo del video (`ennvideo:`) | `video::serve`: nombre `[A-Za-z0-9_-]{1,64}.mp4/webm` | Sin salir de la carpeta `Video` |
| yt-dlp y ffmpeg | Argumentos uno a uno (sin consola de por medio); el id de YouTube validado (11 caracteres seguros) antes de usarlo en rutas y URL; la búsqueda va como `ytsearch8:<texto>` (no puede pasar por una opción); el archivo que dice yt-dlp se vuelve a validar con `valid_name` | Sin inyección de órdenes ni rutas |
| Listas `.m3u` | `write_m3u` solo escribe `.m3u`/`.m3u8` (prueba con `inicio.bat` y `lista.m3u.exe`) | Bien |
| Diagnóstico y registro | No llevan la clave de Last.fm ni otros secretos | Bien |
| Publicación (`release.yml`) | Solo con etiqueta `v*` o a mano; secretos por `secrets.*` | Sin entradas de terceros |

**Sin vulnerabilidades explotables.** Nada que arreglar antes de publicar por este lado.

### Revisión de todo el código (2026-12-05)

Pedida por el propietario: errores, incompatibilidades y cosas que no concuerdan con la app actual. Cómo se miró:

- **Comprobaciones automáticas**: `cargo fmt`, `clippy -D warnings` y una pasada de `clippy::pedantic` (casi todo estilo; lo que podía ser real —extensiones con mayúsculas, un bucle sin fin posible, punteros desalineados— resultó inofensivo: son archivos que crea la propia Enn, el bucle acaba siempre y los búferes de WASAPI vienen alineados).
- **Cruce interfaz ↔ motor**: cada `invoke` de la interfaz tiene su comando (86 registrados), cada evento escuchado se emite, y los IDs que busca el JS existen.
- **El registro real** (`enn.log`, del 25-11 al 05-12): qué falla de verdad con el uso del propietario.
- **Dependencias**: `npm audit`, `cargo update --dry-run`.

**Arreglado**

| Qué | Por qué | Cómo |
|---|---|---|
| `insights.json` a veces no se guardaba (15 avisos el 01-12: «no se encuentra el archivo») | Dos guardados a la vez (van por `jobs::spawn`) compartían el temporal `.tmp-<pid>`: el segundo fallaba, y en el peor caso quedaba un archivo a medias o una foto vieja encima de la nueva | `fsutil::write_atomic` escribe de uno en uno y con un temporal único por escritura; `InsightsState::save_now` toma la foto y guarda en orden. Prueba nueva (8 hilos a la vez): fallaba antes, pasa ahora |
| Foto de artista rota (10 avisos de la CSP con `www.gstatic.com/…/artist_avatar@1200.png`) | Es la silueta que YouTube Music da a los artistas sin foto; la CSP no deja cargar `gstatic.com` | `ytmusic::artist_photo` la trata como «sin foto» y la interfaz usa la carátula, como pretendía. Prueba nueva |
| Un video que nunca se baja se reintentaba cada día («`prnyTkNzwiM`: sin archivo») | Tiene restricción de edad; yt-dlp lo decía por stderr, que se tiraba | `video_store::download` guarda el error de yt-dlp; si la subida no se podrá bajar nunca (edad, privada, borrada, bloqueada en el país…) se prueba el siguiente candidato y, si no hay, la canción queda «no tiene». Prueba nueva |
| Listas `.M3U` en mayúsculas no salían en la lista | `plstores` comparaba la extensión sin pasar a minúsculas (guardar sí lo hacía) | Usa `library::is_playlist_path` |
| `el.dlList` buscaba `#dl-list`, que ya no existe | Resto de antes de los Sprints 1–3 | Quitado |
| 4 avisos de `npm audit` (1 crítico) | `cross-spawn` y `minimatch` de las herramientas (eslint), no de la app | `npm audit fix`: 0 |
| TLS con parches pendientes | `rustls` 0.23.46 → 0.23.48 y compañía | `cargo update` solo de esos tres |
| README desfasado | Faltaba el decodificado por adelantado y la salida exclusiva en el diagrama; decía que la onda se usa y que se sondea siempre cada 250 ms; no nombraba CAF ni ALAC | Puesto al día; también `Características actuales` y `Arquitectura` |

**Visto y dejado como está**

- **Cortes de audio**: 224 avisos en el registro, todos **antes** del arreglo del 04-12; desde entonces, ninguno.
- **Comandos sin uso** `waveform` y `lib_clear`: se quedan (la onda se quitó a propósito, B7); anotados en `Arquitectura`.
- **`play_file` y `prime_file` en el hilo de la ventana**: abren el archivo y llenan 0,35 s. Pasarlos a otro hilo permitiría que dos «siguiente» seguidos acabaran al revés; se quedan así.
- **«buscar actualización: Could not fetch a valid release JSON»** cada 6 h: normal hasta que exista la publicación `canal-beta`.
- **Tauri 2.12 → 2.13** (y wry 0.58, tao 0.38): hay versión nueva compatible, pero cambia el webview justo antes de la beta; mejor después, con una ronda de pruebas.
- **`cargo audit`** no se pudo instalar en esta sesión (permiso denegado); queda para el propietario o la CI.

**Comprobado**: 196 pruebas de Rust, 181 de interfaz, clippy, fmt y lint limpios. Prueba de reproducción sobre la Enn real con los datos copiados antes: `ok: true`, cruce a 2,05 s, 0 cortes, sin avisos nuevos en el registro y ningún archivo de datos cambiado.

### Reinstalación con la revisión de código (2026-12-05, 18:06)

Pedida por el propietario («Sí, instálalo»). Instalador firmado (`Enn_0.2.0-beta.1_x64-setup.exe` + `.sig`) e instalado encima con `/S /UPDATE`, con la Enn cerrada.

- El `enn.exe` instalado difiere del compilado solo en los 3 bytes de la marca de empaquetado, como siempre.
- Prueba de reproducción sobre la **instalada**, con copia previa de `insights.json`, `prefs.json`, `settings.json` y `library.json`: `ok: true`, 6 pasos, cruce a 1,97 s (1 cruce, 0 finales), 0 cortes.
- Los cuatro archivos de datos quedaron idénticos y el registro no tiene avisos ni errores nuevos.

### CI en rojo tras subir los Sprints 6 y 7 (2026-12-05)

La CI del push `b91e841` falló en los dos sistemas:

- **Linux**: `os_from_ver` (diag.rs) y `set_mmcss` (perf.rs) solo se usan en Windows; en Linux salen como «nunca usadas» y `clippy -D warnings` lo da por error. Ahora llevan `#[cfg_attr(not(windows), allow(dead_code))]`.
- **Windows**: `video_match::tests::imagen_fija_con_clips_de_verdad` usaba el ffmpeg vacío de relleno que pone la CI («ffmpeg no generó quieto.mp4»). Ahora comprueba antes que ffmpeg arranca (`-version`) y, si no, se omite, como cuando no hay ffmpeg. Comprobado que un `ffmpeg.exe` vacío no arranca (error 193).

Local: fmt, clippy y 196 pruebas bien. Linux no se puede compilar en este equipo: se sabrá en la CI si sale algo más ahora que pasa de la compilación.

### Videos borrosos (2026-12-06)

El propietario: «el video se ve borroso, de baja calidad». Causas, de más a menos peso:

1. **Calidad en «Alta (720p)»** (`video.quality` = 720 en su `prefs.json`) con la ventana en la pantalla de 1920×1080: el video se amplía 1,5 veces. YouTube da su 720p muy comprimido (AV1 a 0,85–0,9 Mb/s en los mirados); a 1080p, 1,1–2,5 Mb/s.
2. **Subidas que no tienen más**: de los 90 videos guardados, 69 son de 720p, 3 de 1080p, 5 de 480p y **13 de 360p o menos** (en 2 de 8 mirados con yt-dlp, 360p es lo máximo que hay). Esos se verán blandos con cualquier ajuste.
3. Las cifras de kb/s que da `ffmpeg -i` para estos mp4 no valen (decía 26 kb/s para uno que va a 878): se midió por tamaño y duración.

**Arreglo de paso** (`video_store::format_for`): el códec ya no manda sobre la calidad. Antes, «AV1 hasta `h`» iba primero, así que si una subida tenía AV1 solo en menos calidad que la pedida, se bajaba ese en vez del VP9/H.264 de más calidad. Ahora va por escalones (1080, 720, 480) y dentro de cada uno AV1 → VP9 → H.264; por escalones y no por altura exacta por las subidas con bandas (1280×676). En 8 subidas reales elige lo mismo que antes (YouTube suele tener AV1 en todas las calidades o en ninguna): es un caso raro, no la causa. Prueba `calidades` ampliada; 196 de Rust, clippy y fmt bien.

Pendiente del propietario: subir «Calidad del video» a «Máxima (1080p)»; los guardados en 720p se vuelven a bajar al sonar (≈ 12 MB por canción).

## T7 — Prueba de 8 horas (2026-12-06, 00:23–08:23, pedida por el propietario)

**Cómo**: igual que la de 3 horas. La Enn **instalada** del propietario (con la revisión de código, sin el cambio de `format_for`), sonando sola en modo radio, Fondo en Video a 720p, en Simple y en reposo. Una muestra cada 30 s: 960 muestras, 479,6 minutos. Antes se copiaron `library`, `settings`, `prefs` e `insights`.

**Qué sonó**: **170 canciones** seguidas (7,96 h de audio), 97 distintas: con esta biblioteca la radio repite 73 de ellas en 8 horas. 100 videos de fondo (67 sincronizados, 33 de ambiente), todos precargados. Enn sigue abierta al acabar (PID 19536), con los mismos 7 procesos todo el rato.

| Medida | Resultado | Lectura (frente a la de 3 h) |
|---|---|---|
| Memoria del proceso de Rust | mediana 16,8 MB la 1.ª hora → 19,4 MB la 8.ª (+0,36 MB/h); plana desde la 4.ª (18,9–19,4) | ✅ no crece |
| Memoria privada total (con WebView2) | medianas por hora 564, 568, 632, 653, 639, 604, 672, 674 MB; entre 502 y 861 MB | ✅ sube la 2.ª–3.ª hora y luego oscila, sin seguir creciendo (3 h: 497 → 599) |
| CPU | **49 % de un núcleo de media** (4,1 % de la máquina de 12 hilos); p95 56 % | ✅ menos que en la de 3 h (70 %) |
| GPU 3D | mediana 14 %, p95 16 %, máx 28 % | ✅ menos (3 h: 18 %, máx 53 %) |
| GPU motor de video | mediana 3,2 %, máx 10 % | igual |
| Archivos de datos | `library`, `settings` y `prefs` idénticos; `insights` creció (51,7 → 53,6 KB, son las escuchas); los cuatro, JSON válido | ✅ |
| Avisos y errores | un fallo del dispositivo de salida a las 00:24 («no longer available»), reconectado en 0,5 s; «No se pudo comprobar» la actualización (esperado, aún no hay publicación) | ✅ |
| «Cortes de audio» | **286**, de 29 a 41 por hora, **todos huecos de 20,0–20,6 ms** entre llamadas de 10 ms | ⚠️ falsa alarma, ver abajo |

**Los 286 «cortes»**: son llamadas que llegan entre 0 y 0,6 ms más tarde de dos periodos (una llamada perdida). El detector compara el hueco con la cola del dispositivo **medida en la llamada que llega tarde**, y esa cola ya bajó lo mismo que duró el retraso: con unos 30 ms en cola y un hueco de 20 ms, la llamada tardía ve 10 ms + 10 ms del búfer = 20 ms, y 20,1 > 20 cuenta como corte. Esa llamada aún encontró audio en cola, así que el dispositivo no se quedó vacío. La comparación correcta es con la cola de la llamada **anterior**. No hay ninguna llamada lenta ni ningún hueco grande: la peor separación son 20,6 ms. No se oyó la prueba: que no suenan es lo que dicen las cifras, no algo comprobado de oído.

### Arreglo del detector de cortes (2026-12-06, pedido por el propietario)

Un hueco entre llamadas se compara ahora con la cola de audio que dejó la llamada **anterior** (`perf::AudioCounters::record_wait`, campo nuevo `prev_queue`), con un mínimo de 2 periodos como antes. Una llamada lenta se sigue comparando con su propia cola. El corte guarda si fue lento (`Glitch::slow`) en vez de deducirlo del aguante, porque ahora el aguante de un hueco y el de una llamada lenta pueden ser distintos. `gap_reset` y `reset` olvidan la cola anterior: al reabrir el dispositivo no vale la del de antes.

Prueba nueva `el_hueco_se_mide_contra_la_cola_de_la_llamada_anterior` con el caso de la prueba de 8 h: 30 ms en cola y un hueco de 20,1 ms ya no cuentan; un hueco de 35 ms sí. Fallaba antes del cambio. fmt, clippy y **197** pruebas de Rust bien. Falta instalarlo para ver el contador en una sesión larga real.
