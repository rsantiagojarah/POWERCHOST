---
author: Ronald Jara
branch: main
status: done
---
# Presupuesto desagregado por partida

## Objetivo
Generar desde el asistente la hoja Presupuesto Desagregado del modelo del Escritorio, con la información de la revisión activa.

## Alcance
Una casilla global reúne las partidas de todos los subpresupuestos de la revisión activa en una sola hoja de datos. Conservar el detalle de mano de obra, material y equipo de las subpartidas, el pie de presupuesto y la presentación A4 vertical. La hoja auxiliar del modelo está vacía. Metrados se mantiene deshabilitado.

## Comprobaciones
- [x] Seleccionar el informe individual y en conjunto.
- [x] Cuadrar el costo por partida y los tres totales, incluidas subpartidas y redondeos.
- [x] Comparar el Excel con el formato de referencia y comprobar la salida de ejemplo.

## Evidencia
La casilla **Imprimir presupuesto desagregado por partida** genera un único archivo 08. Incluye todos los subpresupuestos en el orden de la obra, aunque se desmarquen sus informes individuales. Los gastos generales, la utilidad y el IGV se aplican una vez en el pie global. El informe 06 sigue dedicado a los gastos generales.

El modelo tiene una hoja SP1 con diez columnas y una hoja vacía. Se extrajeron los estilos sin copiar datos, rutas ni impresora del modelo. Se verificaron anchos, fuentes, bordes, márgenes, escala del 95 % y repetición de las filas 1 a 10. En Excel, la obra de ejemplo ocupó una página y 102 partidas de prueba ocuparon tres. Los códigos largos conservan la altura de 10,2 puntos.

El desagregado parte de los parciales calculados en cada análisis. Reparte el importe de cada subpartida en proporción al costo de sus componentes. Los céntimos pendientes se asignan a los rubros con mayor fracción. Así el detalle de cada fila suma su parcial. El resumen y los listados de insumos consolidan antes de redondear y pueden presentar diferencias por rubro.

En [Veredas y sardineles](../../../Ejemplos/Veredas%20y%20sardineles/08%20Presupuesto%20Desagregado%20por%20Partida.xlsx), la mano de obra suma S/ 75,824.00, los materiales S/ 90,736.00 y los equipos S/ 8,585.00. El costo directo es S/ 175,145.00. En [Alameda Las Flores](../../../Ejemplos/Alameda%20Las%20Flores/Asistente/08%20Presupuesto%20Desagregado%20por%20Partida.xlsx), las doce partidas suman S/ 173 318,50 de costo directo y el presupuesto total es S/ 242 294,63. La primera partida del segundo tramo es 02.01.01. Con dos subpresupuestos y dos fórmulas, la selección completa genera 15 libros al incluir el presupuesto consolidado.

## Ítems correlativos

Al activar la opción en la ficha, las revisiones en borrador numeran las raíces según el orden de los subpresupuestos. Cada descendiente toma el prefijo del padre. Al desactivarla, la numeración vuelve a comenzar en cada subpresupuesto. Las revisiones cerradas conservan sus códigos.

La prueba de escritorio reprodujo una obra con la opción marcada, la opción desactivada en la revisión, y dos subpresupuestos con la misma raíz. Tanto al exportar el informe 08 por separado como al seleccionar el lote completo, el Excel se abrió con ítems 01 y 02 y un solo total de 15,00. La prueba usó una base aislada.

## Siguiente paso
En el asistente, elegir una carpeta de destino y marcar **Imprimir presupuesto desagregado por partida**. Seleccionar todo incluye este informe.
