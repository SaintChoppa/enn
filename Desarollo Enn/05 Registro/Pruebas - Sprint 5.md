---
resumen: Prueba de aceptación del Sprint 5 (Personalización). Preferencias conectadas a `prefs.json`, panel construido desde el esquema, cada opción con efecto, destello de bordes con limitador (3 por segundo, 350 ms) que no cuesta nada medible (percentil 95 de 5,1 ms con y sin él). Memoria en reposo +2–4 MB frente al Sprint 4.
estado: hecho, falta la revisión a mano del propietario
actualizado: 2026-11-24
tags: [enn, beta, sprint, pruebas, personalizacion, rendimiento]
---

# Pruebas — Sprint 5

Diseño en [[Sprint 5 - Personalización]]; reparto y decisiones en [[Sprint 5 - Tareas]].

## Cómo se midió

- **Automáticas**: `cargo test`, 136 pruebas (5 nuevas, de `prefs.rs`; las 5 con red siguen ignoradas); `cargo fmt --check` y `cargo clippy -D warnings` limpios. `npm test`, 130 pruebas (86 al cerrar el Sprint 4); `npm run lint` sin avisos; `node --check` de cada archivo de la interfaz.
- **Enn real**, compilación de pruebas, 1366×768, salida exclusiva, 115 pistas, con los ajustes de verdad del propietario (migrados solos en la T1).
  - **Tiempo por fotograma**: mientras suena en Simple, Enn deja en el registro de depuración hasta 6 ventanas de 10 s por sesión (`FRAMES edge=on|off: …`), con las tareas largas (> 50 ms).
  - **Destello**: a los 20 s del primer destello, una línea con cuántos hubo, el máximo en un segundo y el hueco más corto (`EDGE 20 s: …`).
  - **Memoria**: la misma medida del Sprint 4 (privada, los 7 procesos), en Simple, en pausa, 30 s después de arrancar.
- **Navegador de pruebas** (`ui-mock`): migración de preferencias, recarga, almacén local borrado, panel (foco, Esc, nombres accesibles, reposo), efectos de color y fondo.

## Resultados

| Medida | Resultado | Objetivo | ¿Cumple? |
|---|---|---|---|
| Destello encendido: tiempo por fotograma | media 5,0 ms, p95 **5,1 ms**, peor 5,2–5,3 ms (3 ventanas de 10 s) | sin cambios respecto a apagado | ✅ |
| Destello apagado | media 5,0 ms, p95 **5,1 ms**, peor 5,2 ms | — | — |
| Limitador con música real | 14 destellos en 20 s (máx. 2/s, hueco mínimo 400 ms); en otra sesión 18 (máx. **3/s**, hueco mínimo **390 ms**) | ≤ 3/s y ≥ 350 ms | ✅ |
| Limitador con 10 000 ataques al azar (prueba) | nunca más de 3 en un segundo ni dos a menos de 350 ms | ≤ 3/s y ≥ 350 ms | ✅ |
| Brillo | ≤ 0,35 de opacidad al 40 % (lo de fábrica); nunca > 0,6 | acotado | ✅ |
| Sin repintados con el destello | solo cambia la `opacity` de cuatro franjas fijas con `will-change` (lo compone la GPU). **No medido**: Enn real no deja abrir las herramientas del navegador | solo composición | ⚠️ por diseño |
| Primera apertura del panel | antes: un fotograma de 90 ms (en otra sesión, una tarea de 67 ms). Ahora se pinta invisible al quedar la app libre: peor fotograma **5,2 ms** | ninguna tarea > 50 ms | ✅ |
| Aperturas siguientes | peor fotograma 5,3 ms; abrir el panel cuesta 2–9 ms de script y diseño | — | ✅ |
| Panel: accesibilidad | 23 controles, todos con nombre; Tab y Mayús+Tab dan la vuelta; Esc cierra y el foco vuelve al botón; anillo de foco visible en cada tipo de control | — | ✅ |
| Contraste del panel (auditoría n.º 4) | texto 15,4:1; ayudas y texto secundario 7,0:1 | ≥ 4,5:1 | ✅ |
| Texto diminuto (auditoría n.º 5) | nada por debajo de 11 px en el panel | ≥ 11 px | ✅ |
| Memoria en reposo | **270 MB** (Sprint 4: 266–268 MB) | sin objetivo en este sprint | — |

## Comprobado a mano (Enn real)

- **Preferencias**: tus ajustes de siempre (FLAC, panel de 576 px, sensibilidad ×2, radio, Studio) se migraron solos; el modo se conserva al reiniciar.
- **Color**: «Seguir el color de la canción» apagado → plata sonando, y vuelta; intensidad 0 % → plata, y vuelta.
- **Destello**: sonó la radio en Simple y salió el aviso de la primera vez (por eso ya no lo verás tú).
- **Panel**: se abre bajo el botón, en Studio no hay botón, Esc lo cierra.

## No se pudo comprobar

- **El destello en pantalla, en Enn real**: dura ~300 ms y es tenue; ninguna captura lo pilló. Se vio la capa en el navegador de pruebas (a mano, con la opacidad de fábrica: resplandor plateado abajo y a los lados, por encima de la interfaz) y el registro confirma que se encienden.
- **Repintados**: ver arriba.
- **Lo que pide el diseño a mano**: probar cada opción en vivo con calma, y el destello con tres canciones de carácter distinto (densa, suave, con mucho grave). Es del propietario.

## Arreglos de paso

- **Copia de una versión anterior sin las claves nuevas** (T2): no migraba el afinador ni las recomendaciones de las claves antiguas; ahora sí.
- **Almacén local borrado** (T1): el arranque con los valores por defecto habría pisado las preferencias guardadas en el motor; ahora gana el motor y la app se recarga una vez.
- **Primera apertura del panel** (T6): ver arriba.

## Después del cierre: el destello al compás (2026-11-24)

A petición del propietario, el destello va ahora a cada pulso de la canción (BPM de Deezer o estimado de los graves; los golpes de graves colocan el pulso). Medido en Enn real:

| Canción | Tempo | Pulso | Resultado |
|---|---|---|---|
| «GUARAPEATE» (Torrente) | 87 BPM (Deezer) | 690 ms | 31 destellos en 20 s (29 serían exactos; dos de más al reengancharse), hueco mínimo 526 ms, máx. 2/s |
| «K» (underaiki) | 97 BPM (Deezer) | 621 ms | enganchado a los 1,4 s de empezar la canción |

Tiempo por fotograma con el destello al compás: p95 5,1 ms (igual que sin él). 95 de las 112 canciones tienen BPM; las otras 17 lo estiman de los graves (probado solo en las pruebas automáticas, no con una canción real sin BPM).

## Después del cierre: volumen, destello al 10 % y del color (2026-11-24)

- **Volumen**: barra perceptiva (`ui/volume.js`), tope del motor +18 dB y limitador por encima del 100 % (`player.rs`). Probado con pruebas automáticas (5 de interfaz, 2 de Rust). **Sin comprobar de oído**.
- **Destello**: de fábrica al 10 %; en Enn real tu `prefs.json` pasó de 40 a 10 al arrancar. El color es ahora el de la canción (plata en pausa).
- **Botones y barras**: de tres estilos propuestos (A Minimal, B Cápsula, C Estudio), el propietario eligió el A, con los bordes de los botones del color de la canción. Aplicado y visto en el navegador de pruebas (Simple y Studio) y en Enn real sonando; la onda bajo la barra de posición se quita.

## Pendiente que pasa a otros sprints

| Tema | Por qué | A dónde |
|---|---|---|
| Revisión a mano del panel y del destello | Del propietario: cada opción en vivo; destello con tres canciones distintas | Propietario |
| «Video» como fondo | El panel ya tiene la sección Fondo; el video llega con su sprint | Sprint 6 |
| Las versiones anteriores de Enn leen las claves `enn.*`, que esta ya no actualiza | Volver a una versión anterior enseña los ajustes de antes de este sprint | Sin acción (las versiones nuevas migran solas) |
| Repintados sin medir | Hace falta una traza que Enn real no deja tomar | Sprint de rendimiento |
