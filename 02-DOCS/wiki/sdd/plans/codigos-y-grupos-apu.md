# Plan de códigos y grupos de APU

El comportamiento aprobado parte de la prueba 0459. Se mantiene el monolito modular Rust, SQLite, Tauri y React. Cada tarea mantiene su código legible y aplica el límite habitual de 250 líneas. [Especificación](../specs/codigos-y-grupos-apu.md)

## Contratos e integración

- La base asigna números estables a las obras y a los análisis por obra e identidad. Una revisión duplicada mantiene la identidad del análisis. Una obra copiada tiene otra identidad y recibe números nuevos. La migración asigna los números a los datos previos en una transacción.
- El catálogo conserva un código propio editable y la procedencia de las copias externas. Un alta individual usa la revisión de guardado esperada y escribe solo el análisis y el soporte necesario para consultarlo. La interfaz actualiza ese análisis y la revisión de guardado sin reemplazar los cambios pendientes. Para una revisión nueva, se registra su ficha inicial y se dejan pendientes las partidas y precios.
- Los dos buscadores consultan las mismas entradas y usan el mismo método para incorporar una copia local. El buscador muestra el grupo, la revisión, el código y la vista previa con los datos del origen. Tras incorporar, la revisión de destino calcula con sus propios precios.
- La inserción permite dejar el metrado directo pendiente. La vista previa usa un aporte de cero al costo directo hasta ingresarlo y el cálculo definitivo exige resolverlo.

## Tareas

| Estado | Trabajo | Evidencia de aceptación |
| --- | --- | --- |
| [x] | A. Modelo, registro SQLite, migración y alta individual | Pasaron 14 pruebas de almacenamiento. Cubren migración, reapertura, revisión cerrada, altas simultáneas y reintento tras un fallo. |
| [x] | B. Buscador, fichas y vínculos | La prueba de escritorio reutiliza un análisis externo en tres partidas y conserva Nuevo y Duplicar al cancelar la inserción. |
| [x] | C. Pruebas de escritorio y metrado pendiente | El caso de dos obras verifica precios independientes, códigos estables después de reiniciar y distinción entre metrado pendiente y cero. |
| [x] | D. Orquestación e integración | Pasaron 64 pruebas de Rust, tres pruebas de escritorio, TypeScript y el límite de 250 líneas para 121 archivos. Se generó el instalador x64 de Windows. |

## Verificación del 24 de noviembre de 2026

Las pruebas de escritorio `scripts/analysis-catalog-smoke.cjs`, `scripts/apu-smoke.cjs` y `scripts/desktop-smoke.cjs` usaron Tauri con bases temporales. Cubrieron el catálogo, edición de unidades, inserción continua, copia de obra, Excel, fórmula polinómica y reapertura. La prueba opcional de Microsoft Project quedó sin ejecutar en esta entrega.

También se abrió con Tauri una copia de la base local existente con una obra y tres análisis. SQLite pasó de la versión 2 a la 3. La comparación conservó todos los datos previos y verificó la integridad de las referencias. El archivo original conservó el mismo contenido. Para volver a una compilación anterior después de migrar, se requiere una copia de la base en la versión anterior.

El formulario de alta en una revisión nueva guarda las fichas iniciales necesarias para conservar el APU. Las partidas y los precios pendientes siguen el flujo habitual de **Guardar**. Para duplicar un APU que ya usa un insumo nuevo, el insumo debe estar guardado.

El agente dedicado a PowerCost documentó el listado de insumos, el reemplazo individual y las dos opciones de importación. Las reglas observadas del reemplazo se verificaron en una entrega posterior. [Prueba del listado de insumos en PowerCost](../../powercost-flujo-insumos.md) · [Plan de reemplazo individual](reemplazo-individual-insumos.md)
