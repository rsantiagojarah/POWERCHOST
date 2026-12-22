---
author: Ronald Jara
branch: main
status: done
---
# Ejemplo de veredas y sardineles

## Objetivo
Mostrar cómo se reutiliza una subpartida en dos análisis de precios unitarios y cómo se calcula el gasto general a partir del detalle.

## Alcance
Una obra independiente con cantidades y precios ilustrativos, un archivo de intercambio y los Excel generados por PowerChost. Se conservan las obras previas.

## Comprobaciones
- [x] Importar la obra con subpartidas y comprobar los importes.
- [x] Verificar en Excel los dos usos del concreto, los gastos fijos y variables y el total.
- [x] Dejar la obra disponible en PowerChost.
- [x] Añadir la fórmula del subpresupuesto Obras urbanas y comprobar su cálculo, los dos Excel y la reapertura.

## Evidencia
PowerChost confirmó la importación de la obra 0004. El listado pasó de tres a cuatro obras. El presupuesto abierto muestra seis partidas y un costo directo de S/ 175,145.00. La partida 03.02 muestra preparación de concreto, encofrado y curado.

El Excel de análisis muestra 0,10 m³ de concreto por m² de vereda y 0,06 m³ por metro de sardinel. Los metrados de 1 500 m² y 1 000 m dan 210 m³ en total. El desagregado muestra S/ 4,350.00 de gastos fijos y S/ 19,000.00 de variables para dos meses. El presupuesto de S/ 244,557.66 coincide con la aplicación.

La fórmula 01 toma S/ 207,252.25 antes del IGV. Se usaron los índices de los insumos de ejemplo. El índice 39 agrupa agua, gastos generales y utilidad. Los clavos del índice 02 se agruparon con la madera del 43 por su uso en el encofrado. Los factores de mano de obra, cemento, agregados, madera y equipos, e índice 39 suman 1,000. Se comprobaron en el motor de cálculo, en los informes 07.01 y al reimportar la obra en una base temporal. La aplicación mostró la fórmula guardada con el mismo total.

## Siguiente paso
Consultar en la obra 0004 la fórmula 01 y el agrupamiento de sus nueve índices. El ejemplo no incluye series mensuales para calcular un reajuste.
