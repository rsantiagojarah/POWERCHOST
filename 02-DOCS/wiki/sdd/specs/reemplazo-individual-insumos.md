---
type: spec
title: Reemplazo individual de insumos en PowerChost
description: Sustituir un insumo en los análisis de la revisión activa con las reglas comprobadas en PowerCost.
tags: [sdd, spec]
timestamp: 2026-11-24T22:33:07Z
topic: sdd
slug: reemplazo-individual-insumos
status: approved
---

# Reemplazo individual de insumos en PowerChost

## Problema y por qué importa

Quien prepara un presupuesto necesita sustituir un insumo que aparece en varios análisis de precios unitarios (APU). Una sola operación debe aplicar la misma regla a todos los análisis afectados y conservar los vínculos con las partidas.

## Coste de no construirlo

Editar cada APU por separado obliga a localizar todos los usos, recalcular las cantidades y comprobar si el destino ya está presente. Un uso omitido deja precios o composiciones distintas en el mismo presupuesto.

## Alternativa más barata

Editar cada aporte con las herramientas actuales sirve cuando hay pocos usos. Incorporar un cambio de nombre en el catálogo también sería sencillo, pero el nombre y la composición se usarían para trabajos distintos. El reemplazo necesita actuar sobre los aportes de una revisión concreta.

## Objetivos

- Sustituir un insumo en una sola operación con las cantidades, equivalencias y precios comprobados.
- Consolidar los aportes de cantidad fija cuando el insumo de destino ya figura en el análisis.
- Mantener identificables los importes pendientes de recálculo hasta aplicar **F5**.

## Fuera de alcance

- Reemplazo en bloque y sugerencias, **También Eliminar Precio**, importación de precios, y alta o duplicación de un insumo desde la ficha.
- Cuadrillas con unidades distintas, destino existente por cuadrilla, aportes de porcentajes o formas de cálculo mezcladas, y análisis que ya contienen varias filas del mismo insumo.

## Usuarios y contexto

El responsable del presupuesto realiza el reemplazo cuando ajusta los insumos de una revisión en elaboración. Puede consultar el mismo catálogo en otras obras o revisiones.

## Qué podrá hacer el usuario

1. Desde **Insumos** de una revisión en borrador, seleccionar un insumo de origen y abrir **Reemplazar insumo**.
2. Elegir un destino existente por código o descripción. La ficha muestra las unidades y el precio de destino cuando está registrado.
3. Indicar un factor mayor que cero. El valor inicial es **1**. La equivalencia se lee como unidades de destino por una unidad de origen, por ejemplo **2 M = 1 KG**.
4. Confirmar en el grupo y la revisión que muestra la ficha. Cancelar conserva el borrador.
5. Consultar el APU actualizado. Ejecutar **Recalcular todo** o **F5** para actualizar el presupuesto y el consolidado de insumos. Usar **Guardar** para conservar el reemplazo.

## Qué resultado obtiene

| Situación | Resultado previsto |
| --- | --- |
| Material de cantidad fija y destino ausente | El aporte cambia al insumo de destino. Una cantidad ingresada se multiplica por el factor, tanto si las unidades coinciden como si cambian. Si la cantidad estaba pendiente, el nuevo aporte conserva ese estado. |
| Material de cantidad fija y destino presente una sola vez como aporte fijo | Con cantidades conocidas, la fila de destino conserva su posición y recibe su cantidad anterior más la cantidad de origen multiplicada por el factor. El APU muestra una sola fila para el destino. |
| Mano de obra por cuadrilla, misma unidad y destino ausente | El aporte cambia al insumo de destino. Conserva la cuadrilla y la cantidad derivada, incluso cuando el factor ingresado es distinto de 1. Los aportes dependientes, como herramientas por porcentaje de mano de obra, se recalculan con el nuevo precio. |
| Precio del destino disponible o pendiente | El APU usa el precio del insumo de destino en la revisión activa. Si falta ese precio, el aporte queda pendiente y el total del APU es provisional. Los registros de precios de ambos insumos se conservan. |
| Reemplazo confirmado con partidas vinculadas | Cambia la composición del APU y se conservan su código, unidad, rendimiento y vínculos. La grilla y el consolidado muestran los últimos importes calculados y señalan **Recálculo pendiente**. **F5** actualiza las cantidades e importes y conserva la etiqueta provisional cuando falten datos. |

## Qué debe respetar

- El alcance propuesto es la revisión activa de la obra. Se recorren sus APU de todos los subpresupuestos y los análisis sin partida asociada. Cada APU compartido cambia una vez. Las demás revisiones y obras conservan sus datos.
- La confirmación conserva los metrados directos, planillas, partidas, datos del catálogo y registros de precios. Las revisiones cerradas solo permiten consulta.
- La interfaz conserva la distribución propia de PowerChost. La ficha se abre desde el listado de insumos y muestra la obra o revisión que recibirá el cambio. [Códigos y grupos aprobados](codigos-y-grupos-apu.md)

## Cómo lo demuestra

Registrar en una copia de prueba los códigos de los APU y el total de la grilla antes de confirmar, después de **F5** y al reabrir. Comparar con los casos de PowerCost. [Observaciones de las copias 0460 y 0461](../../powercost-flujo-insumos.md#reemplazar-insumo)

## Comportamiento

- El reemplazo es una sola operación sobre el borrador. Si alguna aparición del origen queda fuera de las reglas admitidas, PowerChost identifica el APU y el motivo. El borrador completo conserva sus datos para que el usuario pueda resolverlo y volver a intentar.
- Si el origen coincide con el destino, carece de usos, el factor es inválido o falta una cantidad para fusionar, la ficha informa el motivo. Una cantidad explícita de cero cuenta como ingresada.
- Si el usuario guarda antes de **F5**, se guarda la composición nueva. Al volver a abrir, la vista se calcula a partir de la composición guardada. En la sesión actual, las acciones que usan importes definitivos requieren resolver el recálculo pendiente y los datos faltantes.

## Criterios de aceptación

| Caso | Datos de prueba | Resultado esperado |
| --- | --- | --- |
| R01. Unidades distintas | Sustituir **3.0000 KG** de alambre por acero a **S/ 25.00/M**, con factor **2**. | Aporte de **6.0000 M** por **S/ 150.00**, APU de **S/ 257.90** y parcial de **S/ 1,547.40** tras F5 para un metrado de **6.00**. |
| R02. Misma unidad | Sustituir **0.0200 KG** de clavos por alambre a **S/ 5.08/KG**, con factor **2**. | Aporte de **0.0400 KG** por **S/ 0.20**. El APU provisional pasa de **S/ 99.91** a **S/ 100.11**. El consolidado muestra la nueva cantidad y el parcial tras F5. |
| R03. Destino presente | Reemplazar **0.0090 M3** de agua por arena a **S/ 50.00/M3**, con factor **1**. La arena ya tiene **0.0560 M3**. | Una fila de arena en su posición original con **0.0650 M3** y **S/ 3.25** de aporte. El parcial provisional con metrado **1.00** queda en **S/ 100.56** tras F5. |
| R04. Mano de obra | Cambiar Operario por Oficial, ambos **HH**, con factor **2**. Partir de una cuadrilla de **1.000** y cantidad de **2.0000 HH**. | Conserva la cuadrilla y las **2.0000 HH**. El APU pasa de **S/ 123.14** a **S/ 110.60** y dos partidas comparten ese resultado. El Operario sigue registrado a **S/ 28.95**. |
| R05. Alcance y fallos | Preparar dos APU afectados, uno independiente sin origen, otra revisión y otra obra. Cancelar, intentar una combinación incompatible y luego confirmar una compatible. | Cancelar o recibir un error conserva todo el borrador. La confirmación modifica solo los dos APU afectados en la revisión activa. Los vínculos, metrados y precios de catálogo se conservan. |
| R06. Guardado y recálculo | Confirmar el caso R03. Consultar APU y grilla antes de F5, guardar, y reabrir. Repetir guardando después de F5. | Antes de F5 el APU muestra **S/ 100.56** y la grilla mantiene **S/ 100.11** con recálculo pendiente. En ambos recorridos la revisión reabierta tiene una sola fila de arena y el nuevo importe. |

## Puntos a clarificar

- **Suposición tomada**. El grupo visible identifica la obra. El reemplazo abarca toda la revisión en edición, incluidos los análisis sin partida. La prueba comprobó el aviso de grupo y dos APU distintos en un subpresupuesto. Extender la operación a todas las revisiones de una obra rompería el aislamiento aprobado.
- **Suposición tomada**. El comando aplica al borrador y sigue el **Guardar** de PowerChost. Descartar los cambios antes de guardar recupera la última versión guardada. PowerCost informó una copia de seguridad automática, cuya recuperación no se probó. Una copia de seguridad separada o guardado inmediato requeriría definir ese flujo.
- **Suposición tomada**. Si una fusión requiere combinar cantidades, se ajusta primero el aporte de origen y se suma solo ese aporte al destino. La multiplicación se comprobó en un reemplazo con factor 2 y la fusión se comprobó con factor 1.
- **Decisión diferida**. Antes de ampliar el alcance, comprobar el efecto de las combinaciones de cuadrilla, la casilla de eliminación de precio y el reemplazo en bloque. La primera entrega informa los casos sin regla y conserva el borrador.

## Aprobación

El usuario aprobó este alcance y la implementación con tres agentes el 24 de noviembre de 2026.
