---
status: approved
branch: main
---
# Metrados vinculados en PowerChost

La aprobación del usuario comprende las elecciones 1A, 2A, 3A y 4A. Mantiene el programa independiente en su proyecto de origen. PowerChost distribuye su propia copia adaptada.

## Qué se podrá hacer
Desde la barra lateral o con doble clic en el metrado de una partida se abre una ventana independiente de la revisión activa. Muestra los subpresupuestos, títulos y partidas en orden. Al elegir otra partida de la misma revisión se enfoca la ventana existente.

## Resultado esperado
Al confirmar una medida, la cantidad de la partida y los importes que dependen de ella se actualizan sin guardar ni intercambiar hojas de cálculo. Para una partida de área de 5 por 10 metros la cantidad es 50 m². Un desarrollo incompleto queda pendiente. Una partida sin desarrollo admite entrada directa.

## Restricciones
PowerChost controla partidas, unidades, códigos, capítulos, subpresupuestos, datos de obra, guardado y versiones. Los detalles, grupos internos, acero, ajustes, referencias, AutoCAD y exportaciones Excel se operan en Metrados. La relación se establece por identidad persistente dentro de la revisión. Las revisiones cerradas se conservan. No se sobreescriben las cantidades ni planillas anteriores al crear un vínculo. Se retira la planilla inferior anterior.

## Pruebas
Comprobar códigos repetidos, cambio de foco, edición y deshacer, recepción de una medida CAD de prueba, guardado, reapertura y traslado de la obra, totales y cantidades pendientes. Probar las operaciones con una base aislada y documentar cualquier limitación en la verificación.

## Fuera del alcance
Editar el proyecto Metrados_rj original, dar de alta partidas de presupuesto desde la ventana de medición o añadir modalidades independientes de apertura de bases de datos en esa ventana.
