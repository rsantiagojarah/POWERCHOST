# Plan de reemplazo individual de insumos

La implementación sigue los casos R01 a R06. Se mantiene el monolito modular y el límite habitual de 250 líneas por archivo. [Especificación aprobada](../specs/reemplazo-individual-insumos.md)

## Contratos

- El dominio recibe una revisión, su catálogo, códigos internos de origen y destino y el factor decimal. Devuelve los análisis resultantes o un error que identifica el impedimento. La validación completa precede cualquier actualización del borrador. El puente de escritorio conserva el mismo contrato.
- El catálogo de insumos abre la ficha con el origen seleccionado. La ficha busca el destino por código o descripción, muestra unidades y equivalencia, y confirma el alcance de la revisión. Usa la operación única del dominio.
- Tras confirmar, el análisis se calcula con el borrador actual. Los precios y parciales de la grilla, el pie y el consolidado mantienen la última composición calculada hasta **F5**. El consolidado muestra el alcance del subpresupuesto visible.
- **Guardar** mantiene su flujo habitual y guarda la composición nueva. Una reapertura vuelve a calcular con los datos guardados. Los importes definitivos requieren que el usuario resuelva el recálculo pendiente y los datos faltantes.
- La operación conserva los precios de ambos insumos, el origen de cada APU y la protección de las revisiones cerradas. Las combinaciones sin regla comprobada producen un mensaje y conservan el borrador completo.

## Tareas

| Estado | Trabajo | Evidencia |
| --- | --- | --- |
| [x] | A. Dominio Rust y puente Tauri | Pasaron ocho pruebas nuevas de factor, fusión, cuadrilla, precisión y errores sin aplicación parcial. |
| [x] | B. Ficha y consolidado del catálogo | TypeScript compiló. La prueba nativa verifica la búsqueda por código y descripción, la equivalencia, la cancelación y el consolidado. |
| [x] | C. Prueba de escritorio | Pasó con Tauri y SQLite temporales. Comprueba el APU y la grilla antes de F5, guardado y reapertura antes y después de recalcular. |
| [x] | D. Integración | Pasaron 72 pruebas de Rust y cuatro de escritorio. La compilación de Windows incluye el flujo de reemplazo. |

## Verificación del 24 de noviembre de 2026

- `scripts/resource-replacement-smoke.cjs` confirma la fusión de 0.056 y 0.009, la conversión posterior por factor 2 y el recálculo de ambos subpresupuestos que comparten el APU. También verifica el análisis sin partida, la revisión cerrada, la otra obra y el bloqueo de exportación hasta **F5**.
- Las regresiones `scripts/desktop-smoke.cjs`, `scripts/apu-smoke.cjs` y `scripts/analysis-catalog-smoke.cjs` pasaron contra el ejecutable integrado. La prueba opcional con Microsoft Project quedó pendiente.
- La cantidad fija final se redondea una sola vez a seis decimales. La vista de **Insumos** muestra el consolidado del subpresupuesto activo. La composición se guarda con **Guardar**, sin cambio de esquema de SQLite.
