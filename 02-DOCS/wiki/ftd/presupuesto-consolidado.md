---
branch: main
status: done
---
# Presupuesto consolidado

## Objetivo
Imprimir todos los subpresupuestos de una revisión en una sola hoja Excel con el formato de los presupuestos individuales.

## Alcance
La casilla **Imprimir presupuesto consolidado** crea el archivo 03. Funciona de manera independiente de las casillas de la columna Presupuesto y del informe 08. Cada tramo conserva sus códigos, títulos, partidas e importes. El pie de la revisión se imprime una vez al final, con los mismos importes que el resumen.

## Comprobaciones
- [x] Exportar solo el consolidado y verificar una única hoja.
- [x] Exportar también los presupuestos individuales y el desagregado por partida.
- [x] Comparar las filas, el orden, la altura, la configuración A4 vertical y los totales con los demás informes.

## Evidencia
El asistente de escritorio generó un libro al elegir solo el consolidado y 15 al seleccionar todos los informes de dos subpresupuestos y dos fórmulas. En [Alameda Las Flores](../../../Ejemplos/Alameda%20Las%20Flores/Asistente/03%20Presupuesto%20Consolidado.xlsx) se comprobaron doce partidas, un costo directo de S/ 173 318,50 y un total de S/ 242 294,63. Este total coincide con el resumen, el listado total de insumos y los informes 06 y 08.

## Siguiente paso
En el asistente, elegir una carpeta y marcar **Imprimir presupuesto consolidado**. Para obtener también los archivos separados, marcar Presupuesto en las filas deseadas.
