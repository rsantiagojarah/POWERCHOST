# Códigos y grupos de análisis en PowerCost 4.00

## Prueba del 24 de noviembre de 2026

En **Principal → Proyectos**, copié la obra **0458** con **Copiar → Pegar** en **Carpeta Principal**. PowerCost creó **0459** con el grupo **Gr. Ppto 459**. Abrí **01 Infraestructura** y realicé allí las operaciones de prueba. La partida A conservó M3, un metrado de 6.00 y S/ 123.14 de precio unitario. Su APU, el análisis de precios unitarios, pasó del código **44031** en 0458 al **44196** en 0459. [Prueba de la obra 0458](ftd/unidad-apu-vinculado-powercost.md)

| Acción | Resultado observado |
| --- | --- |
| En la partida **03.03**, abrí **Vincular Análisis** y pulsé **Ctrl+1**. Seleccioné el APU **34735** del grupo **Colegios** y acepté. | El panel inferior mostró el nuevo APU **44198** de **Gr. Ppto 459**. La partida conservó su descripción, M2 y metrado 1.00. |
| Volví a vincular **34735** en **03.03**. | El panel inferior siguió mostrando **44198**. |
| Desde **Insert. Partida**, seleccioné **34735** y pulsé **Duplicar**. Ingresé `PC459-DUP` como código propio y acepté la ficha. | La ficha indicó **Gr. Ppto 459** y **Código Análisis (Auto)**. El buscador seleccionó **44199**, con M2, rendimiento 5.5000 y vista previa de S/ 99.91. |
| Abrí **Editar Datos** para **44199** y grabé una descripción nueva. | El análisis conservó **44199** y el código propio `PC459-DUP`. El buscador mostró `PC459-DUP\|PRUEBA DUPLICAR COLEGIOS 0459`. |
| Pulsé **Nuevo**, escribí **PRUEBA ALTA APU 0459**, elegí M2 y acepté la ficha con el código propio vacío. Cancelé el buscador. | El presupuesto conservó sus filas. Al volver al buscador, el código **44200** seguía disponible en **Gr. Ppto 459**, con rendimiento 1.0000 y sin insumos. |
| Inserté **44200** como **03.04** y luego vinculé esa partida a **34735** de **Colegios**. | **03.04** adoptó el mismo **44198** que **03.03**. Conservó su descripción y el metrado pendiente. |
| Desde **Insert. Partida**, elegí directamente **34735** de **Colegios**. | La nueva **03.05** tomó la descripción de origen, M2 y metrado pendiente. Su APU fue **44198**. |

Antes de **Recalcular Todo**, **03.03** conservaba el precio unitario anterior de S/ 128.22 en el presupuesto. La vista previa del análisis sumó S/ 99.91 con los aportes disponibles y mostró algunos insumos con precio pendiente. La prueba terminó antes de ejecutar el recálculo.

Las consultas posteriores al grupo **Colegios** seguían mostrando el **34735** con su grupo, descripción y vista previa originales. La prueba repitió la selección del mismo análisis en dos partidas y en una inserción directa. Queda por comprobar qué ocurre si el análisis externo cambia entre dos selecciones, si se elimina una copia local y cómo se asignan códigos al trabajar en dos obras a la vez. Los números registrados pertenecen a esta instalación de PowerCost.

La reapertura del buscador confirmó que el alta se conserva al cancelar la inserción. La prueba no incluyó cerrar PowerCost. [Especificación propuesta para PowerChost](sdd/specs/codigos-y-grupos-apu.md)
