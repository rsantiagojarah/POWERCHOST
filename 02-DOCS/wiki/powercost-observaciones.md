# PowerCost 4.00 como referencia funcional

Revisión en Windows del 24/11/2026. La obra de prueba fue la copia **0456**, subpresupuesto **01 Infraestructura**. La consulta de vínculos y precios se hizo en solo lectura. La exportación a Project, la extracción de fechas y la generación del calendario se ejecutaron por solicitud del usuario en esa copia.

PowerChost será una aplicación de escritorio con Tauri 2, Rust y SQLite. Las capturas locales de referencia corresponden a **Principal**, **Subpresupuesto**, **Fórmula polinómica** y **Programación**. El presupuesto se sitúa arriba y el panel de detalle abajo. [Distribución y estilo acordados](ftd/distribucion-interfaz.md)

## Principal y subpresupuesto

- **Principal** muestra carpetas, proyectos y, debajo, los subpresupuestos del proyecto seleccionado. La ficha del proyecto incluye fecha de costos, moneda, jornada laboral y grupo para análisis. Cada subpresupuesto tiene código, descripción, estado activo y opción de jornada particular.
- **Subpresupuesto** muestra títulos, subtítulos y partidas con unidad, metrado, precio unitario y parcial. La selección actualiza el APU en el panel inferior. La **Planilla de Metrados** ocupa ese panel al activarla. Una partida puede tener metrado directo o una planilla de detalle normal o de acero.
- **Pie de presupuesto** permite ordenar líneas con fórmulas y configurar el alcance del pie. La pantalla ofrece un pie solo en el resumen, uno común para resumen y subpresupuestos, o uno diferente por subpresupuesto. También ofrece un desagregado y la opción de excluir líneas de la fórmula polinómica.
- **Fórmula polinómica** muestra la relación entre fórmulas y subpresupuestos, el agrupamiento preliminar de índices unificados y la conformación de monomios con sus incidencias.

## Vincular análisis

El botón **Vincular análisis** abre un buscador con código, grupo, descripción, unidad, rendimiento y vista previa del APU. El buscador ofrece **Duplicar** como acción propia. La ficha **Editar Partida** permite usar una descripción local y muestra por separado la descripción, unidad, grupo y código del análisis.

Dos partidas existentes del mismo subpresupuesto mostraron el mismo análisis en vivo.

| Ítem | Metrado | Código de APU | Grupo | Precio unitario | Parcial |
| --- | ---: | --- | --- | ---: | ---: |
| `02.01.02` | 241.96 m² | `43548` | `Gr. Ppto 456` | S/ 10.05 | S/ 2,431.70 |
| `03.01.01.02` | 211.55 m² | `43548` | `Gr. Ppto 456` | S/ 10.05 | S/ 2,126.08 |

El código y el grupo identifican el mismo APU de perfilado, nivelación y compactado de fondo de zanja en ambas partidas. Cada ítem conserva su propio metrado y parcial. La consulta comprobó la reutilización visible de un APU existente. Queda por comprobar la propagación de una edición del análisis y el efecto de insertar un vínculo desde un grupo distinto.

## Insumos y precios

- **Subpresupuesto → Insumos** muestra el listado consolidado del presupuesto. Incluye índice unificado, código, tipo, descripción, unidad, cantidad, precio, parcial, estado activo, servicio y vínculo con análisis.
- La columna **Precio** entra en edición con doble clic. La prueba abrió el precio del insumo **Capataz** y salió con `Esc` sin cambiarlo. El listado también ofrece **Importar Precios**.
- **Editar Insumo** abre la ficha del catálogo con nombre, unidad, tipo, índice unificado y categoría opcional. La advertencia de PowerCost indica que los datos de la ficha se comparten entre proyectos y que los cambios en esa ficha afectan a otros proyectos. La lista del presupuesto identifica sus precios propios.
- La pantalla permite vincular un insumo con un análisis nuevo o existente, además de activar y desactivar el vínculo. Conviene conservar el catálogo, el precio por revisión y el vínculo con el análisis como datos diferenciados.

## Intercambio con Microsoft Project

1. Desde **Programación → Exportar a Project**, PowerCost abrió `Proyecto2` en Microsoft Project Profesional. El Gantt conservó los códigos de ítem, nombres y jerarquía del presupuesto. Mostró duraciones laborables y calendario y agregó los hitos **Inicio de obra** y **Término de obra**.
2. Con `Proyecto2` abierto, **Programación → Obtener Fechas** mostró el mensaje «Extrayendo Información de MS Project». Al terminar, PowerCost llenó las columnas **Inicio**, **Fin** y **Dur Project** por partida. La columna **Dur** propia de PowerCost siguió visible.
3. La partida `01.01.01`, **Cartel de obra**, mostró del **24/11/2026 al 25/11/2026**, con **2 días** en ambos programas. El resumen del cronograma fue del **24/11/2026 al 12/04/2027**, con **140 días calendario**. Microsoft Project mostró **120 días laborables** para el mismo horizonte.

El intercambio de ida y vuelta se comprobó con el proyecto abierto, sin seleccionar manualmente un archivo intermedio. **Actualizar Project**, el identificador interno que usa PowerCost para emparejar tareas y la transferencia de predecesoras quedaron pendientes de prueba. Para PowerChost, la propuesta es enviar un identificador estable de cada partida junto al ítem visible y conservar la duración estimada junto a las fechas y duración devueltas.

## Calendario valorizado

Después de obtener las fechas, **Programación → Cal. Valorizado** generó el **Calendario Valorizado de Avance de Obra** y lo abrió en Excel. La configuración observada usó periodos teóricos de 30 días. El reporte mostró el ítem, descripción, unidad, metrado, precio unitario, parcial y valor por periodo. Al pie mostró costo directo, gastos generales, utilidad, subtotal, IGV, presupuesto total y total acumulado.

| Periodo | Días calendario | Presupuesto valorizado |
| --- | ---: | ---: |
| 1 | 30 | S/ 3,225,969.48 |
| 2 | 30 | S/ 294,836.30 |
| 3 | 30 | S/ 34,026.17 |
| 4 | 30 | S/ 15,908.25 |
| 5 | 20 | S/ 8,740.30 |
| **Total** | **140** | **S/ 3,579,480.50** |

El costo directo fue **S/ 2,592,699.19**. El total de los cinco periodos coincide con el presupuesto total mostrado en PowerCost. En la partida `01.03.04`, el parcial de **S/ 44,688.00** se distribuyó en **S/ 9,682.40**, **S/ 9,682.40**, **S/ 9,310.00**, **S/ 9,682.40** y **S/ 6,330.80**. Esos importes corresponden a 26, 26, 25, 26 y 17 días al dividir el parcial entre sus 120 días laborables. Este caso sirve para probar la distribución y el redondeo de PowerChost.

**Config. Calend.** permite usar periodos teóricos, cierre de mes, días fijos del mes, día de la semana o fechas de corte personalizadas. También permite elegir los tipos de insumos que aparecen en los reportes. El calendario se verificó en Excel. Su guardado como archivo `.xlsx` en PowerChost quedó pendiente.

## Propuesta de datos para PowerChost

| Módulo | Tablas propuestas |
| --- | --- |
| Presupuesto y catálogos · 17 | `carpetas`, `proyectos`, `presupuestos`, `subpresupuestos`, `nodos_presupuesto`, `metrados`, `unidades`, `insumos`, `precios_insumo`, `apus`, `apu_componentes`, `pie_presupuesto_lineas`, `gastos_generales_detalle`, `grupos_apu`, `categorias_insumo`, `vinculos_insumo_apu`, `indices_unificados` |
| Fórmula polinómica · 5 | `formulas_polinomicas`, `formula_subpresupuestos`, `agrupaciones_indices`, `monomios`, `monomio_indices` |
| Programación · 4 | `cronogramas`, `actividades`, `configuraciones_periodos`, `fechas_corte` |

La propuesta inicial suma **26 tablas**. Una actividad vincula la partida y su tarea externa, con duración estimada, inicio, fin y duración devuelta por Project. Para la primera versión, Microsoft Project gestionará las predecesoras. PowerChost recuperará el cronograma para el calendario valorizado. [Arquitectura y plan de implementación](plan-implementacion.md)
