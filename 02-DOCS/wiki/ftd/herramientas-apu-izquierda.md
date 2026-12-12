---
author: Ronald Jara
branch: main
status: done
---
# Herramientas del APU a la izquierda

## Intención
Colocar las opciones del análisis de costos en una barra vertical a la izquierda de su tabla, como en la zona marcada por el usuario.

## Alcance
Mover las acciones existentes de insumos y APU al lateral del panel inferior. Editar aporte y Quitar actúan sobre la fila seleccionada. Mantener la cabecera, rendimiento y jornada junto a la tabla y el resumen a la derecha. Conservar selección por clic y teclado, confirmaciones, cálculos, buscadores y protección de revisiones cerradas.

## Comprobación
- [x] Reproducir la disposición horizontal y comprobar la nueva ubicación vertical.
- [x] Comprobar que editar y quitar actúan sobre el insumo seleccionado sin afectar otras filas.
- [x] Comprobar selección por teclado, cambio de análisis y revisión cerrada.
- [x] Ejecutar controles, revisión independiente y actualizar el ejecutable tras el cierre confirmado.
- [x] Igualar el ancho y los márgenes de las herramientas de Presupuesto y APU para alinear sus tablas.

## Evidencia
Las herramientas del APU estaban en una fila superior. Editar y Quitar estaban repetidos al final de cada fila; la selección de insumos pertenecía solo a la tabla y no podía utilizarse desde una barra lateral.

La primera ejecución de `scripts/apu-sidebar-smoke.cjs` observó RED: cero barras laterales del APU, donde se esperaba una. La prueba corregida pasó en `.rsc/qa/apu-sidebar-XalD36/`: ubicación izquierda y orden vertical a 1920 y 960 px; sin columna de acciones por fila; botones deshabilitados sin selección; edición por selección y por teclado; cancelación y confirmación de quitar; conservación del otro insumo; cambio de partida que limpia la selección; revisión cerrada seleccionable con mutaciones deshabilitadas y base guardada idéntica. Se inspeccionó la captura de 960 px.

La tabla utiliza selección controlada cuando la invoca el editor y conserva la selección local en las vistas previas. El editor limita la selección al presupuesto y al análisis actuales, y verifica que el componente siga existiendo antes de habilitar sus acciones.

Pasaron las pruebas existentes de selección en `.rsc/qa/apu-selection-kRtIJg/`, insumos únicos en `.rsc/qa/apu-unique-pdyGfm/` y regresión completa del APU en `%TEMP%/powerchost-apu-pHvghA/`. Se adaptó la prueba de insumos únicos para seleccionar Arena antes de usar Editar aporte desde la barra lateral. Compilación de interfaz y tipos: correcta. Los 172 archivos cumplen 250 líneas; riesgo tier 1. Las pruebas utilizaron bases aisladas.

La revisión independiente aprobó sin hallazgos la selección, edición, eliminación, cambio de partida/revisión y alcance de los estilos, incluida la captura a 960 px. El usuario confirmó que guardó y cerró PowerChost. `npm run build:app` terminó con código 0. Se abrió el ejecutable actualizado y se verificó el proceso 6696 con título PowerChost y ventana principal disponible.

El usuario aprobó después alinear verticalmente las barras y las tablas superior e inferior. En `.rsc/qa/barras-alineadas-antes-M92gB0/` la barra superior medía 98 px, o 82 px a 960 de pantalla, frente a 128 px del APU. Sus botones tenían relleno horizontal de 5 y 9 px, respectivamente. Ambos grids ahora usan la misma variable de ancho de 128 px; se igualaron márgenes y relleno de botones.

La medición en `.rsc/qa/barras-alineadas-despues-yNhFzv/` verificó dos barras de 128 px e inicio de ambas tablas en x = 182,8 px a 1920, 1536 y 960 px, con relleno de botones de 5 px en ambas. Se inspeccionó la captura de 1536 px. La base aislada permaneció idéntica. La prueba de herramientas y selección pasó en `.rsc/qa/apu-sidebar-yRRjFv/`. Compilación de interfaz, tipos y límite de líneas pasaron; riesgo tier 1.

La revisión independiente de la alineación aprobó sin hallazgos, incluida la adaptación a 960 px y la herencia de la medida en la inspección modal. Se comprobó que la aplicación real estaba cerrada antes de compilar. `npm run build:app` terminó con código 0. Se abrió la versión alineada y se verificó el proceso 23732 con título PowerChost y ventana principal disponible.

## Siguiente
Comprobar la alineación vertical de ambas barras y tablas en la aplicación abierta.
