---
author: Ronald Jara
branch: main
status: done
---
# Selección de insumos en la tabla del APU

## Intención
Al pulsar un insumo, seleccionar y resaltar su fila en la tabla inferior del APU, como espera el usuario.

## Alcance
Selección visible por clic y navegación por flechas, Inicio y Fin. Conservar selección al editar la fila, sin modificar datos por seleccionar o navegar. La selección pertenece a la revisión y al análisis visibles. Mantener las columnas estables y las revisiones cerradas protegidas.

## Comprobación
- [x] Reproducir que pulsar un insumo no selecciona ninguna fila.
- [x] Comprobar clic, teclado y edición conservando una sola selección.
- [x] Comprobar selección de solo lectura y ausencia de cambios en los datos.
- [x] Ejecutar controles, revisión independiente y compilación de producción.

## Evidencia
La primera ejecución de `scripts/apu-selection-smoke.cjs` observó RED: cero filas seleccionadas después de pulsar el insumo. La tabla no tenía estado ni eventos de selección.

La implementación conserva la selección local de la revisión y del análisis. La prueba real con SQLite aislado pasó en `.rsc/qa/apu-selection-nnNTYw/`: clic en dos filas, una sola selección, flechas, Inicio y Fin, edición con Enter/Escape, revisión cerrada seleccionable sin edición, guardado deshabilitado tras navegar y estado guardado idéntico. Se verificaron 1920 y 960 píxeles. Tipos y límite de 250 líneas pasaron; riesgo tier 1.

El usuario confirmó «Ya guardé y cerré PowerChost». Se comprobó que el ejecutable de producción estaba cerrado antes de actualizarlo.

La regresión completa del APU pasó en `powerchost-apu-lxK0J3`. La reproducción de campos compactos y columnas estables pasó en `.rsc/qa/inline-width-9UXpc9/`. La revisión independiente del incremento concluyó APPROVE, sin hallazgos materiales: selección local, aislamiento por revisión/análisis y conservación de las acciones y teclas de los campos.

La compilación final de producción terminó con código 0 y se abrió PowerChost actualizado con la base local guardada. Se detuvo el servidor de desarrollo utilizado en las pruebas.

## Siguiente
En la aplicación abierta, pulsar un insumo del APU para seleccionar su fila; usar las flechas para cambiar la selección.
