# Flujo de presupuesto y APU en PowerCost Presupuestos 4.00

Prueba del 24 de noviembre de 2026 para implementar el flujo en PowerChost.

## Obra de referencia y copia

En **Principal → Proyectos**, seleccioné la obra **0456** y pulsé **Copiar → Pegar** en el lateral derecho de Proyectos. En el selector de carpeta elegí **Carpeta Principal → Aceptar**. PowerCost creó la obra **0457**. En **Editar Datos** la identifiqué como **PRUEBA POWERCHOST - COPIA DE OBRA 0456**. Su grupo para análisis era **Gr. Ppto 457**, su moneda era soles y su jornada laboral era de **8 horas**. Abrí **01 Infraestructura** con doble clic en la lista de subpresupuestos de la copia.

Todas las partidas, metrados, análisis y precios de prueba se editaron desde 0457. El equipo de prueba se dio de alta como recurso nuevo desde esa copia. PowerCost indica en **Leer Advertencia** que el catálogo de recursos es compartido entre proyectos. Al terminar, en la lista de proyectos verifiqué que 0456 conservaba el costo directo de **S/ 2,592,699.19** y el total de **S/ 3,579,480.50** registrados antes de la prueba. Captura de la verificación (archivo local `powercost-flujo-apu/19-obra-original-verificada.jpg`).

## 1. Partidas y metrados

### Insertar el título y la partida

1. Con el presupuesto de la copia activo, pulsé **Ctrl+Fin** y después **Insertar Título** en el lateral izquierdo. Se abrió **Buscador de Títulos**, con filtros **Código** y **Descripción**, y opciones **Nuevo**, **Duplicar**, **Aceptar** e **Insertar Antes De…**.
2. Elegí el título existente **01010 MOVIMIENTO DE TIERRAS** y pulsé **Aceptar**. PowerCost lo insertó como título **03** en el punto de inserción actual y mostró debajo la indicación para insertar el ítem **03.01**. La numeración la asignó PowerCost. Aunque **Ctrl+Fin** desplazó la vista hacia las últimas filas, el título quedó en el punto de inserción y se vio entre 02 y 04.
3. Con el título seleccionado, pulsé **Insert. Partida → Nuevo** en el **Buscador de Análisis de Costos**. En **Descripción del Análisis** ingresé **PRUEBA POWERCHOST APU A**. En la lupa de **Unidad** tecleé **M** en el filtro de código y di doble clic en **M2 METRO CUADRADO**. Dejé vacío **Código Propio (opc)**. El formulario mostró **Gr. Ppto 457** y **Código Análisis (Auto)**.
4. Pulsé **Aceptar** en el formulario y **Aceptar** en el buscador, donde ya estaba seleccionado el análisis recién creado **43865**. La grilla mostró **03.01**, unidad **M2** y metrado **???**. Abajo, el APU estaba vacío, con rendimiento **1.0000** y jornada **8**. Captura del APU vacío (archivo local `powercost-flujo-apu/02-accion-insertar-insumo.jpg`).
5. Di doble clic en **Metrado** de 03.01, escribí **2.50** y pulsé **Enter**. La celda pasó de **???** a **2.50**.

### Llevar el total de la planilla al presupuesto

1. Con 03.01 seleccionada, pulsé **Planilla de Metrados** en la barra superior y luego **Pll. Metrado Normal** en el panel inferior. También aparecía **Pll. Metrado Acero**.
2. La planilla normal ofreció **Id, Descripción, N Estr, N Elem, Area, Largo, Ancho, Alto** y **Parcial**. En la primera fila di doble clic en **Largo**, escribí **3** y guardé. Después di doble clic en **Ancho**, escribí **2** y pulsé **Enter**. Dejé los demás factores vacíos. Para Largo probé **Tab**, que abrió una confirmación de guardado. Pulsé **Sí** y PowerCost indicó que **Enter** guarda directamente.
3. **Parcial** y **Metrado Total (MT)** quedaron en **6.00**. La grilla superior siguió en **2.50**, incluso después de cerrar la planilla. Con una planilla creada, el doble clic en **Metrado** reabrió esa planilla en una ventana.
4. Pulsé **Recalcular Todo**. El **Metrado** de 03.01 pasó a **6.00**. Ese primer recálculo también reportó **«Existen Análisis de Costos Sin Contenido»** por el APU recién creado. El metrado se actualizó de todos modos. Captura de la planilla y el presupuesto con 6.00 (archivo local `powercost-flujo-apu/09-planilla-y-presupuesto.jpg`).

## 2. Ingresar insumos al APU

### Insumo existente

1. Seleccioné **03.01** arriba. Hay dos entradas comprobadas. Con el panel visible, hice clic dentro de **Análisis de Costos** y pulsé **Inser. Insumo** en el lateral izquierdo inferior. Desde el presupuesto también pude dar doble clic en **Precio [S/]**, que abre el APU en una ventana, y pulsar **Inser. Insumo** allí. Acción en el panel inferior (archivo local `powercost-flujo-apu/20-accion-insertar-en-panel-inferior.jpg`).
2. Se abrió **Insertar Insumo**, una ventana con filtros en la cabecera, una grilla de recursos y **Vista Previa - Análisis de Costos** debajo. Hice clic en **02-00018 ALAMBRE NEGRO N°8** (MT, KG) y luego en el botón inferior **Insertar Insumo**. Se agregó una fila al APU con precio **S/ 5.08**, cantidad **???** y parcial vacío. La ventana quedó abierta. En la misma ventana seleccioné **47-00007 OPERARIO** (MO, HH) y volví a pulsar **Insertar Insumo**. Operario entró con **S/ 28.95** y cuadrilla **???**.

Buscador después de pulsar Insertar Insumo. El alambre aparece en la vista previa con cantidad pendiente. (archivo local `powercost-flujo-apu/04-insumo-insertado.jpg`)

### Insumo nuevo

1. En la misma ventana **Insertar Insumo**, pulsé **Nuevo** a la izquierda. El botón mostraba **Ctrl+N**. Se abrió el formulario **Datos del Insumo** con **Código (Auto)**, **Producto**, **Unidad**, **Tipo**, **Ind. Unificado**, **Calcular solo con el Parcial**, **Grupo/Categoría (opcional)** y **Prioridad para Ordenar**. Captura del formulario (archivo local `powercost-flujo-apu/05-formulario-nuevo-insumo.jpg`).
2. Escribí **EQUIPO PRUEBA POWERCHOST 0457** en **Producto**. En la lupa de **Unidad**, tecleé **H** y di doble clic en **HM HORA MAQUINA**. En **Tipo** elegí **3 - Equipo**. Las otras opciones visibles eran **1 - Mano de Obra** y **2 - Material**. En la lupa de **Ind. Unificado**, pulsé el filtro **Código**, tecleé **4** y di doble clic en **48 MAQUINARIA Y EQUIPO DE CONSTRUCCIÓN LIVIANO**. Dejé **Calcular solo con el Parcial** desmarcado y **Grupo/Categoría** en **Sin Asignar**.
3. Pulsé **Aceptar**. PowerCost asignó **48-08682**, seleccionó el nuevo recurso en el buscador y lo agregó al APU en la vista previa en ese mismo paso. La cuadrilla y el precio quedaron como **???**. Pulsé **Cerrar** para seguir editando el análisis. Captura del alta y de la fila agregada (archivo local `powercost-flujo-apu/06-equipo-nuevo-sin-precio.jpg`).

### Campos que se editan en el análisis

| Dato | Ubicación y acción comprobada |
| --- | --- |
| Cantidad del material | Doble clic en **Cantidad** de la fila, escribir el aporte y pulsar **Enter**. |
| Cuadrilla de mano de obra y equipo | Doble clic en **Cuadrilla**, escribir el valor y pulsar **Enter**. PowerCost calcula **Cantidad**. |
| Precio del recurso | Doble clic en **Precio [S/]** de la fila, escribir el importe y pulsar **Enter**. Para reemplazar un valor, **Inicio → Mayús+Fin** selecciona el contenido antes de escribir. Si se escribe con el cursor dentro del número, se pueden insertar dígitos en el valor anterior. |
| Rendimiento | En el panel inferior activo, clic en el valor de **Rendimiento**, escribir el valor seleccionado de reemplazo y pulsar **Enter**. La cabecera muestra **Ctrl+R** junto al rótulo y **Jorn.** a su derecha. |

## 3. Cálculo, actualización de precios e insumo sin precio

Con **Rendimiento = 1.0000** y **Jorn. = 8**, ingresé **Cantidad = 2** para alambre, **Cuadrilla = 1** para Operario y **Cuadrilla = 1** para el equipo. El APU calculó **8.0000 HH** y **8.0000 HM**. El alambre aportó **S/ 10.16** y Operario **S/ 231.60**. El equipo se pudo guardar y mostró **???** en rojo en **Precio** y un guion en **Parcial**. El resumen de equipo quedó con un guion y el total del APU fue **S/ 241.76**. Captura del APU con equipo sin precio (archivo local `powercost-flujo-apu/07-apu-equipo-sin-precio.jpg`).

Al cerrar el APU, el precio de 03.01 seguía con un guion. Pulsé **Recalcular Todo**. La grilla superior mostró precio **S/ 241.76** en rojo, una X de error y parcial **S/ 1,450.56** con metrado **6.00**. El proceso mostró **«Faltan Ingresar Precios de Insumos en alguno de los Análisis»** y **«Finalizado con errores...»**, aunque incorporó al presupuesto lo que sí tenía precio. Captura del recálculo con precio faltante (archivo local `powercost-flujo-apu/08-recalculo-sin-precio.jpg`).

Después ingresé **S/ 10.00** en **Precio [S/]** del equipo. Su parcial subió a **S/ 80.00** y el APU a **S/ 321.76**. Cambié el rendimiento a **4.0000** en la cabecera inferior. Las cantidades de Operario y equipo pasaron de **8.0000** a **2.0000**, y el alambre conservó **2.0000**. El total del APU quedó en **S/ 88.06**.

| Tipo e insumo | Unidad | Cuadrilla | Cantidad con rendimiento 4 | Precio antes → después (S/) | Parcial antes → después (S/) |
| --- | --- | ---: | ---: | ---: | ---: |
| MO · 47-00007 Operario | HH | 1.000 | 2.0000 | 28.95 | 57.90 |
| MT · 02-00018 Alambre negro N°8 | KG | — | 2.0000 | 5.08 | 10.16 |
| EQ · 48-08682 Equipo prueba | HM | 1.000 | 2.0000 | 10.00 → 20.00 | 20.00 → 40.00 |
| **Total del APU** | | | | | **88.06 → 108.06** |

Tras cambiar el precio del equipo a **S/ 20.00** y confirmar con **Enter**, el cálculo del APU inferior cambió de inmediato. Arriba aún figuraban el precio anterior de **S/ 241.76**, el parcial de **S/ 1,450.56** y la marca de error. Después de **Recalcular Todo**, la fila mostró **S/ 108.06 × 6.00 = S/ 648.36** y desapareció el error. Antes del recálculo (archivo local `powercost-flujo-apu/10-precio-antes-del-recalculo.jpg`) · Después del recálculo (archivo local `powercost-flujo-apu/11-precio-recalculado.jpg`).

En los valores probados, la cantidad de HH y HM siguió **cuadrilla × jornada ÷ rendimiento**. El parcial de cada fila con precio siguió **cantidad × precio**, y el precio unitario de la partida salió de la suma de parciales del APU. Se comprobó también **F5** como acceso a **Recalcular Todo**.

## 4. Vincular y duplicar APU

### Compartir un análisis entre dos partidas

1. Seleccioné 03.01 e inserté otra partida con **Insert. Partida → Nuevo**. En el formulario ingresé **PRUEBA POWERCHOST APU B**, unidad **M2**, código propio vacío. Pulsé **Aceptar** en el formulario y en el buscador. PowerCost creó **03.02**, inicialmente con el APU **43866**. Le ingresé metrado directo **1.00**.
2. Con **03.02** seleccionada arriba, pulsé **Vincular Analisis** en el lateral izquierdo del presupuesto. En **Buscador de Análisis de Costos**, hice clic en el filtro **Código**, tecleé **43865**, comprobé la fila de **PRUEBA POWERCHOST APU A** y pulsé **Aceptar**.
3. La grilla conservó el nombre de B y su metrado de **1.00**. El encabezado inferior cambió a **cod:43865**, el mismo de A, y mostró sus tres insumos y el rendimiento **4.0000**. Captura de B con el APU de A (archivo local `powercost-flujo-apu/12-partida-b-vinculada.jpg`).
4. Desde B di doble clic en **Cantidad** del alambre, seleccioné el valor con **Inicio → Mayús+Fin**, escribí **3** y pulsé **Enter**. El parcial del alambre pasó de **S/ 10.16** a **S/ 15.24** y el APU de **S/ 108.06** a **S/ 113.14**. Seleccioné A y vi la misma cantidad **3.0000** y el mismo total. Tras **Recalcular Todo**, ambas partidas quedaron con precio **S/ 113.14**. Sus parciales fueron **S/ 678.84** en A y **S/ 113.14** en B, según su metrado. Captura del APU compartido recalculado (archivo local `powercost-flujo-apu/13-apu-compartido-recalculado.jpg`).

### Duplicar y editar por separado

1. Con 03.02 seleccionada, pulsé **Insert. Partida**. El buscador conservaba el filtro por código **43865**. Con esa fila seleccionada, pulsé **Duplicar** en el lateral izquierdo. El botón mostraba **Ctrl+D**.
2. **Descripción del Análisis** abrió con la descripción y unidad del origen, **Gr. Ppto 457** y **Código Análisis (Auto)**. Reemplacé la descripción por **PRUEBA POWERCHOST APU C DUPLICADO**, dejé **M2** y pulsé **Aceptar**. El buscador seleccionó el nuevo **43867**. Su vista previa conservó los tres insumos, el rendimiento **4.0000**, el alambre en **3.0000** y el total de **S/ 113.14**. Captura del código nuevo y la vista previa (archivo local `powercost-flujo-apu/14-apu-duplicado.jpg`).
3. Pulsé **Aceptar** para insertar **03.03** y le ingresé metrado directo **1.00**. En el APU inferior de C cambié **Cantidad** de alambre de **3** a **4** y pulsé **Enter**. C quedó en **S/ 118.22** y A/B siguieron en **S/ 113.14**, con alambre en **3.0000**. Confirmé los tres precios en la grilla después del recálculo. Captura de la edición independiente (archivo local `powercost-flujo-apu/15-duplicado-editado-independiente.jpg`).
4. Desde C cambié **Precio [S/]** del equipo **48-08682** de **20.00** a **25.00**. Al volver a A, su APU **43865** ya leía **S/ 25.00** para el mismo recurso y total **S/ 123.14**. Con **F5**, A y B quedaron en **S/ 123.14** y C en **S/ 128.22**. Así se observó que los aportes se copiaron por análisis y que el precio del mismo insumo se compartió entre ambos APU del presupuesto. Captura del precio compartido (archivo local `powercost-flujo-apu/17-precio-compartido-entre-apu.jpg`).

| Partida de 0457 al terminar | APU | Alambre (KG por M2) | Metrado (M2) | Precio unitario (S/) | Parcial (S/) |
| --- | ---: | ---: | ---: | ---: | ---: |
| 03.01 A | 43865 | 3.0000 | 6.00 | 123.14 | 738.84 |
| 03.02 B | 43865 | 3.0000 | 1.00 | 123.14 | 123.14 |
| 03.03 C duplicado | 43867 | 4.0000 | 1.00 | 128.22 | 128.22 |

## 5. Pantalla de trabajo

- **Barra superior.** **Recalcular Todo**, **Insumos**, **Ver**, **Planilla de Metrados** y **Metrados** están encima del presupuesto. **Ver → Ver Panel de Análisis de Costos / Metrado** vuelve a mostrar el panel inferior si se ocultó. En la prueba, al desactivar **Planilla de Metrados** el panel volvió a mostrar **Análisis de Costos**.
- **Grilla superior de Presupuesto.** Muestra ítem, descripción de partida, unidad, metrado, precio y parcial. Un clic en una fila de partida la selecciona y carga su APU abajo. A la izquierda aparecen **Insert. Partida**, **Insertar Titulo**, **Ins. Sub Titulo**, **Vincular Analisis**, **Editar Partida** y **Buscar**. El panel derecho tiene acciones de orden y portapapeles.
- **Panel inferior de Análisis de Costos.** Muestra código y descripción del APU, unidad, grupo, rendimiento, jornada y filas con código, recurso, unidad, cuadrilla, cantidad, precio y parcial. A la derecha aparece **Resumen [S/]** con **mo, mt, eq, sp** y el total. Al hacer clic dentro del panel se activan a la izquierda **Inser. Insumo**, **Ins. Sub Partida**, **Buscar Precio**, **Editar Insumo**, **Importar Precios** y otras acciones del APU.
- **Momento exacto del alta.** En el panel inferior activo, **Inser. Insumo** abre el buscador. Para un recurso existente, el botón **Insertar Insumo** agrega la fila a la vista previa y deja abierto el buscador. Para el nuevo, **Aceptar** en **Datos del Insumo** creó el recurso y agregó la fila en esa misma ventana. El doble clic en **Precio [S/]** arriba ofrece el mismo análisis en una ventana separada.

Pantalla final de 0457 con la grilla superior y el análisis 43865 abajo. (archivo local `powercost-flujo-apu/18-resultado-final.jpg`)

## 6. Segunda consulta de los buscadores

Se abrió la copia **0457**, subpresupuesto **01 Infraestructura**, y se consultó **Insert. Partida**. Las fichas se cerraron con **Cancelar** y se dejó el costo directo observado en **S/ 2,593,689.39**.

- Al escribir `43865` en **Código**, PowerCost seleccionó el único resultado sin hacer clic en la fila. La vista previa mostró **Gr. Ppto 457**, unidad **M2**, rendimiento **4.0000** y total de APU **S/ 123.14**.
- **Editar Datos** abrió **Descripción del Análisis**. La ficha de `43753` mostró descripción, unidad **GLB** con lupa, código propio opcional, grupo **Gr. Ppto 457** y código 43753 en un campo desactivado. La lupa abrió **Unidades**, con filtros independientes de código y descripción, **Aceptar** y **Cancelar**.
- **Duplicar** abrió la ficha con la descripción y unidad de `43865`, el mismo grupo y el código marcado **(Auto)**.
- **Ctrl+1** puso **Colegios** en el filtro de grupo y seleccionó el primer resultado, `34735`. Su vista previa incluyó aportes con precio pendiente y sumó **S/ 99.91** con los aportes disponibles. **Ctrl+4** limpió el filtro de grupo.
- La copia 0457 tiene un solo subpresupuesto. Se requiere una obra con varios para comprobar si **Cantidad** y **Parcial** del buscador de insumos incluyen aportes de otros subpresupuestos.

La prueba posterior en 0458 comprobó que **Editar Datos** guarda la unidad del APU inmediatamente. **Recalcular Todo** lleva la unidad a las partidas vinculadas y conserva sus cantidades e importes. [Prueba de cambio de unidad](ftd/unidad-apu-vinculado-powercost.md)

En la copia 0459, el primer vínculo a un APU de **Colegios** creó un análisis en el grupo del presupuesto. Las siguientes selecciones reutilizaron ese código local. **Duplicar** y **Nuevo** asignaron códigos propios. [Prueba de códigos y grupos](powercost-codigos-grupos.md)

## Comportamientos pendientes

- **Pendiente.** Planilla de acero y regla exacta de redondeo en metrados y costos con más decimales.
- **Pendiente.** Alcance del precio de un mismo insumo entre presupuestos distintos. Se comprobó su propagación entre dos APU de 0457. La advertencia del catálogo se refiere a recursos compartidos y a sus modificaciones.
- **Pendiente.** Confirmar la edición completa del rendimiento con **Ctrl+R** en la ventana flotante. Se comprobó el cambio con clic directo en el valor del panel inferior.
- **Pendiente.** Vinculación con unidades distintas, efecto de editar el origen de un análisis externo y comportamiento de **Calcular solo con el Parcial**.

## Implicaciones para PowerChost

El flujo observado requiere que cada fila del presupuesto conserve su propio nombre y metrado y apunte a un APU identificable. Vincular cambia ese vínculo, y duplicar crea otro identificador con aportes editables por separado. La prueba también mostró un precio de insumo compartido por los APU del mismo presupuesto. La interfaz distingue los datos faltantes con **???** y el error de recálculo convive con un total calculado a partir de las filas completas. El panel inferior permite trabajar sobre el análisis de la partida seleccionada sin perder de vista la grilla del presupuesto.
