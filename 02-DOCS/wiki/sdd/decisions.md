# Causas y decisiones de depuración

## 2026-12-14 — Selección del APU al presionar
La selección de texto en ApuComponentTable dependía de click: esperaba a soltar el ratón. Con una pulsación física de 80 ms, el escenario pequeño midió p95 104,7 ms y mantuvo la fila anterior mientras se pulsaba. Se aplica la selección en pointerdown del botón primario del ratón y se conserva click para asistencia/táctil. Los controles mantienen su foco nativo. La selección superior ya usaba esa ruta, pero la prueba funcional del APU solo comprobaba el resultado después de click y no detectaba la espera. La nueva prueba comprueba la fila correcta antes de soltar y mide escenarios de 5 y 120 insumos. Evidencia y alcance: [selección inmediata del APU](../ftd/seleccion-apu-inmediata.md).
