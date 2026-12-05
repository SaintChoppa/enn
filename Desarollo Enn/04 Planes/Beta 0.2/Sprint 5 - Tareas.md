---
resumen: Reparto del Sprint 5 (Personalización) en tareas con prueba primero. Lo primero es conectar `prefs` a la app y a `settings.json` (aplazado desde el Sprint 1): el panel se genera desde su esquema.
estado: hecho, falta la revisión a mano del propietario
actualizado: 2026-11-21
tags: [enn, beta, sprint, personalizacion, tareas]
---

# Sprint 5 — Tareas

Diseño en [[Sprint 5 - Personalización]]. Resultados en `05 Registro/Pruebas - Sprint 5.md`.

## Apertura (2026-11-21)

La nota del sprint no tiene preguntas imprescindibles, así que se empieza sin preguntar.

## Estado (2026-11-21)

T1–T6 hechas. Resultados en [[Pruebas - Sprint 5]]. Falta la revisión a mano del propietario (cada opción en vivo; el destello con tres canciones distintas). Copia de seguridad en `.snapshots/sprint-5-inicio-2026-11-21.zip` (vale también como cierre del Sprint 4).

Al leer el código salió algo que la nota daba por hecho: **`prefs.js` no está conectado**. Existe con su esquema y sus pruebas (Sprint 1, T2), pero `app.js` sigue leyendo y escribiendo unas 30 claves `enn.*` de `localStorage`, y el motor no tiene `prefs_get` ni `prefs_set`. Su conexión se aplazó en el Sprint 1 a «su primer usuario real, el panel de personalización» ([[Pruebas - Sprint 1]]). Es la T1.

## Decisiones tomadas al abrir

Decisiones generales (el propietario puede corregir cualquiera):

| Tema | Decisión | Por qué |
|---|---|---|
| Dónde se guardan las preferencias | **`prefs.json`**, junto a `settings.json` y no dentro (cambiado en la T1: `settings_set` reescribe `settings.json` entero con los ajustes de audio y borraría las preferencias). Escritura atómica. Una copia en `localStorage` permite leerlas **sin esperar** al motor en el primer pintado; gana la más nueva (ADR #180) | Conectarlo sin reordenar el arranque (el motivo del aplazamiento en el Sprint 1) y sin perder ni un milisegundo del arranque medido |
| Qué pasa a `prefs` | Las claves de **preferencias** del esquema. Los **datos** (cola, historial, ganancias por pista, fotos de artista) se quedan donde están | Son datos, no preferencias; moverlos no aporta al panel |
| Qué se muda de Ajustes al panel | «Reproduciendo», «Inactividad», «Rebote» y «Animaciones» (Interfaz), y el visualizador (activado, versión, difuminado). En su sitio antiguo queda un enlace «Personalizar…» | Un solo sitio para el aspecto (decisión de la nota del sprint); Spotify tampoco duplica ajustes |
| Recomendaciones | La casilla de encender y apagar pasa a ser la frecuencia de la nota: Nunca, 1.ª escucha y cada 3.ª (por defecto, la de hoy), Siempre | «Nunca» es la casilla apagada de hoy; nada cambia para quien no lo toque |
| Destello de bordes | Encendido por defecto al 40 %, como dice la nota (lo pidió el propietario) | Ya decidido en el plan |
| Botón | Solo en Simple, arriba a la derecha; se esconde con el resto del cromo en reposo y no existe en mini | Petición del propietario; el reposo deja solo la portada |

## Decisiones de la ejecución

- **T1 — un archivo aparte, `prefs.json`** (ver la tabla de arriba y el ADR #180).
- **T1 — la más nueva gana**: copia y motor llevan una revisión (`_rev`); si no había nada en el almacén local, gana el motor y la app se recarga una vez.
- **T2 — cómo se declara una opción del panel**: en su entrada del esquema, `panel: { group, label, labels, control, unit, hint, order }` y `experimental`. `panelProblems()` avisa de lo que el panel no sabría pintar (sin nombre, sección desconocida, una opción sin nombre, un deslizador sin límites) y una prueba exige que el esquema real no tenga ninguno.
- **T2 — opciones nuevas** (15 en el panel): intensidad del color (0–100 %), seguir el color de la canción, olas o solo fundido; fondo (Traza, Cinta, Ninguno), su intensidad y su desenfoque; destello de bordes y su intensidad (40 %); variedad, selección y coherencia de la radio; frecuencia de la tarjeta de recomendaciones. Además pasan al panel «Reproduciendo», «Ocultar controles», «Animaciones» y «Rebote».
- **T2 — migración**: el afinador (`enn.radioTuner`), la casilla de recomendaciones (`enn.recoOff`) y el visualizador (`enn.viz`: apagado → «Ninguno») se migran solos. Una copia de una versión anterior que no tenga las claves nuevas las toma de lo antiguo.
- **Hasta la T4**, las opciones nuevas existen y se guardan, pero la app aún no las usa: el afinador, las recomendaciones y el visualizador siguen leyendo sus claves de siempre.
- **T3 — el botón**: un cuadrado plateado de esquinas redondeadas (30 px, como los demás de la barra) con el logo de Enn: la cara oscura se lee sobre la plata y sus claros siguen al color de la canción. Va entre el selector de modo y Ajustes.
- **T3 — el panel**: 360 px de ancho, bajo su botón y alineado a su derecha; se desplaza por dentro si la ventana es baja y siempre se abre por arriba. Cada sección tiene «Restablecer». Las elecciones de hasta 3 opciones son botones; las de más, una lista; «Reproduciendo» son dos tarjetas con miniatura. Si el control no cabe junto a su nombre, baja a la línea siguiente.
- **T3 — teclado**: Tab y Mayús+Tab dan la vuelta dentro del panel; Esc lo cierra y el foco vuelve al botón; las flechas dentro de un grupo cambian la opción y no pasan de canción.
- **T3 — Ajustes**: «Reproduciendo», «Inactividad», «Rebote» y «Animaciones» se van al panel. En su sitio queda «Aspecto, animaciones y reposo → Personalizar…»; desde Studio, pasa a Simple y abre el panel al llegar. «Al abrir» y «Abrir con Windows» se quedan en Ajustes (son comportamiento, no aspecto).
- **T4 — intensidad del color**: escala el tinte, el halo y los fondos suaves; el acento (botones, barra) y sus contornos no cambian, para que la app siga leyéndose. Al 0 %, todo plata.
- **T4 — «Seguir el color de la canción» apagado**: plata siempre, también sonando; al volver a encenderlo, el color de la canción entra con su ola.
- **T4 — «Solo fundido»**: la ola nunca se lanza; el color cambia con el fundido de 300 ms.
- **T4 — fondo**: el panel manda sobre qué visualizador se ve, si se ve, su intensidad (opacidad) y su desenfoque. «Ninguno» o intensidad 0 lo paran del todo (no gasta GPU). En Ajustes → Visualizador queda solo «Personalizar render» (los ajustes finos de la versión en uso) y un enlace al panel. «Video» llega con el Sprint 6.
- **T4 — recomendaciones**: «Siempre» = en cada escucha, una vez por canción y sesión; las canciones cortas, la vista previa y los diálogos la siguen frenando. La casilla de Ajustes se cambia por un enlace al panel; «No volver a mostrar» de la tarjeta pone «Nunca».
- **T4 — afinador**: el panel y el menú del clic derecho en el botón de radio son el mismo ajuste; cambiar uno repinta el otro.
- **T5 — un solo canal de análisis**: `get_viz_frame` da los ataques desde la llamada anterior, así que dos que pidieran por su cuenta se los repartirían. El visualizador y el destello comparten su `VizFeed`, que avisa de los ataques nuevos sin quitárselos a nadie; el destello solo pide él (30 veces por segundo) cuando el visualizador no está pidiendo, y solo mientras puede dibujarse.
- **T5 — umbral** (sustituido el 2026-11-24 por el pulso, ver abajo): por banda, un golpe pasaba si superaba 0,45 y destacaba sobre la media reciente de su banda.
- **Después del cierre (2026-11-24) — al compás**: a petición del propietario, el destello ya no sale con golpes sueltos sino a cada pulso de la canción. Tempo: el BPM de Deezer (`track_bpm`) o, si falta, estimado de los intervalos entre golpes de graves (doblando o partiendo por la mitad hasta 350–1000 ms; gana el grupo con más votos a ±3 %). Fase: cada golpe de graves a menos del 20 % del pulso previsto lo corrige un 35 %; tres seguidos fuera = la música saltó y se vuelve a enganchar. Sin golpes 2,5 s (o 3 pulsos), quieto. Brillo de cada pulso: el golpe de graves que coincide con él (±15 % del pulso), o uno medio si no hay. Siempre en los bordes de los graves (abajo y lados).
- **T5 — brillo**: opacidad máxima 0,35 al 40 % (lo de fábrica) y nunca más de 0,6 aunque se suba al 100 %. Graves: abajo (1) y a los lados (0,7); medios: lados (0,6) y abajo (0,35); agudos: arriba (0,55).
- **T5 — aviso**: la primera vez que destella sale un aviso con dónde se apaga (se recuerda en `edge.noticeSeen`, que no sale en el panel).
- **T5 — medida**: a los 20 s del primer destello de cada sesión, una línea en el registro de depuración (`EDGE 20 s: n destellos, máx k/s, hueco mínimo`).
- **T6 — el panel se pinta una vez, invisible, al quedar la app libre**: su primera apertura costaba un fotograma de ~90 ms (el primer pintado con su desenfoque de fondo). Con eso, 5,2 ms.
- **T6 — medida de fotogramas**: hasta 6 ventanas de 10 s por sesión, sonando en Simple, al registro de depuración (`FRAMES edge=on|off`); el temporizador que las lanza se apaga solo al acabar.
- **T3 — reposo**: mientras el panel está abierto no entra el reposo (escondería el botón y el panel quedaría suelto). Al pasar a Studio o a mini, el panel se cierra.

## Reglas

Las de siempre: sin commits ni push sin petición; prueba primero; puertas al final de cada tarea (`npm run lint`, `npm test`, y `cargo fmt --check`, `cargo clippy -D warnings`, `cargo test` cuando se toque Rust). Del Sprint 4 siguen valiendo: la acción nunca espera a la animación, y en Mínimas nada se desplaza.

## Tareas

| # | Tarea | Archivos | Prueba primero |
|---|---|---|---|
| T1 ✅ | **Preferencias conectadas**: `prefs_get` / `prefs_set` en el motor, guardadas en `prefs.json` sin perder claves desconocidas; `prefs.js` con copia síncrona en `localStorage` para el primer pintado; `app.js` lee y escribe las preferencias del esquema por `prefs` (migración automática desde las claves `enn.*`) | `src-tauri/src/lib.rs`, `ui/prefs.js`, `ui/app.js`, `ui/viz/index.js` | Rust: ida y vuelta de `settings.json` con claves desconocidas y archivo antiguo sin el campo. Interfaz: arranque síncrono desde la copia; lo del motor gana; migración una sola vez; nada se pierde al guardar |
| T2 ✅ | **Esquema del panel**: cada opción declara sección, nombre, tipo de control y si es experimental; `panelModel(schema)` construye el panel solo a partir del esquema | `ui/prefs.js`, `ui/personalize.js` | Cada opción del panel existe y tiene valor por defecto válido y sección; una entrada de prueba aparece sin tocar el panel; las experimentales van a «Próximamente» |
| T3 ✅ | **Botón y panel**: logo de Enn en un cuadrado redondeado arriba a la derecha (solo Simple); panel flotante que nace del botón con muelle; Esc, clic fuera y el botón lo cierran; foco atrapado y de vuelta al botón; «Restablecer» por sección; se ajusta al alto; el reposo espera mientras está abierto; al pasar a Studio se cierra | `ui/index.html`, `ui/personalize.js`, `ui/app.js`, `ui/styles.css` | Foco atrapado, Esc cierra y el foco vuelve al botón, cada control con nombre accesible; sin botón en Studio ni en mini |
| T4 ✅ | **Efectos de cada opción**: intensidad del color (opacidad del tinte), seguir el color de la canción, olas o solo fundido, fondo (Cinta, Traza, Ninguno; Video llega en el Sprint 6), intensidad y desenfoque del fondo, estilo (Escenario, Clásica), afinador de la radio, frecuencia de recomendaciones | `ui/palette.js`, `ui/wave.js`, `ui/viz/index.js`, `ui/reco.js`, `ui/app.js` | Intensidad 0 % → plata; «solo fundido» → la ola nunca se lanza; la frecuencia de recomendaciones decide cuándo sale la tarjeta |
| T5 ✅ | **Destello de bordes**: limitador (≤ 3 por segundo, ≥ 350 ms entre dos), umbral adaptativo, subida en 30 ms y caída exponencial en ~280 ms; una capa fija con cuatro degradados y solo `opacity`; la señal sale de los ataques (`on`) de `get_viz_frame`; sondeo ligero a 30 Hz solo si no hay visualizador; aviso la primera vez | `ui/edgeflash.js`, `ui/app.js`, `ui/styles.css` | Limitador con cualquier secuencia (incluida una aleatoria de 10 000 ataques); no se activa en Studio, mini, pausa, ventana oculta ni Mínimas; el umbral se adapta a una canción densa |
| T6 ✅ | **Medidas y cierre**: sin repintados con el destello (solo composición) y tiempo por fotograma igual que apagado; accesibilidad del panel; contraste y texto diminuto de la auditoría (n.º 4 y 5) en los controles nuevos; `Pruebas - Sprint 5.md` | `05 Registro/`, `02 Técnica/` | Percentil 95 sin cambios con el destello encendido |
