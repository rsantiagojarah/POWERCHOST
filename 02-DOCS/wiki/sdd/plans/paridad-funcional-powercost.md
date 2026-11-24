# Primera entrega de paridad funcional

El flujo de referencia es el de la copia 0457. Se verifica con las dos últimas capturas y con las cifras de la prueba. Esta entrega parte de los buscadores ya disponibles en PowerChost. [Especificación aprobada](../specs/paridad-funcional-powercost.md)

| Tarea | Cambio | Prueba de cierre | Riesgo previsto |
| --- | --- | --- | --- |
| P01 · Buscador de partidas | Recordar los filtros al volver al buscador del mismo presupuesto. La ficha de duplicación abre con la descripción y la unidad del origen. Conserva sus aportes y el rendimiento. | Filtrar por código para vincular un APU. Reabrir el buscador de partidas y ver el filtro. Duplicar con los mismos datos iniciales y comprobar que editar la copia conserva el original. | 1 |
| P02 · Uso de insumos | Consolidar cantidades y parciales con el cálculo decimal de Rust, en el subpresupuesto abierto. La falta de un precio puede conservar una cantidad conocida. Un dato pendiente se indica junto al total correspondiente. | A y B comparten APU. C es una copia. Con metrados 6, 1 y 1, aporte 2 HM y precio S/ 25.00, mostrar 16 HM y S/ 400.00. Comprobar que el informe definitivo conserva sus controles. | 1 |
| P03 · Prueba de escritorio | Verificar ambos contratos en Tauri desde el flujo de usuario y con una base temporal. | Probar el buscador, guardar, reabrir y verificar los datos de la revisión. Repetir los cálculos y controles de la entrega anterior. | 1 |
| P04 · Buscar unidad | Abrir el selector de unidades al preparar un análisis nuevo o duplicado para insertar y al gestionar insumos. Filtrar por código o descripción, confirmar con el botón o doble clic y conservar la unidad anterior si se cancela. | Encontrar M2 en un análisis y HM en un nuevo insumo. Confirmar que la selección vuelve a la ficha y que cancelar conserva el dato anterior. | 1 |
| P05 · Aportes pendientes | Mostrar los aportes disponibles del análisis incompleto que se selecciona en el buscador, aunque todavía esté suelto en el catálogo del presupuesto. El consolidado conserva un parcial cero cuando la cantidad del aporte es cero. | La vista previa de un APU suelto suma sus aportes con precio. Su falta de precio no bloquea exportar el presupuesto. Con metrado positivo y aporte cero, el parcial consolidado es cero. | 1 |
| P06 · Editar Datos | Editar un APU existente desde el buscador. Aceptar aplica la unidad al APU del borrador. **Recalcular todo** o **F5** actualiza la unidad de sus partidas. | Reproducir 0458. A y B conservan sus vínculos, metrado e importes. C conserva su unidad. Verificar el estado pendiente y el recálculo después de guardar y reabrir. | 1 |

Las tres tareas permiten editar archivos separados en paralelo. El orquestador conecta los resultados, revisa cada cambio y ejecuta las pruebas integradas. Se reutiliza el cálculo de aportes del dominio y la búsqueda sigue en los componentes actuales. Para mostrar cantidades del subpresupuesto se calcula bajo demanda al abrir el buscador de insumos.

La copia 0459 muestra cómo se asignan y reutilizan los códigos al vincular, duplicar y crear análisis. [Prueba de códigos y grupos](../../powercost-codigos-grupos.md)

La revisión del listado de insumos distingue el precio del presupuesto y los insumos del grupo de análisis. Se observaron la ficha de reemplazo y las opciones de importación. El efecto de confirmarlas y el alcance de las cantidades entre subpresupuestos siguen pendientes. [Prueba del listado de insumos](../../powercost-flujo-insumos.md)

La ficha **Editar Datos** de un análisis existente también muestra la lupa de unidad. En PowerCost, aceptar guarda el cambio del APU y **Recalcular Todo** actualiza la unidad de las partidas vinculadas. En la copia 0458, el cambio conservó los metrados y parciales. PowerChost usa su comando habitual **Guardar** para persistir el borrador en SQLite. [Prueba de cambio de unidad](../../ftd/unidad-apu-vinculado-powercost.md)

P06 usa los campos de unidad que ya existen para APU y partidas. La diferencia temporal se admite al guardar y calcular una vista previa de un borrador. La revisión cerrada y el cálculo definitivo requieren unidades sincronizadas. Se conserva el bloqueo de cálculo definitivo frente a unidades distintas para que los reportes mantengan la coherencia. [Especificación propuesta de códigos y grupos](../specs/codigos-y-grupos-apu.md)

## Verificación

- P01 y P03 pasaron en la prueba de escritorio `scripts/apu-smoke.cjs`. Se seleccionó automáticamente el análisis al filtrar por su código. Se comprobó el filtro al volver a insertar, la edición independiente de la copia y la cancelación de un borrador.
- P02 pasó en seis pruebas de dominio y en el escritorio. Los metrados 6.00, 1.00 y 1.00 sumaron **16.00 HM y S/ 400.00** con el mismo equipo. El caso anterior al ingreso del precio mostró **48.00 HM** y un parcial pendiente.
- P04 pasó en el escritorio. **Buscar unidad** aceptó HM por código y por descripción. El doble clic confirmó M2 y cancelar por botón o por Escape conservó la unidad anterior.
- P05 pasó en Rust y en el escritorio. Tras quitar el último vínculo de APU A, el buscador mostró sus aportes disponibles por **S/ 241.76** y el equipo con precio pendiente. El presupuesto permitió exportar. Al volver a vincularlo, la partida recuperó **S/ 1,450.56** de parcial. La prueba del aporte cero obtuvo **S/ 0.00** en el consolidado.
- P06 pasó en Tauri y SQLite. Aceptar **Editar Datos** guardó M3 en el APU del borrador. Cerrar el buscador conservó ese cambio. Al guardar y reabrir, la grilla todavía mostraba m². **F5** actualizó A y B a M3 y C siguió en m². Los parciales permanecieron en **S/ 738.84**, **S/ 123.14** y **S/ 128.22**. La prueba verificó también el botón **Recalcular todo**, la reapertura posterior, la protección de **Duplicar APU** y el pegado de una partida con la unidad vigente.
- La comprobación general reabrió los datos en SQLite y generó el Excel con **S/ 2,431.70**. El conjunto Rust pasó 54 pruebas en el perfil de producción, con una prueba de integración externa marcada para ejecución manual.
