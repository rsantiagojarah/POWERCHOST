---
title: Paridad funcional de PowerChost con PowerCost 4.00
status: approved
date: 2026-11-24
---

# Paridad funcional con PowerCost 4.00

## Qué puede hacer el usuario

El usuario puede completar en PowerChost el trabajo de elaboración de presupuestos que realiza en PowerCost. Puede abrir o copiar una obra, estructurar un subpresupuesto, insertar partidas, vincular y duplicar análisis de precios unitarios (APU), asignar precios y sustentar metrados. Puede calcular el pie y la fórmula polinómica, programar en Microsoft Project y recuperar fechas para emitir el calendario valorizado en Excel.

## Qué resultado obtiene

La misma obra, con los mismos precios y datos de entrada, produce resultados comprobables frente a PowerCost. Los comandos que cambian catálogos, partidas, APU, precios o fechas tienen el alcance que se observe en la referencia.

| Flujo | Resultado que se puede comprobar | Evidencia y estado actual |
| --- | --- | --- |
| Abrir y copiar una obra | La copia conserva su estructura y los vínculos internos de partidas a APU. Los cambios en precios de la copia conservan los precios de la obra de origen. | El caso 0457 documenta la copia 0456 → 0457. PowerChost tiene una prueba de copia con precios independientes. |
| Buscar e insertar partidas | El buscador muestra código, grupo, descripción, unidad, rendimiento y vista previa del APU. Permite vincular, crear, editar, duplicar e insertar partidas individuales o seguidas. | PowerChost ya inserta, duplica y edita desde el buscador. La prueba 0459 documenta códigos y reutilización entre grupos. La administración de grupos generales y la búsqueda avanzada siguen pendientes. |
| Buscar e insertar insumos | El buscador muestra el IU de dos dígitos y el Id de cinco. El APU muestra el código compuesto. El usuario puede insertar más de un insumo sin cerrar el buscador. La cantidad y el parcial describen el uso consolidado del insumo. | La captura muestra 48 y 08682, con 16.00 HM a S/ 25.00 y S/ 400.00 de parcial. Las copias 0460 y 0461 documentan el reemplazo individual. Quedan casos por confirmar del consolidado, reemplazo en bloque, eliminación e importación de precios. |
| Completar metrados, precios y APU | Las partidas A y B comparten un APU. C tiene su propia copia. Los cambios de precio del mismo insumo llegan a los APU de las tres partidas. | En la copia 0457, 6.00, 1.00 y 1.00 de metrado dan S/ 738.84, S/ 123.14 y S/ 128.22. PowerChost reproduce los tres importes en su prueba de escritorio. |
| Aplicar pie, generar fórmula y exportar | Los cálculos usan el alcance que el usuario configura. Los importes exportados a Excel coinciden con el presupuesto y se conservan al reabrir. | Hay resultados exportables en PowerChost. Faltan casos comparables para los modos de pie, las exclusiones y una fórmula de referencia con varios monomios. |
| Programar y valorizar | Project recibe ítems, niveles y duraciones. Al obtener fechas, el calendario asigna los importes a los periodos y reconcilia con el total. | La copia 0456 produjo 140 días en cinco periodos y un total de S/ 3,579,480.50. PowerChost probó el intercambio con Project y la distribución de una partida. La comparación integral requiere las partidas y fechas de la copia. |

La falta de precio y la falta de cantidad también forman parte del resultado. El caso 0457 debe mostrar qué dato falta y producir S/ 241.76 de precio unitario provisional con los aportes disponibles.

## Qué debe respetar

- PowerChost conserva su estilo visual propio, con el presupuesto arriba y el panel de APU o metrados abajo.
- Se mantiene el monolito modular de escritorio para Windows y el límite habitual de 250 líneas por archivo.
- Microsoft Project gestiona las predecesoras. PowerChost conserva el metrado, el presupuesto y su relación con las tareas.
- Las pruebas con PowerCost usan copias de trabajo. Las pruebas de PowerChost usan sus propios presupuestos de prueba. Los datos ya guardados conservan sus vínculos al actualizar.

## Cómo se comprueba

1. Ejecutar primero el flujo de la copia 0457 para las dos ventanas. Revisar código visible, selección, vista previa y resultado al confirmar o cancelar. Anotar el estado final de las partidas, los APU y sus insumos.
2. Ingresar los datos comprobados en PowerChost y comparar importes, avisos y efectos en los vínculos. Reabrir el presupuesto guardado para confirmar la persistencia.
3. Repetir la comparación con una obra de referencia para el pie, la fórmula, los reportes y la programación. Comprobar el archivo de Excel y las fechas de Project si corresponden.
4. Registrar por flujo la versión de PowerCost, los pasos, las entradas y los resultados en ambos programas. Un control visible en una captura acredita que existe. Su comportamiento se acredita con los pasos y efectos observados.

## Fuera de alcance

- Reproducción exacta de la apariencia, los íconos o la marca de PowerCost.
- Compatibilidad con archivos propietarios sin un formato de intercambio acordado.
- Un editor de predecesoras propio mientras esa tarea se gestione en Project.

## Puntos por aclarar

- **Suposición tomada.** PowerCost 4.00 es la referencia funcional. Es la versión de las dos pruebas ya registradas.
- **Suposición tomada.** Las ventanas de partidas e insumos serán la primera entrega de paridad, por ser las que el usuario probó y señaló.
- **Decisión diferida.** Administración de grupos generales, búsqueda avanzada, impacto de las operaciones sobre el catálogo y comportamiento de **Calcular solo con el Parcial**. La asignación y reutilización de códigos se detallan en la [especificación de códigos y grupos](codigos-y-grupos-apu.md).
- **Decisión diferida.** La comparación integral del calendario espera datos completos de la copia 0456. Los importes de la partida ya observada siguen siendo una prueba independiente.

## Aprobación

El usuario aprobó comenzar por los buscadores de partidas e insumos y ratificó que el comportamiento debe coincidir con PowerCost. La [primera entrega](../plans/paridad-funcional-powercost.md) aplica las reglas verificadas en la copia 0457. Las operaciones cuyo alcance sigue sin observarse quedan pendientes de prueba.

## Referencias

- Capturas locales de los buscadores de análisis e insumos de PowerCost.
- [Prueba de la copia 0457](../../powercost-flujo-apu.md)
- [Observaciones de la copia 0456](../../powercost-observaciones.md)
- [Especificación del reemplazo individual](reemplazo-individual-insumos.md)
- [Comportamientos implementados en presupuesto y APU](../edicion-apu.md)
- [Arquitectura y pruebas de implementación](../../plan-implementacion.md)
