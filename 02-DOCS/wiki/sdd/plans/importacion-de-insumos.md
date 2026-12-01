# Implementación de la importación de insumos y precios

[Importación desde otro presupuesto](../specs/importacion-precios-entre-presupuestos.md) e [importación desde Excel](../specs/importacion-insumos-excel.md).

## Reglas del proyecto

PowerChost mantiene su arquitectura de escritorio con Tauri, React y SQLite. El catálogo general identifica los insumos. Cada revisión guarda sus propios precios con dos decimales y conserva las revisiones cerradas. La interfaz y los mensajes están en español. El límite habitual es de 250 líneas por archivo. Los métodos preservan los datos guardados y aplican las filas elegidas mediante un solo cambio del borrador.

## Contratos

- El comando asíncrono `select_resource_import` abre el selector nativo y devuelve un archivo leído o `null` si se cancela. Solo lee la ruta seleccionada en ese diálogo. El resultado contiene `file_name`, `rows` e `issues`. Cada fila válida contiene `row`, `name`, `unit`, `kind`, `amount` y `unified_index`. Cada aviso incluye `row` y `message`.
- La vista previa recibe la revisión de destino y las filas de origen. Identifica altas de catálogo, precios faltantes, reemplazos y errores. El usuario elige **Solo faltantes**, **Todos** o **Elegir insumos** antes de confirmar. Una vista previa vacía permite cambiar el origen o cancelar.
- El catálogo se actualiza mediante la edición ya disponible de la revisión. Los precios entran por el mismo guardado y recálculo que el editor actual. Al cancelar la ficha, permanece el estado inicial del borrador.

## Tareas

| ID | Trabajo | Depende de | Comprobación | Riesgo previsto |
| --- | --- | --- | --- | --- |
| I01 | Leer libros Excel desde el selector de Tauri y validar sus filas. | | Pruebas con encabezado, primera hoja, los tres tipos, precio e IU vacíos y campos inválidos. | 1 |
| I02 | Preparar la vista previa y aplicar los precios y las altas elegidas. | Contrato de I01 | Pruebas de tres modos, cero, duplicados, coincidencias ambiguas, alcance y aislamiento. | 1 |
| I03 | Integrar los orígenes, las opciones y la confirmación en el listado de insumos. | Contratos de I01 e I02 | La ficha anuncia la revisión y muestra el precio actual y el entrante. Cancelar conserva los datos. Los borradores admiten la acción y las revisiones cerradas la mantienen deshabilitada. | 1 |
| I04 | Verificar en conjunto la compilación, el guardado, el recálculo y la reapertura. | I01, I02, I03 | Pasan los controles de longitud, TypeScript, Rust y el recorrido automatizado con un libro de prueba. | 1 |

Los tres primeros trabajos pueden avanzar en paralelo con los contratos fijados. La revisión comprueba los importes exactos, el aislamiento por revisión, la lectura desde el selector y la aplicación única al confirmar.

La [verificación de escritorio y del lector](../verifications/importacion-de-insumos-2026-12-01.md) registra los resultados y el alcance de cada prueba.
