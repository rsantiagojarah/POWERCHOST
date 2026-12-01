# Listado, reemplazo e importación de insumos en PowerCost 4.00

Revisión del 24 de noviembre de 2026 en la copia **0459**, subpresupuesto **01 Infraestructura**, grupo **Gr. Ppto 459**. Se abrieron y cerraron las ventanas de consulta sin grabar cambios.

## Listado desde el presupuesto

1. Seleccioné **03.05** y pulsé **Insumos** en la barra superior. Se abrió **Listado de Insumos**. La tabla muestra **IU**, **Id**, **Tp**, **Nombre Insumo**, **Unidad**, **Cantidad**, **Precio**, **Parcial**, **Activo**, **Servic.**, **Vinc.**, **Vinculado con Análisis** y **Det. Ocult.**. Encima de la tabla hay campos de búsqueda y una casilla **Utilizar búsqueda avanzada**, que estaba marcada.
2. La sección superior agrupaba insumos con precio en el presupuesto. **CAPATAZ** figuraba como **IU 47**, **Id 00006**, tipo **MO**, unidad **HH** y precio **S/ 31.85**. Su cantidad y parcial estaban en blanco. El análisis de 03.05 mostraba ese mismo insumo como **47-00006**.
3. Con una fila seleccionada, pulsé **Ctrl+Fin** y encontré la sección **Insumos en ESTE Grupo de Análisis**. Contenía **02-00019** (clavos), **05-00002** (agua), **17-04449** (bloqueta) y **30-00265** (cal), todos con el precio en blanco en el listado. El análisis **44198** de 03.05 mostraba esos cuatro precios como pendientes.
4. Cerré el listado y seleccioné **03.01**, cuyo análisis **44196** contiene únicamente operario, alambre y equipo de prueba. Volví a abrir **Insumos** y aparecieron los mismos cuatro registros al final. En esta prueba, la sección del grupo incluía insumos ajenos al análisis de la partida seleccionada. [Origen del análisis 44198](powercost-codigos-grupos.md)

## Reemplazar insumo

Seleccioné **CAPATAZ** en el listado y pulsé **Reemplazar Ins.**. La ventana abrió con el origen y su unidad **HH** ya cargados. El campo **Por este Otro Insumo** estaba vacío y ofrecía un desplegable y las opciones **Nuevo** y **Duplic.**. **Factor Conversión** venía en **1.00** y **También Eliminar Precio** estaba marcado.

La operación individual tiene un botón **Reemplazar**. Debajo hay una lista de sugerencias en bloque con casillas por fila, insumo de origen, destino y factor. El par de **AGUA [M3]** a **AGUA PUESTA EN OBRA [M3]** figuraba marcado, con factor **1**. La lista tiene su propio botón **Reemplazar Lista**. Cerré la ficha con su **X** sin ejecutar ninguna de las dos operaciones.

### Reemplazo individual confirmado en la copia 0460

Desde **Principal → Proyectos**, copié **0459** a **Carpeta Principal** y abrí **0460 → 01 Infraestructura**. Al recuperar la ventana principal, la lista todavía mostraba la selección anterior. Un segundo **Pegar** con la carpeta recordada creó **0461**. Esa copia quedó disponible para la prueba posterior.

En **0460**, seleccioné **03.03**. Desde **Insumos → Reemplazar Ins.**, cambié **OPERARIO (47-00007, HH)** por **OFICIAL (47-00008, HH)**. Seleccioné OFICIAL en el desplegable, ingresé factor **2** y dejé desmarcada **También Eliminar Precio**. El formulario mostró **2 HH = 1 HH**. Al pulsar **Reemplazar**, PowerCost pidió confirmar un cambio en todo el grupo de análisis de costos de ese presupuesto. Confirmé el reemplazo en **Gr. Ppto 460**.

PowerCost informó que completó el reemplazo y creó una copia de seguridad antes de aplicarlo. El listado siguió mostrando ambos precios, **S/ 28.95** para OPERARIO y **S/ 22.68** para OFICIAL. Al cerrar el listado, el panel del APU ya reflejaba la sustitución.

| APU y partidas verificadas | Antes, OPERARIO | Después, OFICIAL |
| --- | --- | --- |
| **44364**, compartido por **03.01** y **03.02** | Cuadrilla **1.000**, cantidad **2.0000 HH**, precio **S/ 28.95**, aporte **S/ 57.90** y total APU **S/ 123.14** | Cuadrilla **1.000**, cantidad **2.0000 HH**, precio **S/ 22.68**, aporte **S/ 45.36** y total APU **S/ 110.60** |
| **44365**, compartido por **03.03** y **03.05** | Cuadrilla **1.000**, cantidad **1.4545 HH**, precio **S/ 28.95**, aporte **S/ 42.11** y total provisional **S/ 99.91** | Cuadrilla **1.000**, cantidad **1.4545 HH**, precio **S/ 22.68**, aporte **S/ 32.99** y total provisional **S/ 90.34** |

El factor **2** dejó las cantidades y las cuadrillas iguales en los dos aportes de mano de obra con unidad **HH**. El cambio llegó a un APU distinto del seleccionado y conservó los identificadores de los análisis. En **44365**, el componente de herramientas manuales calculado al **5 % de mano de obra** pasó de **S/ 3.83** a **S/ 3.38**.

La tabla del presupuesto mantuvo sus precios anteriores hasta **Recalcular Todo (F5)**. Antes de ese paso, **03.01** y **03.02** seguían en **S/ 123.14** por unidad. **03.03** conservaba **S/ 128.22** en la tabla desde el vínculo de la prueba 0459, mientras su APU sumaba **S/ 99.91** antes del reemplazo y **S/ 90.34** después.

Tras el recálculo, **03.01** mostró metrado **6.00**, precio unitario **S/ 110.60** y parcial **S/ 663.60**. **03.02** mostró metrado **1.00** y parcial **S/ 110.60**. **03.03** mostró metrado **1.00** y parcial provisional **S/ 90.34**. **03.04** y **03.05** mostraron el precio provisional **S/ 90.34** con metrado pendiente. El recálculo avisó de precios faltantes. Los clavos, agua, bloqueta y cal ya figuraban sin precio en **44365** antes del reemplazo.

Salí a **Principal** y reabrí **0460**. El panel de los dos APU seguía mostrando OFICIAL y la tabla conservó los importes recalculados. Después consulté **0459**, donde **44196** y **44198** conservaron OPERARIO, sus cantidades y sus precios de **S/ 28.95**. [Códigos y grupos de la copia 0459](powercost-codigos-grupos.md)

### Material de cantidad fija y unidades distintas en 0461

Abrí la copia existente **0461 → 01 Infraestructura**, grupo **Gr. Ppto 461**. En **03.01**, el APU **44529** tenía **ALAMBRE NEGRO N°8 (02-00018)** como aporte de cantidad fija. En **Insumos → Reemplazar Ins.**, elegí como destino **ACERO LISO ESTRUCTURAL Ø1″, CORTADO SEGÚN PLANO (02-08644)**, que tenía precio registrado y estaba ausente en **44529**. Verifiqué que **También Eliminar Precio** estuviera desmarcada.

Ingresé factor **2**. El formulario mostró **2 M = 1 KG** y **1 M = 0.5 KG**. Para esta prueba se eligió una equivalencia artificial entre insumos distintos. PowerCost advirtió que cambiaría todo el grupo de análisis del presupuesto. Tras confirmar, informó que realizó el reemplazo y creó una copia de seguridad previamente. El listado siguió mostrando **S/ 5.08** por KG de alambre y **S/ 25.00** por M de acero.

| Aporte del APU **44529** | Unidad | Cantidad | Precio del insumo | Parcial del aporte | Precio del APU |
| --- | --- | --- | --- | --- | --- |
| Antes, **02-00018** | KG | 3.0000 | S/ 5.08 | S/ 15.24 | S/ 123.14 |
| Después, **02-08644** | M | 6.0000 | S/ 25.00 | S/ 150.00 | S/ 257.90 |

PowerCost multiplicó por **2** la cantidad de este aporte fijo al pasar de KG a M. Conservó el mismo APU en **03.01** y **03.02**. El análisis **44530**, que carecía del alambre, siguió mostrando su costo provisional de **S/ 99.91**.

Antes de recalcular, la tabla seguía mostrando **S/ 123.14** por unidad para **03.01** y **03.02**, aunque el panel del APU ya mostraba **S/ 257.90**. Tras **Recalcular Todo (F5)**, **03.01** conservó su metrado **6.00** y mostró un parcial de **S/ 1,547.40**. **03.02** conservó su metrado **1.00** y mostró un parcial de **S/ 257.90**. El recálculo volvió a advertir de los precios que ya faltaban en **44530**. Al salir a **Principal** y reabrir **0461**, verifiqué los **6.0000 M** de acero y los importes recalculados.

Antes de aplicar este reemplazo, la lista de sugerencias de **0461** ya mostraba **OPERARIO → OFICIAL** con factor **2**, como en la prueba **0460**. El APU **44529** de **0461** conservaba OPERARIO. En esta consulta la sugerencia se veía en otra copia y solo como propuesta.

### Material de cantidad fija con la misma unidad en 0461

En **0461 → 01 Infraestructura**, seleccioné **03.03** y comprobé que el APU **44530** tenía **CLAVOS CON CABEZA DE 3″ (02-00019)** con cantidad fija de **0.0200 KG** y precio pendiente. **ALAMBRE NEGRO N°8 (02-00018)** también usaba **KG**, tenía un precio de **S/ 5.08** y estaba ausente de ese análisis. Entré por **Insumos → Reemplazar Ins.** y elegí el alambre como destino.

El formulario aceptó el factor **2** y mostró **2 KG = 1 KG** y **1 KG = 0.5 KG**. Confirmé el reemplazo en **Gr. Ppto 461** con **También Eliminar Precio** desmarcada. PowerCost informó que hizo el reemplazo y creó una copia de seguridad previamente.

| Aporte del APU **44530** | Estado | Cantidad | Precio del insumo | Parcial del aporte | Precio provisional del APU |
| --- | --- | --- | --- | --- | --- |
| **02-00019** Clavos | Antes | 0.0200 KG | Pendiente | Pendiente | S/ 99.91 |
| **02-00018** Alambre | Después | 0.0400 KG | S/ 5.08 | S/ 0.20 | S/ 100.11 |

Los dos materiales de cantidad fija de **0461** se ajustaron por el factor, tanto con unidades distintas como con la misma unidad. En **0460**, los aportes de mano de obra por cuadrilla conservaron la cantidad y la cuadrilla. Los casos indican que la coincidencia de unidades, por sí sola, no explica la diferencia. Queda por probar el efecto del factor en una cuadrilla con unidades distintas.

El APU mostró **S/ 100.11** al cerrar **Insumos**. El precio de **03.03** en la tabla siguió en **S/ 99.91** hasta **Recalcular Todo (F5)**. Después mostró precio y parcial de **S/ 100.11** con metrado **1.00**. **03.04** y **03.05** mostraron el mismo precio unitario y conservaron el metrado pendiente. El aviso de recálculo seguía señalando precios faltantes, visibles en el APU para agua, bloqueta y cal. Al volver a **Principal** y reabrir **0461**, **03.03** conservó los **0.0400 KG** de alambre y su parcial de **S/ 100.11**.

Antes de ese F5, el Listado de Insumos conservaba **S/ 5.08** de precio para el alambre y mostraba cantidad y parcial en blanco. Tras F5 pasó a **0.04 KG** y **S/ 0.20** de parcial. Al final del listado, la sección del grupo mostró agua, bloqueta y cal. Los clavos dejaron de aparecer en esa sección.

### Destino presente en el mismo APU en 0461

En **0461 → 01 Infraestructura**, el APU **44530** de **03.03** mostraba 11 filas. **ARENA GRUESA (04-00029)** ocupaba la quinta fila y tenía **0.0560 M3** a **S/ 50.00**. En la sexta fila, **AGUA (05-00002)** tenía **0.0090 M3** y precio pendiente. Ambos eran aportes de cantidad fija.

Abrí **Insumos → Reemplazar Ins.** para AGUA. El formulario propuso **AGUA PUESTA EN OBRA**. Elegí **ARENA GRUESA** en el desplegable y mantuve el factor **1**. El formulario mostró **1 M3 = 1 M3** y la casilla **También Eliminar Precio** estaba desmarcada. PowerCost pidió la confirmación habitual de reemplazo en el grupo de esta obra y luego informó que hizo el reemplazo y creó una copia de seguridad previamente. Durante el flujo se usó una única confirmación de reemplazo.

| Aporte del APU **44530** | Cantidad anterior | Precio del insumo | Parcial anterior | Cantidad después del reemplazo | Parcial después |
| --- | --- | --- | --- | --- | --- |
| **04-00029** Arena gruesa | 0.0560 M3 | S/ 50.00 | S/ 2.80 | 0.0650 M3 | S/ 3.25 |
| **05-00002** Agua | 0.0090 M3 | Pendiente | Pendiente | Integrada en la fila de arena | Incluido en S/ 3.25 |

Al cerrar **Insumos** se veían 10 filas. PowerCost sumó **0.0090 M3** a los **0.0560 M3** de la arena. La fila de arena conservó la quinta posición y el precio de **S/ 50.00**. El mismo APU **44530** mostró ese resultado al seleccionar **03.05**. El APU **44529** de **03.01**, que carecía de AGUA, conservó sus tres aportes y su precio de **S/ 257.90**.

El APU **44530** pasó de **S/ 100.11** a **S/ 100.56** al cerrar el listado. La tabla del presupuesto se actualizó con **Recalcular Todo (F5)**. **03.03** mostró el metrado **1.00** y un parcial provisional de **S/ 100.56**. **03.04** y **03.05** mostraron el mismo precio unitario con metrados pendientes. La bloqueta y la cal continuaron con precios pendientes. Salí a **Principal**, reabrí **0461** y verifiqué la fila única de arena de **0.0650 M3**, el aporte de **S/ 3.25** y el parcial de **S/ 100.56** en **03.03**.

## Importar precios

**Insumos → Importar Precios** ofrece dos opciones, **Importar Precios desde otro Presupuesto** e **Importar Precios e Insumos desde MS Excel**. La primera toma los precios de un presupuesto de origen. La ficha de selección y el efecto de confirmar quedan por observar. [Prueba propuesta entre presupuestos](sdd/specs/importacion-precios-entre-presupuestos.md)

La captura `imp_excel.JPG`, compartida el 1 de diciembre, muestra que PowerCost explica el formato antes de pedir el archivo. Lee las columnas A a E desde la fila 2. La fila 1 puede contener encabezados y las demás columnas se ignoran.

| Columna | Contenido |
| --- | --- |
| A | Nombre del insumo |
| B | Unidad |
| C | Precio. Se deja en blanco cuando no se quiere importar un precio. |
| D | Tipo numérico. **1** es mano de obra, **2** es materiales y **3** es equipo. |
| E | Índice Unificado (IU), opcional |

**Aceptar** abre la selección del archivo. [Prueba propuesta para Excel](sdd/specs/importacion-insumos-excel.md)

## Pendiente de comprobar

- Qué subpresupuestos incluye el listado al calcular cantidades y parciales si la obra tiene más de uno. En **0461**, F5 actualizó el consolidado mostrado.
- Cómo aplica el reemplazo entre varios subpresupuestos y cómo actúa el factor en cuadrillas con unidades distintas.
- Qué precio elimina la casilla marcada y cómo reúne aportes de cuadrilla o con distinta forma de cálculo si el destino ya figura en el APU.
- Cómo cada importador identifica insumos y qué hace ante precios existentes o insumos repetidos. Para Excel, queda por observar los tipos de archivo admitidos y la selección de hoja.
- Qué cambios producen las acciones de activar, desactivar, convertir en servicio y vincular a un análisis.
