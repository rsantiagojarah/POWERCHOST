---
author: Ronald Jara
branch: main
status: done
---
# Selección inmediata del presupuesto

## Intención
Reducir la latencia entre pulsar una partida, título o subtítulo y ver su selección. La velocidad de interacción es un requisito prioritario del usuario.

## Alcance
Medir el recorrido de entrada, selección y presentación del detalle con la interfaz de producción en una instancia aislada. Corregir el trabajo que bloquee el resaltado y evitar procesamiento innecesario. Conservar selección por teclado, edición y acciones sobre la partida correcta, cálculos y protección de datos.

## Comprobación
- [x] Registrar la latencia inicial y localizar el trabajo que la produce.
- [x] Comprobar mejora medible con partidas, títulos y subtítulos, incluidos presupuestos grandes.
- [x] Verificar que el detalle y las operaciones siempre correspondan a la selección actual, también durante cambios rápidos.
- [x] Ejecutar regresiones, revisión y actualizar la aplicación.

## Evidencia
Cada selección actualiza el estado de App y vuelve a renderizar la vista. El editor del análisis tiene una clave por partida y se vuelve a montar al cambiar de partida. Estas son rutas a medir, sin atribuirles aún toda la demora. La consulta de solo lectura de la base guardada confirmó 11 nodos, 8 análisis y 11 insumos; no se usó para pruebas ni se modificó.

Las mediciones usaron el paquete de interfaz de producción servido en 1420 y el ejecutable de depuración con recibo de base aislada. Sin retener el ratón, el presupuesto pequeño tuvo p95 de 2,4 ms hasta actualizar la selección y 13,4 ms hasta la siguiente oportunidad de pintado; el grande, 23,4 y 46,2 ms. La causa confirmada de espera física fue seleccionar en click, después de soltar el botón: mantenerlo pulsado dejó la selección anterior durante más de un segundo en la prueba determinista.

La selección pasó a pointerdown del botón primario del ratón. Se conserva el foco nativo de controles y se excluyen las flechas de expandir/contraer. El clic de asistencia y táctil y las flechas de teclado siguen disponibles. Al soltar el botón no se vuelve a procesar una selección idéntica. No se añadieron estados diferidos ni un detalle que pueda pertenecer a otra partida.

Prueba comparable con pulsación física de 80 ms: antes, `.rsc/qa/selection-small-OjP2Ch/latency.json` registró p95 de 102 ms y falló el límite de 50 ms; después, `.rsc/qa/selection-small-GCBVrX/latency.json` registró 4,3 ms y `.rsc/qa/selection-large-tBrEyv/latency.json`, 21,6 ms. El escenario grande incluye 4.002 nodos, 1.001 recursos y APU de 120 insumos. Son tiempos de entrada a estado DOM seleccionado; los informes distinguen la siguiente oportunidad de pintado. La mejora elimina la espera a soltar, sin atribuirle una reducción equivalente del trabajo de CPU.

La prueba final de respuesta pasó en `.rsc/qa/selection-response-pEXmma/`: selección y APU correctos antes de soltar, también desde Metrado y Precio; F2 edita la partida correcta; expandir no selecciona; botón secundario e inicio de desplazamiento táctil no seleccionan; clic sintético y teclado funcionan; revisión cerrada protegida y datos idénticos. Pasaron subtítulos en `.rsc/qa/subtitulos-SAf9eI/` y regresión completa del APU en `%TEMP%/powerchost-apu-tkzU99/`. Compilación de interfaz y tipos, límite de 250 líneas en 176 archivos y revisión independiente: correctos. Riesgo tier 1. La revisión confirmó la evidencia roja y verde del control de latencia.

Con el código final y las regresiones terminadas, se repitió la medición con pulsación de 80 ms: p95 de 3,2 ms en `.rsc/qa/selection-small-xZne6X/latency.json` y 16,4 ms en `.rsc/qa/selection-large-agJF6d/latency.json`, sobre 24 muestras por escenario después del calentamiento. El límite de 50 ms pasó en ambos. Ninguna selección invocó cálculo o guardado y Guardar permaneció deshabilitado.

El usuario confirmó que guardó y cerró PowerChost. Se verificó el cierre antes de generar el ejecutable. `npm run build:app` terminó con código 0. Se abrió la versión corregida y se verificó el proceso 11596 con título PowerChost y ventana principal disponible.

## Siguiente
Comprobar en la aplicación abierta la respuesta al presionar partidas, títulos y subtítulos.
