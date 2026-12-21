---
title: Programación de obra
status: approved
branch: main
---
# Programación integral

El usuario especificó y autorizó implementar en main tras el commit previo 65cc1a1. Referencias de PowerCost 0517 y 0523, diez capturas y observaciones del usuario.

## Problema y por qué importa
La planificación de tiempos debe partir del metrado y del rendimiento ya aprobados. Duplicar a mano el listado de partidas para Project dificulta detectar cambios y verificar el avance por períodos.

## Objetivos
Calcular tiempos por partida, vincular el presupuesto con Microsoft Project y comparar los calendarios y curvas de avance programado usando los mismos datos de la obra.

## Fuera de alcance
Registrar ejecución real, reprogramar avances o modificar automáticamente los precios, el metrado, la estructura o los análisis de precios unitarios.

## Usuarios y contexto
El responsable de preparar el presupuesto en Windows necesita revisar cuadrillas, intercambiar fechas con Project y entregar informes de tiempos, importes, recursos y horas-hombre.

## Comportamiento
La grilla permite cambiar Nc y mantiene separada la duración de Project. La lectura de fechas requiere revisar y confirmar. El cambio de tiempos invalida el uso de fechas anteriores en los informes. Cada presentación identifica su unidad y sus cortes.

## Coste de no construirlo
La preparación manual de calendarios obliga a conciliar importes y recursos en varios archivos y puede dejar fechas desactualizadas al variar las cuadrillas.

## Criterios de aceptación
- AC1. Cabecera de obra, impresión y Excel arriba, acciones de Project, configuración, curvas y cinco calendarios a la izquierda, resumen y grilla jerárquica. Item, Partida, Und, Metrado, Rend., Tu, Nc, Dur, Inicio, Fin y Dur Project. Mantener la interfaz de POWERCHOST.
- AC2. Con 2 y rendimiento 0.038, Tu 52.6316 y Nc 1, 2, 3 producen Dur 53, 27, 18. Mostrar datos inválidos. No modificar APU, metrados ni estructura al programar.
- AC3. Exportar la jerarquía, actualizar el documento vinculado y obtener fechas por identidad. Rechazar identificadores faltantes, extraños y duplicados. Revisar discrepancias antes de reemplazar fechas. Dur del cartel permanece 2 incluso al importar 3. No eliminar relaciones en Project. Conservar resumen anterior explícitamente marcado al cambiar Nc. Nunca inventar fechas.
- AC4. Configurar períodos teóricos de N días, fin de mes, día fijo mensual, día fijo y fin de mes, día semanal o cortes exclusivos, adiciones personalizadas y su desactivación. Filtrar tres tipos de insumo y configurar barras. Validar y persistir, cancelar sin mutar.
- AC5. Calendarios valorizado con pie, HH, importes y cantidades físicas por recurso y mixto con recursos bajo partidas. En 70 días cortes 30/30/10. El parcial de 32129.56 con pesos 25/26/2 arroja 15155.45, 15761.67 y 1212.44. Evitar pérdida de centavos y doble conteo. Conservar fechas reales, feriados y fracciones mediante tiempos importados.
- AC6. Curvas S valorizada y HH, inicio cero, acumulado por corte hasta 100 % si hay base, tabla, presentaciones con referencia de corte, alta, edición, orden, eliminación y comparación de series. La presentación programada de 30 días se distingue de cierres mensuales. Imprimir y exportar los mismos datos con referencia de obra.
- AC7. Persistencia local por presupuesto, reapertura, compatibilidad anterior, sin cambiar datos del usuario en pruebas.

- AC8. Al exportar, aplicar por defecto la vista de Gantt del MPP de referencia, con su tabla, escalas, calendario, estilos de barras y tipografía por nivel. Contrastar los datos contra el XML. El presupuesto aporta las descripciones, códigos, parciales, moneda y jornada. Los archivos de referencia solo se utilizan durante el desarrollo.

## Puntos que siguen abiertos
Queda contrastar el comportamiento de calendarios de recursos y restricciones especiales en Microsoft Project, el redondeo interno de PowerCost y la distribución de pies complejos en casos adicionales.

La regla de trabajo es redondear hacia arriba el cociente exacto para Dur y usar minutos laborables para prorratear. Se verifica contra casos concretos sin afirmar equivalencia general con PowerCost. Excluidos el seguimiento ejecutado y reprogramado, servidores de red, cambios al cortafuegos, publicación y automatizaciones programadas.
