---
author: Ronald Jara
branch: main
status: implemented
---
# Ejemplo integral de la alameda Las Flores

## Objetivo
Ofrecer una obra editable que permita recorrer los módulos de PowerChost con los mismos datos de partida.

## Alcance
Dos tramos con metrados, análisis y subpartidas, gastos generales, fórmulas, programación y sus informes. Todos los precios y fechas son ilustrativos. La obra anterior se conserva.

## Comprobaciones
- [x] Abrir el ejecutable actualizado antes de crear la obra.
- [x] Validar la importación en una copia y comprobar los costos.
- [x] Generar los informes y contrastar sus totales.
- [x] Confirmar la obra y la programación en la aplicación.

## Evidencia
PowerChost abrió con cuatro obras. La importación en una copia de la base conservó las cuatro y agregó una quinta. En la aplicación se abrió la obra 0005 con las doce partidas programadas y la curva de horas-hombre hasta el 28 de febrero de 2027.

Se validaron 28 libros de Excel, incluidos los 15 del asistente. El informe 08 reúne las doce partidas de los dos tramos. El código de la primera partida del tramo B es 02.01.01. Cada partida del informe 08 suma su parcial entre mano de obra, materiales y equipos. Los totales de S/ 122 409,93 y S/ 119 884,70 suman los S/ 242 294,63 de R02. Las dos curvas S tienen gráfico y llegan al 100 %.

En la pantalla principal se aplicaba el pie global a cada tramo. La tabla ahora usa el pie de cada subpresupuesto mediante la misma función que el editor. Se verificaron las dos revisiones y los tres modos del pie, conservando los nueve análisis necesarios.

## Siguiente paso
Seguir la [guía de prueba](../../../Ejemplos/Alameda%20Las%20Flores/Guía%20de%20prueba.md) para comparar una nueva exportación con los libros de ejemplo.
