---
author: Carmen
status: in-progress
---

# Cambiar la unidad de un APU vinculado en PowerCost

## Intención

Determinar qué hace **Editar Datos** al guardar otra unidad en un análisis de precios unitarios (APU) que varias partidas usan.

## Alcance

Prueba realizada el 24 de noviembre de 2026 en PowerCost 4.00. Se usó la copia 0458 de la obra 0457, subpresupuesto 01 Infraestructura. Las partidas de referencia son A y B, vinculadas al mismo APU, y C, que usa un duplicado.

## Comprobaciones

- [x] Crear la copia y registrar los códigos de APU, unidades, metrados y parciales de A, B y C.
- [x] Cambiar M2 a M3 en **Editar Datos** del APU que A y B comparten y registrar cualquier aviso.
- [x] Verificar las tres partidas después de aceptar y después de **Recalcular Todo**.
- [x] Reabrir el subpresupuesto de prueba para confirmar los cambios guardados y comprobar el caso de referencia.

## Evidencia

### Copia de la obra

En **Principal → Proyectos**, seleccioné 0457 y usé **Copiar → Pegar → Carpeta Principal → Aceptar**. PowerCost creó 0458 y asignó **Gr. Ppto 458**. Los análisis de la copia recibieron códigos nuevos. A y B compartían el **44031** y C usaba el **44032**. La obra de origen 0457 usaba 43865 y 43867. [Caso de referencia](../powercost-flujo-apu.md)

### Guardar la unidad

1. En 0458, abrí **Insert. Partida**, filtré por código **44031** y pulsé **Editar Datos**.
2. Desde la lupa **Unidad**, seleccioné **M3 · Metro cúbico** y confirmé la ficha con **Aceptar**. La ficha cerró sin un aviso adicional. El buscador limpió el filtro de código, seleccionó el mismo análisis y mostró **M3** con el mismo código, rendimiento 4.0000 y precio unitario S/ 123.14.
3. Cerré el buscador con **Cancelar**. La edición del análisis persistió. Al seleccionar A, el encabezado del APU ya decía **M3**, mientras que las filas de A y B todavía mostraban **M2** en la grilla del presupuesto.
4. Ejecuté **Recalcular Todo**. La grilla de A y B pasó a **M3** y mantuvo sus cantidades y precios. C conservó su unidad M2. La planilla de A siguió mostrando largo 3.00, ancho 2.00, alto vacío y metrado 6.00.

| Partida | APU en 0458 | Unidad de partida al cerrar el buscador | Unidad después de recalcular | Metrado | Precio unitario (S/) | Parcial (S/) |
| --- | ---: | --- | --- | ---: | ---: | ---: |
| 03.01 A | 44031 | M2 | M3 | 6.00 | 123.14 | 738.84 |
| 03.02 B | 44031 | M2 | M3 | 1.00 | 123.14 | 123.14 |
| 03.03 C | 44032 | M2 | M2 | 1.00 | 128.22 | 128.22 |

El título de las tres partidas mantuvo **S/ 990.20**. El resumen del presupuesto mantuvo **S/ 2,593,689.39** de costo directo y **S/ 3,580,847.58** en total. La unidad se actualizó sin convertir numéricamente el metrado de área a volumen.

### Reapertura y control del origen

Volví a **Principal**, reabrí **01 Infraestructura** de 0458 y comprobé las unidades M3, M3 y M2 junto con los mismos metrados y parciales. Después abrí 0457 y comprobé que las tres partidas seguían en M2 con sus importes de referencia.

## Siguiente paso

La prueba de escritorio de PowerChost reprodujo esta secuencia con un presupuesto de prueba en SQLite. Se verificaron los dos comandos de recálculo y la conservación de los metrados, la planilla, los precios y los vínculos. [Verificación en PowerChost](../sdd/plans/paridad-funcional-powercost.md#verificación)
