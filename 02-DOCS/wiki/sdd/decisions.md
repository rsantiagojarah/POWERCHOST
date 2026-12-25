# Causas y decisiones de depuración

## 2026-12-24 — Apertura de Metrados

El primer clic esperaba el arranque de Python, la carga de Qt y la construcción de la ventana. En la prueba con Alameda, iniciar el mismo proceso tres segundos antes de enviar la revisión redujo la espera hasta la señal de disponibilidad de 927–3080 ms a 18–34 ms. La señal corresponde a la ventana de prueba fuera de pantalla. No mide el tiempo de dibujo en el monitor del usuario.

PowerChost prepara un proceso vacío al arrancar y vuelve a prepararlo después de cerrar una sesión. No le entrega la obra ni inicia la conexión con AutoCAD hasta que se solicita la ventana. Al cambiar el foco se transmite el identificador de partida y solo se sincroniza la planilla si cambió. Si el proceso preparado terminó, se permite arrancar bajo demanda. Esta decisión consume memoria mientras PowerChost permanece abierto.

En la prueba de escritorio con Alameda se midió el tiempo desde el clic hasta ver la cantidad recalculada en PowerChost. Se registraron 903 ms antes del cambio y 501, 320 y 366 ms después de terminar la compilación. Una ejecución simultánea a la compilación tardó 3207 ms. La carga del equipo y pulsar el botón antes de completar la preparación influyen en la espera. La prueba comprobó también el costo directo y el guardado.

Las pruebas verifican la reutilización del proceso, la separación entre sesiones y la activación única de AutoCAD al abrir. La prueba de interfaz comprueba que al reenfocar no se reenvíe el presupuesto completo.

## 2026-12-21 — Grupos en los listados de insumos

Los informes 05 y 05.01 mantenían el orden de aparición de los insumos en las partidas. Por eso una herramienta podía quedar entre dos trabajadores. Ahora se consolidan los insumos dentro del alcance elegido y se separan por el tipo registrado en el catálogo. Cada grupo se ordena por índice unificado y código. Se omiten los grupos vacíos.

Los dos modelos de listado carecen de filas de detalle. Se tomó del análisis de costos de ejemplo la distribución con encabezado en la descripción y subtotal en la columna de importes. Los subtotales suman los parciales que se muestran en el listado.

La prueba con tipos intercalados falló antes del cambio y pasó después en ambos informes. Se compararon los 11 insumos del presupuesto de demostración con los dos Excel anteriores. Se conservaron códigos, descripciones, unidades, cantidades, precios y parciales. Mano de obra sumó S/ 18,549.76, materiales S/ 59,134.40 y equipos S/ 3,956.00. El total fue S/ 81,640.16. Excel generó una página vertical para cada listado.

## 2026-12-21 — Alto uniforme en el presupuesto del asistente

El informe 03 dividía un código como `03.10.03.03.01` al pasar de 12 caracteres. La regla de ajuste de texto aumentaba la altura de la fila completa, incluso para una descripción corta. Los títulos largos también podían quedar truncados.

Se mantiene el ancho original y se fija el alto de los títulos y partidas en 10,2 puntos. Los códigos, descripciones y unidades se muestran en una línea. Excel reduce el tamaño de letra cuando hace falta. La descripción utiliza el espacio libre hasta la siguiente columna con datos. Se eliminó la fila vacía entre títulos principales.

La prueba de regresión falló con el código de 14 caracteres antes de la corrección. También se probaron un código de 17 caracteres, saltos manuales, una unidad larga y títulos de distintos niveles. Excel imprimió el ejemplo en una página de ancho con el papel A4 vertical del modelo y la escala del 95 %. Las filas de encabezado y el pie conservan sus formatos.

## 2026-12-21 — Datos vigentes del asistente para imprimir

El asistente toma una sola vista del presupuesto abierto, incluidos los cambios de presupuesto que ya estén calculados. Para los informes de fórmula usa las definiciones guardadas y comprueba la versión mostrada al abrir el asistente. Si cambia la versión, pide reabrir el asistente antes de generar archivos. Así los informes elegidos en la misma operación corresponden a los datos visibles y el usuario puede exportar una obra nueva sin guardarla.

## 2026-12-20 — Pie de presupuesto: origen de Importar y ritmo
El usuario pidió las funciones del pie de PowerCost con el formato visual de PowerChost. Decidió que **Importar** tome el pie de otra obra o revisión de PowerChost. Pidió revisar la especificación antes de programar. Las capturas de referencia quedan en `02-DOCS/wiki/sdd/pie-*-referencia.png`. Especificación: [pie de presupuesto](specs/pie-presupuesto.md).

## 2026-12-20 — Pie de presupuesto: aprobación y trabajo en main
El usuario aprobó la especificación y pidió trabajar solo en `main`, sin otras ramas. El motor Rust sigue siendo la fuente de los importes del pie, para que Excel, fórmula y calendario lean el mismo total. Plan: [pie de presupuesto](plans/pie-presupuesto.md).

## 2026-12-20 — Pie de presupuesto: cantidad del desagregado  (feature: pie-presupuesto)
Context — El detalle muestra personas, tiempo, participación y cantidad.
Options — Pedir siempre la cantidad; calcularla solo con los tres datos; calcularla con cualquier dato presente.
Decision — Si hay personas, tiempo y participación, la cantidad es personas × tiempo × participación / 100. Si falta uno, se usa la cantidad escrita. Si no hay cantidad, se muestra `???`.
Why — Coincide con la suposición aprobada en la especificación y evita un parcial inventado.

## 2026-12-14 — Selección del APU al presionar
La selección de texto en ApuComponentTable dependía de click: esperaba a soltar el ratón. Con una pulsación física de 80 ms, el escenario pequeño midió p95 104,7 ms y mantuvo la fila anterior mientras se pulsaba. Se aplica la selección en pointerdown del botón primario del ratón y se conserva click para asistencia/táctil. Los controles mantienen su foco nativo. La selección superior ya usaba esa ruta, pero la prueba funcional del APU solo comprobaba el resultado después de click y no detectaba la espera. La nueva prueba comprueba la fila correcta antes de soltar y mide escenarios de 5 y 120 insumos. Evidencia y alcance: [selección inmediata del APU](../ftd/seleccion-apu-inmediata.md).

## 2026-12-15 — Sin espacio al iniciar desarrollo (función: insertar insumo)
Repro — `npm run dev` tras limpiar la compilación de depuración anterior; Rust informó `no space on device` y `Espacio en disco insuficiente (os error 112)` durante la compilación de Tauri.
Cause — Las dos compilaciones de producción ocupaban cerca de 3,2 GB y el perfil de desarrollo predeterminado escribía símbolos e incrementales; C: llegó a cero bytes libres.
Fix — Se limpiaron solo los artefactos fallidos de `target/debug` y la compilación de producción anterior de `target/release`, conservando `target/next-release/release/powerchost.exe`. El perfil de desarrollo usa `debug = 0` e `incremental = false` en `Cargo.toml`. `cargo build --no-default-features` terminó en 0,46 s tras la primera compilación; `npm run dev` lanzó Vite y `target/debug/powerchost.exe` con una base SQLite aislada.
Why missed — La entrega optimizada conservó dos árboles de compilación de producción y eliminó la caché de desarrollo sin reservar espacio para recompilarla.
