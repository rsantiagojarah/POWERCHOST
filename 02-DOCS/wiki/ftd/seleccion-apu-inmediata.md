---
author: Ronald Jara
branch: main
status: done
---
# Selección inmediata de insumos del APU

## Intención
Eliminar la espera al seleccionar filas en el análisis inferior. El usuario confirma que la selección superior ya responde bien y exige la misma rapidez abajo.

## Alcance
Medir la interfaz de producción en una instancia de prueba con SQLite aislado. Corregir la causa observada sin cambiar cálculos, datos, columnas ni edición numérica. Mantener teclado, selección de solo lectura y vistas previas.

## Comprobación
- [x] AC1: Reproducir la demora con una pulsación mantenida y medir la selección correcta desde la entrada.
- [x] AC2: Seleccionar antes de soltar el botón primario; p95 hasta selección DOM menor o igual a 50 ms en escenarios pequeño y grande, con 24 muestras después del calentamiento.
- [x] AC3: Conservar foco y edición de cuadrilla, cantidad y precio, teclado y protección de datos; seleccionar no recalcula ni guarda.
- [x] Ejecutar regresiones, compilación, controles del proyecto y revisión independiente.
- [x] Actualizar y abrir el ejecutable tras comprobar el cierre de la aplicación del usuario.

## Evidencia
Base inicial: `34363f85bebb6b3217161ec18fda18762fde4f67`. El presupuesto superior selecciona con pointerdown; ApuComponentTable seleccionaba con click y foco. Se confirmó la espera al soltar en `.rsc/qa/apu-latency-small-ATxMw6/latency.json`: 24 muestras, p95 de 104,7 ms y selección anterior durante la pulsación. La prueba falló por el comportamiento esperado, antes de cambiar código de producción.

Tras seleccionar en pointerdown primario del ratón, la misma prueba de 80 ms pasó: p95 DOM de 2,0 ms en `.rsc/qa/apu-latency-small-2peITp/` y 13,1 ms en `.rsc/qa/apu-latency-large-w4UJdl/`. La siguiente oportunidad de pintado tuvo p95 de 7,1 y 15,6 ms. Cada escenario usa 24 muestras después del calentamiento; el grande incluye 4.002 nodos, 1.001 recursos y 120 insumos en cada APU. No se invocaron comandos, Guardar permaneció deshabilitado y la base guardada fue idéntica. La mejora elimina la espera física al soltar, sin atribuirla al tiempo de CPU. Las instancias usan ejecutable de depuración, recibo de sesión y SQLite propios, con interfaz de producción.

La regresión inicial de selección, teclado, cuadrilla y revisión cerrada pasó en `.rsc/qa/apu-selection-q5XnZY/`. Se amplía para comprobar foco y cancelación de cuadrilla, cantidad y precio, y selección local de la vista previa. Compilación de interfaz y tipos: correcta. Límite de líneas: 205 archivos correctos. Riesgo observado: tier 1, un revisor independiente, sin aprobación humana requerida. La actualización automática de rsc cambió `.rsc.json` y `AGENTS.md` durante el trabajo; se excluyen de este arreglo.

La regresión ampliada pasó en `.rsc/qa/apu-selection-tYsxqf/` y la barra lateral (seleccionar, editar, quitar, cancelar y proteger revisiones cerradas) en `.rsc/qa/apu-sidebar-RfaRTB/`. La regresión completa del APU a 960×620 pasó en `%TEMP%/powerchost-apu-T8tqlB/`. La comprobación de selección superior siguió pasando: p95 DOM 5,0 ms pequeño y 29,9 ms grande, `.rsc/qa/selection-small-kfhMWL/` y `.rsc/qa/selection-large-opZrLZ/`, sin comandos ni datos alterados. npm audit de dependencias de producción: cero vulnerabilidades. diff --check: correcto. No se ejecutó la suite Rust porque no cambió el motor ni el almacenamiento.

Revisión r1: un should-fix de evidencia, ningún defecto observado en producción. Se consolidó y un finding-verifier independiente lo confirmó: locator.press reenfocaba antes de F2 y podía ocultar perder foco al soltar. Se reforzó la prueba con foco después de mouse.up y teclado sobre el elemento realmente activo. La prueba reforzada pasó en `.rsc/qa/apu-selection-1EWRJP/`; al inducir esa pérdida de foco solo en memoria, falló en la aserción nueva. Informes y verificación: `.rsc/qa/seleccion-apu-inmediata-review-r1.md` y `seleccion-apu-inmediata-F1-verification.md`. Revisión r2 limitada a esa divergencia: cero hallazgos y F1 cerrado; el revisor independiente repitió el caso normal (salida 0) y la pérdida de foco inducida (salida 1 en la línea 21). Informe: `.rsc/qa/seleccion-apu-inmediata-review-r2.md`. Balance: un hallazgo reportado, único y confirmado; corregido, con aprobación final. Ambas rondas quedaron registradas en el ledger de revisión.

El usuario confirmó que guardó y cerró. No había proceso PowerChost al realizar el respaldo consistente de SQLite y del ejecutable anterior en `.rsc/qa/seleccion-apu-entrega-20261214-102438/`. `npm run build:app` terminó con código 0, perfil release optimizado. Se abrió el ejecutable de producción, PID 21112, título PowerChost, ventana válida y Responding=True. SHA256: `3CE399C54CFA7462CDBA3F72604EFAE2F9957BD18C8313D83547B4B335A34941`. La divergencia de r2 solo refuerza la prueba; el código de producción compilado y revisado no cambió.

## Siguiente
Arreglo terminado en main y ejecutable actualizado abierto. Continuar con la observación del usuario sobre la rapidez de selección del análisis inferior.
