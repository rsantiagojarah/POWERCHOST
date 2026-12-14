---
author: Ronald Jara
branch: main
status: done
---
# Distribución de Principal y sus opciones

## Intención
El usuario aporta una captura de PowerCost y pide esa distribución de opciones y pantallas en Principal. Se conserva el tema oscuro y la franja izquierda compartida ya aprobados.

## Alcance
Carpetas a la izquierda ocupando la altura de ambos paneles. Proyectos arriba y subpresupuestos abajo, con sus cuerpos y laterales alineados. Encabezado y barra local encima de cada tabla. Acciones sobre la selección en laterales derechos independientes, sin botones por fila. Buscar/Nuevo/Editar obra siguen encima de Proyectos; resumen de costos y administración de revisiones quedan debajo de esa lista. Nuevo/Editar subpresupuesto encima de su tabla, apertura a la derecha. Las filas permiten seleccionar y abrir con doble clic. Se muestran costo directo y total de cada subpresupuesto mediante el motor existente, con porcentajes de su revisión y advertencia de importes anteriores/provisionales. No se inventan controles sin función para las operaciones de la captura que no existen en PowerChost. No cambian datos, formato de base, reglas de edición/cierre ni cálculos del motor.

## Comprobación
- [x] Observar fallo de la comprobación de distribución/costos antes de modificar la interfaz.
- [x] Verificar carpetas, paneles, barras y laterales a 1920, 1440 y 960 píxeles en tema oscuro.
- [x] Comprobar selección, apertura, edición/cancelación, revisión cerrada, importes y ausencia de guardado/recálculo por selección.
- [x] Ejecutar tipos/build/líneas, regresión de Principal/disposición, riesgo y revisión independiente.
- [x] Compilar y abrir la aplicación tras cierre seguro, conservando datos.

## Evidencia
La implementación inicial ya tenía carpetas y paneles, pero las acciones de revisión ocupaban el encabezado de Subpresupuestos, sus controles estaban repetidos en cada fila y solo Proyectos tenía un lateral. La captura nueva exige una organización consistente entre ambas listas. No se añade funcionalidad de corte/pegado, eliminación, impresión o importación por tratarse de una petición de distribución.

La prueba de distribución observó RED antes de modificar el producto: Revisión seguía dentro del panel de subpresupuestos. Después PASS en .rsc/qa/principal-distribucion-vSqLDK/: geometría y capturas a 1920/1440/960, barras encima de tablas, laterales exteriores alineados, selección y doble clic, edición/cancelación, revisión cerrada, base/revisión intactas y cero comandos por selección/cancelación. Las capturas 1440 y 960 se inspeccionaron visualmente.

Motor por subpresupuesto: fixture con directos50 y80, porcentajes10/5/18 produjo totales67.85 y108.56; subpresupuesto vacío0.00; metrado pendiente marca únicamente el subpresupuesto afectado como provisional. Se conserva la base al consultar. Principal existente PASS .rsc/qa/principal-ayRVUi y disposición de cuatro vistas PASS .rsc/qa/layout-CPz0ll; la franja izquierda mantiene posición/tamaño. Tipos/build PASS, 204 archivos≤250 líneas; npm audit0 vulnerabilidades y ninguna dependencia modificada. Rust no cambia y no se repite su suite.

Regresión APU detectó una ruta de prueba que intentaba abrir una obra no seleccionada desde el antiguo botón por fila. Se adaptó la navegación de dos helpers para seleccionar la obra y usar su lateral, sin modificar sus asserts. Regresión APU completa PASS en %TEMP%/powerchost-apu-amGsyn/ y catálogo de análisis PASS en %TEMP%/powerchost-catalog-2RsRiA/. Incluye copia, edición de unidades, reapertura e integridad del original.

Riesgo real tier1; revisión independiente principal_distribucion_review, ronda1 PASS sin hallazgos. Lee nueve archivos, contrasta capturas y motor, footer/direct_administration, recursos anteriores en recálculo y APU vinculados. No ejecuta pruebas propias adicionales. Limpieza posterior de una línea vacía al final del archivo sin diferencias funcionales.

El usuario confirmó guardado/cierre y se comprobó ausencia de proceso de producción antes de respaldar SQLite y ejecutable en .rsc/qa/principal-distribucion-entrega-20261214-100325/. npm run build:app con CARGO_NET_OFFLINE=true terminó con código0 y generó target/release/powerchost.exe; bundle index-CKAqqWam.js. Se abrió la aplicación actualizada y se observó proceso12680 con título PowerChost, ventana válida y Responding=True. Las pruebas se limitaron a bases aisladas; la actualización no modifica los presupuestos de la base real.

## Siguiente
Entrega completa. Revisar Principal en la aplicación abierta: carpetas a la izquierda, proyectos arriba, subpresupuestos debajo y acciones a la derecha, manteniendo tema oscuro y franja común.
