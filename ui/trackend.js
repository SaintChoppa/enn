// ¿El motor acaba de terminar una canción? (2026-11-25)
//
// El motor pasa a reposo tanto cuando la canción llega a su final como con
// un «stop» (antes, cerrar la ventana; también Ctrl+Alt+S). Leer cualquier
// paso de «sonando» a «reposo» como un final hacía saltar a la siguiente al
// cerrar Enn. Ahora `get_state` trae `ended`, la cuenta de finales de verdad,
// y solo cuenta como final si ha subido.
//
// Módulo puro (ui/tests/trackend.test.js).

/// `lastSeq`: la cuenta vista en el sondeo anterior (null al arrancar).
/// Devuelve `{ ended, seq }`: si fue un final de verdad y la cuenta a recordar.
export function trackEnd(lastSeq, wasPlaying, s) {
  const seq = s && typeof s.ended === "number" ? s.ended : lastSeq;
  const rose = lastSeq !== null && seq !== null && seq > lastSeq;
  return { ended: !!(wasPlaying && s && s.state === "idle" && rose), seq };
}
