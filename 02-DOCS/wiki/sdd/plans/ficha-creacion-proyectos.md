# Plan de la ficha de proyectos

[Especificación aprobada](../specs/ficha-creacion-proyectos.md)

[Resultados de verificación](../verifications/ficha-creacion-proyectos-2026-12-01.md)

## Reglas del proyecto

La ficha usa el estilo de PowerChost. Los datos de la obra se guardan juntos y las revisiones cerradas conservan sus importes y códigos. Los archivos de código respetan el máximo de 250 líneas. La configuración de costos de una revisión nueva parte de la ficha de la obra.

## Contratos

- `Project.settings` guarda referencias a cliente y ubicación, localidad, fecha de costos, nombre de grupo, moneda y jornada iniciales, dos membretes y las dos casillas. Las bases anteriores admiten datos de cliente y ubicación como texto y una configuración ausente.
- `Workspace.catalogs` guarda clientes, ubicaciones y monedas. `Client` usa `id`, `code` y `name`. `ProjectLocation` usa `id`, `code`, `district`, `province` y `department`. `ProjectCurrency` usa `code`, `symbol` y `name`. Los buscadores admiten editar el catálogo antes de confirmar la ficha.
- El código visible de obra reutiliza el número automático ya asignado al guardar. El nombre de grupo es una etiqueta. El vínculo con los análisis sigue usando la identidad de la obra.
- El botón **Mayúsculas** transforma el nombre que se está editando. Los textos de membrete se añaden a ambos lados del encabezado de impresión del Excel de presupuesto.
- La fecha se guarda como día local y la jornada como texto decimal. La ficha nueva usa la fecha local, 8 horas, PEN, correlación marcada y administración directa desmarcada. La edición configura las revisiones nuevas. Las revisiones anteriores conservan los datos con los que se calcularon.
- `Budget.direct_administration` y `Budget.consecutive_items` registran los valores aplicados a cada revisión. Las revisiones antiguas mantienen los valores históricos. Las nuevas reciben la configuración de la obra.
- El motor aplica la tasa del pie a cada precio base en administración directa y distribuye los importes con el precio calculado. El pie suma el impuesto una sola vez. La numeración usa el siguiente código en el alcance de la revisión cuando está marcada y conserva el alcance por subpresupuesto cuando está desmarcada.

## Tareas

| ID | Trabajo | Comprobación | Riesgo previsto |
| --- | --- | --- | --- |
| F01 | Modelo, guardado, lectura y actualización de bases anteriores. | Pruebas con obra anterior, catálogos, referencias y revisiones cerradas. | 2 |
| F02 | Ficha de alta y edición con fecha, jornada, grupo, moneda y opciones. | Recorrido de teclado, datos requeridos y cancelación. | 1 |
| F03 | Buscadores y mantenimiento de clientes, ubicaciones y monedas. | Filtros, altas, edición, integridad y cancelación. | 1 |
| F04 | Cargar el catálogo geográfico oficial e integrar la ficha. | Buscar por departamento, provincia y distrito. Guardar y reabrir una obra. | 1 |
| F05 | Aplicar las reglas de administración directa y numeración confirmadas por el usuario. | S/ 100.00 se convierte en S/ 118.00 con IGV de 18 %. Dos subpresupuestos siguen una secuencia de ítems según el modo. | 2 |

Los contratos de la ficha y los catálogos permiten avanzar en tareas separadas. Se integra el guardado al probar la creación y edición de obra en Tauri.
