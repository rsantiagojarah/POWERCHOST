---
type: spec
title: Asistente para imprimir informes en Excel
description: Selección y exportación de informes de la revisión activa con los formatos de referencia de PowerCost.
tags: [sdd, spec, excel]
timestamp: 2026-12-21T17:30:43Z
topic: sdd
slug: asistente-imprimir
branch: main
status: implemented
---

# Asistente para imprimir informes en Excel

El 21 de diciembre de 2026 el usuario aprobó la ejecución automática con «si implementalo». Sigue las [reglas de PowerChost](../constitution.md).

## Problema y por qué

Quien prepara un presupuesto necesita entregar varios informes con el mismo formato que los ejemplos de PowerCost. La exportación actual reúne presupuesto, análisis e insumos en un libro. Faltan la selección conjunta y los formatos de entrega por separado.

## Qué pasa si no lo construimos

El responsable tendría que separar hojas, recomponer informes y ajustar la impresión cada vez que cambia una revisión. Puede mezclar cifras de distintas revisiones.

## La alternativa más barata

Se podrían copiar datos a los ejemplos a mano. Las filas cambian con cada obra y habría que rehacer los bloques de análisis y los totales.

## Objetivos

- Elegir en una sola ventana qué informes generar y dónde guardarlos.
- Reproducir los formatos de los ocho ejemplos aplicables con los valores vigentes de la obra.

## Fuera de alcance

Quedan fuera la planilla independiente de metrados, la impresión física, el PDF, la edición de los ejemplos y los cambios al cálculo. La columna Metrado dentro del presupuesto se conserva.

## Usuarios y contexto

La persona que elabora o consulta una revisión de obra en Windows necesita preparar archivos Excel para su entrega o impresión posterior.

## Qué podrá hacer el usuario

Abrir **Asistente para imprimir** junto a **Exportar Excel**, con una revisión activa. La ventana conserva la distribución de la captura del usuario y usa la tipografía, colores, controles y espaciado de PowerChost.

1. Arriba, carpeta destino editable y botón **Seleccionar** para buscar una carpeta.
2. Debajo, a la derecha, **Seleccionar todo** y **Quitar selección a todo**. A la izquierda, **Imprimir hoja resumen**.
3. Primera tabla con Ítem, Subpresupuesto, Metrados, Presupuesto, Análisis e Insumos. Una fila por subpresupuesto. Metrados aparece desmarcado y deshabilitado, incluso al seleccionar todo.
4. Debajo, **Imprimir listado total de insumos** e **Imprimir desagregado de gastos generales**, cada uno con su casilla.
5. Segunda tabla con Ítem, Fórmulas polinómicas, Fórmula y Agrupamiento. Una fila por fórmula de la revisión, aunque abarque varios subpresupuestos.
6. Al pie, botones centrados **Aceptar** y **Cancelar**. Ambas tablas admiten desplazamiento y permiten marcar cada informe por separado.

## Qué resultado obtiene

La carpeta de referencia es `descarga_powercost` del escritorio del usuario. Cada opción marcada produce un archivo .xlsx independiente. NN corresponde al número de la fila en el orden de la revisión, con dos dígitos como mínimo. La selección parcial conserva los números originales.

| Selección | Nombre según el ejemplo | Contenido |
| --- | --- | --- |
| Hoja resumen | 01 Hoja Resumen de Presupuesto.xlsx | Subpresupuestos, costos directos por tipo de recurso, pie y monto en letras |
| Presupuesto | 03.NN Presupuesto {subpresupuesto}.xlsx | Jerarquía, partidas, metrados, precios, parciales, subtotales y cierre aplicable |
| Análisis | 04.NN Analisis de Costos Unitarios {subpresupuesto}.xlsx | Bloques de partida, rendimiento, recursos por grupo, parciales y costo unitario |
| Listado total | 05 Listado Total de Insumos.xlsx | Insumos consolidados de toda la revisión |
| Insumos | 05.NN Listado de Insumos {subpresupuesto}.xlsx | Solo los insumos del subpresupuesto indicado |
| Desagregado | 06 Desagregado de Gastos Generales.xlsx | Conceptos del pie, detalle de gastos generales y cierre global |
| Agrupamiento | 07.NN Agrupamiento Preliminar {fórmula}.xlsx | Alcance, índices representantes, hijos, acumulados y porcentajes |
| Fórmula | 07.NN Formula Polinomica {fórmula}.xlsx | Alcance, monomios, factores, porcentajes, índices y expresión K |

Los libros conservan la hoja de informe (SP0 para globales y fórmulas, SP1 para el primer subpresupuesto) seguida de Hoja1 vacía. Respetan las posiciones, anchos, altos, fuentes, colores, alineaciones, bordes, formatos numéricos, espacios, membrete, márgenes, numeración y filas repetidas de cada modelo. Papel A4 vertical y escala del 95 %. Se adaptan las filas al contenido y se evitan cortes de texto.

## Qué debe respetar

- Conservar la exportación actual y los informes individuales. Exportar sin cambiar la obra, la revisión, sus fórmulas ni los archivos de referencia. Poder trabajar sin acceso a la carpeta de ejemplos.
- Usar los cálculos, moneda, redondeos, datos de obra y membretes de la revisión. Respetar el [pie de presupuesto](pie-presupuesto.md), sus alcances y las [decisiones de cálculo](../decisions.md). Mantener los importes de revisiones cerradas.
- Respetar el alcance guardado y el tratamiento de símbolos incompletos de la [fórmula polinómica](formula-polinomica.md). Las casillas de presupuesto solo eligen archivos. Nunca filtran los informes globales ni cambian el alcance de una fórmula.

## Cómo lo demuestra

Conservar capturas de la ventana y de las vistas de impresión, una comparación de propiedades por libro contra cada ejemplo y una conciliación de importes con PowerChost. Probar en una carpeta aislada con una y con varias filas de selección. Reabrir los libros exportados y verificar también las páginas posteriores de los análisis.

## Comportamiento

- Al abrir, todas las opciones disponibles están marcadas. Sin fórmulas, la segunda tabla queda vacía. Las acciones masivas afectan ambas tablas y las tres casillas globales. Cancelar o cerrar la ventana no escribe archivos. Cancelar el selector mantiene la ruta.
- Aceptar requiere una carpeta válida, selección y datos calculados. Mantener los bloqueos existentes por importes provisionales o recálculo pendiente. Si hay ediciones de fórmula pendientes, pedir que se resuelvan antes de exportar esa fórmula.
- Usar valores numéricos como en los ejemplos. Completar los listados con índice unificado, código, descripción, unidad, cantidad, precio y parcial. Aplicar el pie correspondiente y el monto real en letras donde aparezcan en la referencia.
- En el informe 06, insertar bajo gastos generales los títulos, subtotales y filas existentes. Incluir código, descripción, unidad, personas, tiempo, participación, cantidad, precio y parcial según corresponda. Conservar el estilo del modelo y cerrar con costo directo, costos indirectos y presupuesto total. Si hay pies individuales, distinguir los bloques por subpresupuesto y consolidar una sola vez. Si solo existe un porcentaje, mostrarlo con su importe sin inventar partidas.
- Ante nombres incompatibles con Windows, adaptar solo el nombre del archivo. Si hay archivos existentes o nombres repetidos, detener el lote antes de escribir e identificar el conflicto. Ante un fallo durante la escritura, distinguir los archivos creados de los pendientes. Al terminar, mostrar cantidad y destino.

## Criterios de aceptación

1. Con un subpresupuesto y una fórmula disponibles, seleccionar todo genera exactamente ocho archivos y ninguno empieza por 02. Metrados permanece inactivo.
2. Con dos subpresupuestos y dos fórmulas, seleccionar todo genera trece archivos. Elegir solo Insumos del segundo y Agrupamiento de la primera genera únicamente 05.02 y el agrupamiento 07.01.
3. Con selección vacía, destino inválido o conflicto previo se crean cero archivos. Cancelar conserva también el contenido previo de la carpeta.
4. Cada libro reproduce las propiedades de su modelo y los valores de la revisión. Los títulos de impresión se repiten hasta las filas 18, 10, 9, 9, 10, 8, 10 y 10, respectivamente, en el orden de la tabla. Los textos largos siguen legibles.
5. Con insumos compartidos, los dos informes individuales solo reflejan sus consumos y el total los consolida sin duplicar. El monto en letras corresponde al importe de su alcance.
6. Con el [ejemplo de gastos generales](../../ftd/gastos-generales.md), los fijos suman S/ 2 000 y los variables S/ 8 000. El cierre muestra S/ 100 000 directos, S/ 38 060 indirectos y S/ 138 060 de presupuesto. Sin detalle se conserva el importe calculado.
7. Al elegir solo una fórmula vinculada a dos subpresupuestos, el informe muestra ambos. Sin fórmulas disponibles se pueden exportar los demás informes.

## Puntos a clarificar

- **Suposición tomada** — Mantener el botón actual y añadir el asistente a su lado. Así se conserva el acceso al libro existente. La cabecera necesita espacio para ambos controles.
- **Suposición tomada** — Usar SP2, SP3 y sucesivas para otros subpresupuestos. La muestra solo contiene el primero.
- **Suposición tomada** — Los importes vacíos, los ceros de muestra y las filas ausentes no se copian como datos. Los listados y el detalle de gastos siguen las columnas disponibles y el estilo del ejemplo. Para las filas ausentes solo se puede verificar la coherencia con el resto del modelo.
- **Decisión diferida** — La planilla de metrados queda para otra entrega por indicación expresa del usuario.

## Clarificaciones

El 21 de diciembre de 2026 el usuario indicó que se conservara la distribución del formulario con el estilo de PowerChost y que se completara el desagregado siguiendo el mismo formato. La salida solicitada es Excel.
