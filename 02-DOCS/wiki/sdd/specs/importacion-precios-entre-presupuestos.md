---
title: Importación de precios entre presupuestos
status: approved
timestamp: 2026-12-01
---

# Importación de precios entre presupuestos

## Problema y por qué

Los proyectos que comparten insumos pueden usar precios ya registrados en otra revisión. Transcribirlos a mano añade trabajo y puede introducir diferencias.

## Objetivos

Aplicar en una sola operación los precios elegidos y dejar visible cuántos se completan o reemplazan.

## Usuarios y contexto

Quien prepara un presupuesto en borrador y tiene otro presupuesto con precios que quiere reutilizar.

## Qué podrá hacer el usuario

Desde **Insumos**, el usuario podrá elegir otro presupuesto y consultar sus precios junto a los del presupuesto abierto. La ficha indica el presupuesto de origen y el de destino antes de aplicar los cambios.

## Qué resultado obtiene

La vista previa muestra el código, el nombre, la unidad, el precio actual y el precio que ofrece el origen para cada insumo que se puede importar. El usuario elige uno de estos modos y confirma la operación.

## Comportamiento

| Modo | Resultado |
| --- | --- |
| Solo faltantes | Completa los precios pendientes. Un precio registrado de S/ 0.00 cuenta como un precio existente. |
| Todos | Aplica todos los precios disponibles para insumos que coinciden. Un precio de origen puede reemplazar el precio actual. |
| Elegir insumos | El usuario marca las filas que quiere aplicar. La confirmación indica cuántos precios se completarán y cuántos se reemplazarán. |

La importación toma precios del mismo insumo del catálogo general. La vista previa incluye los insumos utilizados en la revisión de destino o que ya tienen precio en ella. Si el origen carece de un precio, se conserva el valor del destino. Cancelar descarta la selección.

## Qué debe respetar

- Los precios corresponden a cada revisión del presupuesto. Las revisiones cerradas conservan los valores ya emitidos.
- Los análisis de precios unitarios (APU), el presupuesto y la exportación usan las reglas de cálculo acordadas. La importación conserva la distribución de la interfaz de PowerChost.
- El presupuesto de origen conserva sus precios. Cuando las monedas difieren, la ficha pide elegir otro origen.

## Cómo lo demuestra

Preparar un presupuesto de origen y una copia de destino. Ejecutar cada modo con los mismos datos iniciales. Comparar precios y parciales de los análisis afectados, guardar y reabrir. Confirmar el resultado en todos los subpresupuestos que usan los insumos importados.

## Criterios de aceptación

| Caso | Datos de prueba | Resultado que se registra |
| --- | --- | --- |
| Solo faltantes | A tiene S/ 25.00 en el origen y figura pendiente en el destino. B tiene S/ 50.00 en el origen y S/ 40.00 en el destino. | A queda en S/ 25.00 y B conserva S/ 40.00. |
| Todos | Se parte de los mismos precios iniciales. | A queda en S/ 25.00 y B en S/ 50.00. |
| Elegir insumos | Se parte de los mismos precios iniciales y se marca solo B. | A sigue pendiente y B queda en S/ 50.00. |
| Sin coincidencia o precio de origen | El origen y el destino tienen un insumo exclusivo cada uno. Otro insumo común tiene el precio pendiente en el origen. | El destino conserva sus valores para esos insumos. |
| Cancelación | Se elige el origen y se cancela la operación. | Los precios e importes del destino conservan los valores iniciales. |
| Alcance | Dos subpresupuestos del destino usan un mismo insumo al que se aplica un precio. | Ambos usan el precio importado y la revisión de origen conserva el suyo. |

## Qué pasa si no lo construimos

El usuario vuelve a ingresar en el destino los precios que ya registró en otro presupuesto. Cada ingreso requiere localizar el insumo y comprobar el precio copiado.

## La alternativa más barata

Consultar el presupuesto de origen y editar manualmente los precios en el destino. Sirve para cambios puntuales. En una lista larga obliga a repetir la búsqueda y el ingreso por insumo.

## Fuera de alcance

- La [importación de insumos y precios desde Excel](importacion-insumos-excel.md) se especifica como una acción distinta del mismo menú.

## Puntos a clarificar

- **suposición tomada** — La coincidencia usa la identidad del insumo en el catálogo general. Los precios se aplican a la revisión abierta y se guardan mediante **Guardar**. La ficha usa el mismo recálculo que la edición habitual de precios.

## Aprobación

El 1 de diciembre de 2026, el usuario aprobó los tres modos y la vista previa. También aprobó el modo automático para implementar y probar los dos flujos.
