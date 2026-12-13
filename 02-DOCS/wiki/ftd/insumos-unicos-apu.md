---
author: Ronald Jara
branch: main
status: done
---
# Un código de insumo por APU

## Intención
Impedir que se inserte dos veces el mismo código de insumo dentro de un análisis de precios unitarios.

## Alcance
Proteger inserción por botón y doble clic, alta desde el buscador y cambio de insumo desde Editar aporte. La comprobación se repite sobre el análisis vigente al aplicar la mutación. El mismo insumo puede utilizarse en otros APU. Los duplicados históricos se señalan para corregirlos; no se borran ni se suman cantidades automáticamente y se mantiene la apertura de los datos existentes.

## Comprobación
- [x] Reproducir la inserción duplicada desde el buscador en SQLite aislado.
- [x] Bloquear inserción y edición que crearían otro aporte del mismo código.
- [x] Comprobar altas, doble clic, repetición rápida y uso en otro APU.
- [x] Conservar datos históricos y avisar de duplicados existentes.
- [x] Ejecutar pruebas, revisión y compilación de producción.

## Evidencia
La reproducción real observó RED: el doble clic en un insumo ya incluido agregó una segunda fila (2 en lugar de 1). La inserción y la edición de aporte no verificaban el código existente dentro del análisis.

La prueba de escritorio corregida pasó en `.rsc/qa/apu-unique-UFThfA/`, con base SQLite aislada. Comprueba doble clic, botón deshabilitado y aviso, alta e intento posterior, edición conflictiva sin cambios, reutilización en otro APU, persistencia, revisión cerrada intacta y carga de un duplicado histórico sin borrado ni fusión.

La prueba general del APU detectó una regresión de foco: deshabilitar Insertar insumo después de agregarlo impedía usar Ctrl+N para crear el siguiente. Se corrigió devolviendo el foco al buscador. La prueba específica, ampliada con ese atajo, pasó en `.rsc/qa/apu-unique-cSbS4c/`. La repetición de la prueba general del APU terminó correctamente y permitió iniciar la prueba posterior de selección. La selección de insumos también pasó en `.rsc/qa/apu-selection-ri7xNP/`.

Cinco pruebas unitarias pasaron: bloqueo por identidad o código aunque cambie el identificador, comprobación sobre el análisis actual en inserciones encoladas, rechazo de edición sin cambios parciales, uso en otros APU y reinserción después de quitar, y detección no destructiva de datos históricos. Tipos y límite de 250 líneas pasaron. Riesgo rsc: tier 1.

La revisión independiente aprobó la corrección sin hallazgos. La compilación de la interfaz de producción pasó con comprobación de tipos. La base de datos real no se utilizó en las pruebas.

El 12 de diciembre de 2026, `npm run build:app` terminó con código 0 y generó `target/release/powerchost.exe`. Se abrió el ejecutable actualizado después de la confirmación del usuario; se verificó el proceso 18388 con título de ventana PowerChost y ventana principal disponible.

## Siguiente
Comprobar en la aplicación abierta el intento de volver a agregar Arena gruesa al mismo APU. Los duplicados anteriores se señalan para corregirlos manualmente.
