---
author: Ronald Jara
branch: main
status: done
---
# Presupuesto desagregado por partida

## Objetivo
Generar desde el asistente la hoja Presupuesto Desagregado del modelo del Escritorio, con la información de la revisión activa.

## Alcance
Una selección por subpresupuesto. Conservar el detalle de mano de obra, material y equipo de las subpartidas, el pie de presupuesto y la presentación A4 vertical. La hoja auxiliar del modelo está vacía. Metrados se mantiene deshabilitado.

## Comprobaciones
- [x] Seleccionar el informe individual y en conjunto.
- [x] Cuadrar el costo por partida y los tres totales, incluidas subpartidas y redondeos.
- [x] Comparar el Excel con el formato de referencia y comprobar la salida de ejemplo.

## Evidencia
En el asistente, la columna **Desagregado** está entre Presupuesto y Análisis. La numeración 08.01, 08.02 y siguientes conserva la posición de cada subpresupuesto. El informe 06 sigue dedicado a los gastos generales.

El modelo tiene una hoja SP1 con diez columnas y una hoja vacía. Se extrajeron los estilos sin copiar datos, rutas ni impresora del modelo. Se verificaron anchos, fuentes, bordes, márgenes, escala del 95 % y repetición de las filas 1 a 10. En Excel, la obra de ejemplo ocupó una página y 102 partidas de prueba ocuparon tres. Los códigos largos conservan la altura de 10,2 puntos.

El desagregado parte de los parciales calculados en cada análisis. Reparte el importe de cada subpartida en proporción al costo de sus componentes. Los céntimos pendientes se asignan a los rubros con mayor fracción. Así el detalle de cada fila suma su parcial. El resumen y los listados de insumos consolidan antes de redondear y pueden presentar diferencias por rubro.

En [Veredas y sardineles](../../../Ejemplos/Veredas%20y%20sardineles/08.01%20Presupuesto%20Desagregado%20Obras%20urbanas.xlsx), la mano de obra suma S/ 75,824.00, los materiales S/ 90,736.00 y los equipos S/ 8,585.00. El costo directo es S/ 175,145.00. La prueba de escritorio exportó el segundo subpresupuesto por separado y el lote completo de 15 libros para dos subpresupuestos y dos fórmulas. Pasaron 225 pruebas de Rust y se omitieron dos.

## Siguiente paso
En el asistente, elegir una carpeta de destino y marcar Desagregado en la fila deseada. Seleccionar todo incluye este informe.
