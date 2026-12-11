# Edición del presupuesto y del APU

La referencia funcional es la [prueba de PowerCost en la copia 0457](../powercost-flujo-apu.md). La grilla del presupuesto se mantiene arriba. El análisis de precios unitarios (APU) y la planilla de metrados ocupan el panel inferior.

## Comportamientos de la entrega

- Abrir el buscador para consultar aportes y rendimiento, seleccionar un análisis, crear uno o duplicarlo. **Aceptar** en la ficha de alta registra el análisis. **Aceptar** en el buscador incorpora la partida. **Cancelar** en el buscador conserva el análisis registrado y evita insertar la partida.
- Filtrar por código automático, código propio, grupo, descripción, unidad y rendimiento. El grupo inicial corresponde a la revisión activa. **Ctrl+4** despeja el filtro de grupo y permite buscar en otras obras. La inserción múltiple mantiene el buscador abierto. **Insertar Antes De…** usa la fila de referencia y conserva los códigos de las partidas existentes.
- Recordar los filtros al pasar de **Vincular APU** a **Insertar partida** en el mismo presupuesto. Cuando el filtro deja fuera la selección, se muestra la vista previa del primer resultado. Duplicar prepara un análisis con el nombre y la unidad del origen.
- Usar el mismo buscador al vincular un APU. Las opciones corresponden a la unidad de la partida. El vínculo cambia el análisis y conserva el metrado y la descripción de la partida. El título puede reutilizar una descripción del subpresupuesto.
- Al usar un análisis de otra obra, el primer vínculo asigna un código nuevo en el grupo de destino. Las siguientes partidas reutilizan esa copia. **Duplicar** asigna otro código. La vista previa del origen usa sus precios. El análisis incorporado usa los precios del presupuesto de destino. [Especificación de códigos y grupos](specs/codigos-y-grupos-apu.md)
- Copiar una obra a la carpeta seleccionada con sus revisiones, subpresupuestos, metrados y APU. Las revisiones copiadas son borradores con identificadores propios y precios independientes. Los insumos siguen identificados por el catálogo general. La copia incluye los datos del presupuesto. Sus cronogramas y definiciones de fórmulas se gestionan desde la nueva obra.
- Buscar e insertar varios insumos existentes sin cerrar el buscador. El alta dentro del buscador crea el insumo en el catálogo y lo inserta en el APU. El buscador separa el IU de dos dígitos y el Id de cinco. El APU muestra el código completo, por ejemplo `48-08682`. PowerChost asigna el primer Id disponible dentro del IU cuando se deja en blanco.
- Filtrar los insumos del catálogo por índice unificado y unidad además de código, descripción y tipo.
- Reemplazar un insumo desde **Insumos** en el borrador activo. El APU cambia al confirmar. **F5** actualiza el presupuesto y el consolidado. **Guardar** conserva la composición. [Reglas del reemplazo individual](specs/reemplazo-individual-insumos.md)
- Consultar cantidad y parcial acumulados del insumo en el subpresupuesto abierto. El parcial puede quedar pendiente aunque la cantidad sea conocida. El panel inferior del buscador conserva el APU y su resumen. **Ctrl+N** abre el alta de insumo.
- Elegir una unidad con **Buscar unidad** en las fichas de insumos y de nuevos análisis para insertar. Se puede filtrar por código o descripción. Aceptar o hacer doble clic aplica la selección. Cancelar conserva el valor anterior.
- Consultar en el buscador el costo provisional de un análisis incompleto que aún no tiene partidas vinculadas. El aviso se muestra en su vista previa. El presupuesto queda disponible para exportación si sus propias partidas están completas.
- Cambiar la descripción y la unidad de un análisis existente desde **Editar Datos** en el buscador. **Aceptar** aplica la edición al APU del borrador y conserva su identidad. **Recalcular todo** o **F5** actualiza la unidad de las partidas vinculadas y conserva su metrado, planilla, precio e importe. **Guardar** persiste el borrador en SQLite, incluso entre ambos pasos. [Referencia de PowerCost y prueba de aceptación](../ftd/unidad-apu-vinculado-powercost.md)
- Editar el metrado, las dimensiones, la cantidad, la cuadrilla y el precio en sus celdas. Enter confirma y Escape cancela. El rendimiento se puede editar en la cabecera inferior. El doble clic sobre el precio unitario abre el mismo análisis en una ventana.
- Identificar los datos pendientes con `???`. El cálculo provisional incluye los aportes válidos de cada partida. Un borrador con metrados, precios o factores pendientes puede guardarse y reabrirse. La exportación definitiva y el cierre requieren completarlos. Un metrado explícito de cero cuenta como ingresado.
- Mantener las cantidades y descripciones de cada partida cuando comparte un APU. Al duplicar el análisis se copian sus aportes. El precio de un mismo insumo se comparte dentro de la revisión.
- Usar **Recalcular todo** o **F5** para repetir el cálculo. PowerChost también recalcula al confirmar una edición para mostrar cifras vigentes en ambos paneles. El 11 de diciembre de 2026 el usuario confirmó conservar este funcionamiento y el botón actual.
- Usar la barra compacta y los separadores del tema de Metrados_rj como referencia visual. El divisor entre las grillas se puede ajustar y el resumen del APU aparece a la derecha.

## Aceptación

- El caso 0457 muestra S/ 241.76 por unidad y S/ 1,450.56 de parcial con el precio del equipo pendiente.
- Con rendimiento de 4 y precio de equipo S/ 20.00, el APU muestra S/ 108.06 por unidad. El metrado 6.00 produce S/ 648.36.
- Los parciales de las partidas A y B son S/ 738.84 y S/ 123.14 al cambiar al precio común de S/ 25.00. El análisis duplicado mantiene un aporte distinto y produce S/ 128.22.
- En una ventana de 960 × 620 se puede editar el presupuesto y ver su APU. Los resultados se conservan al reabrir la base.

## Evidencia en Windows

La prueba de escritorio en `scripts/apu-smoke.cjs` reproduce el caso 0457 con Tauri y una base SQLite temporal. Comprueba el alta y la búsqueda de insumos, la edición en celdas, la planilla de metrado, el cálculo provisional, el rechazo de un Excel definitivo con precios pendientes, el vínculo, el duplicado y la reapertura. También abre el APU con doble clic en el precio y ajusta la altura de la grilla con el separador.

La misma prueba crea y duplica análisis desde el buscador, consulta la vista previa antes de vincular y comprueba los filtros. Verifica que cancelar el buscador conserva el catálogo y las filas del presupuesto. Inserta dos partidas con el buscador abierto y comprueba la inserción respecto a la fila de referencia. Copia dos revisiones a una carpeta nueva y verifica los APU compartidos y los precios independientes.

La prueba de escritorio `scripts/analysis-catalog-smoke.cjs` verifica el vínculo y la inserción desde otra obra, el uso de precios de destino, el alta sin partida, el código propio y la reapertura. Las pruebas de almacenamiento verifican la actualización desde SQLite v2, la conservación de revisiones cerradas y la asignación de códigos simultánea.

La prueba del catálogo y del buscador verifica las columnas IU e Id, el código `48-08682` ingresado manualmente, la búsqueda por el Id o el código compuesto y la asignación automática de `48-00001`. También comprueba el rechazo de un Id duplicado o de más de cinco dígitos.

Los tres parciales finales resultaron en S/ 738.84, S/ 123.14 y S/ 128.22. El costo directo de estas tres partidas es S/ 990.20.

El alcance de esta entrega se limita a los pasos admitidos por el modelo actual de partidas, análisis e insumos. Las reglas de **Calcular solo con el Parcial**, las subpartidas y los catálogos independientes de grupos, unidades y títulos requieren un diseño propio. El estudio de la planilla de acero en PowerCost y el redondeo con más decimales siguen en la referencia como pendientes.

El alcance de los grupos generales, la búsqueda avanzada, la importación de precios y el reemplazo en bloque se sigue comprobando en PowerCost. [Especificación de paridad funcional](specs/paridad-funcional-powercost.md)
