# Arquitectura y plan de implementación de PowerChost

PowerChost será una aplicación de escritorio para presupuestos de obra en Windows. Usará Tauri 2, Rust, React con TypeScript y SQLite. La primera entrega permitirá crear una obra, armar un presupuesto con metrados y análisis de precios unitarios (APU), calcular el pie y exportar el resultado. La programación con Project, el calendario valorizado y la fórmula polinómica se incorporarán sobre ese presupuesto.

## Arquitectura acordada

**Monolito modular.** Una aplicación instalable y una base SQLite local. React presenta la interfaz, los comandos de Tauri reciben las solicitudes y los casos de uso de Rust coordinan los módulos. SQLite, Microsoft Project y Excel se integran en los puntos de entrada y salida definidos por esos casos de uso. Las reglas de cálculo se pueden ejecutar y probar sin iniciar la ventana ni abrir Project.

| Módulo | Responsabilidad | Qué entrega a los otros módulos |
| --- | --- | --- |
| Obras y presupuestos | Carpetas, proyectos, revisiones, subpresupuestos y árbol de títulos y partidas. | Identificadores estables, jerarquía y datos de la revisión. |
| Catálogos y APU | Unidades, insumos, categorías, índices unificados, grupos, composición del APU y precios por revisión. | Composición y precio unitario del análisis para la revisión consultada. |
| Metrados | Cantidad directa y planillas de detalle normal y de acero. | Metrado total por partida y sus líneas de sustento. |
| Costos y pie | Parciales, acumulación por títulos, costo directo, gastos generales y conceptos del pie. | Totales y desagregados de una revisión aplicando sus reglas de redondeo. |
| Programación | Duraciones estimadas, vínculo de partida con tarea, fechas devueltas y distribución de importes por periodo. | Cronograma y calendario valorizado. Microsoft Project gestiona las predecesoras en la primera versión. |
| Fórmula polinómica | Fórmulas por subpresupuesto, agrupación de índices e incidencias de los monomios. | Coeficientes y su composición trazable hasta los insumos. |
| Reportes | Presentación y exportación de los resultados del presupuesto y de la programación. | Archivos de intercambio y reportes en Excel con los importes calculados en Rust. |

Cada módulo es dueño de sus escrituras y expone operaciones pequeñas. Un caso de uso coordina los cambios que afectan a varios módulos y los guarda en una transacción cuando forman una sola operación. Los reportes y la interfaz consumen resultados de los casos de uso. Los módulos dependen de contratos públicos en una sola dirección. Los adaptadores externos se pueden sustituir o desactivar sin impedir que se abra, edite o calcule un presupuesto.

La propuesta de **26 tablas** orienta el diseño. El esquema inicial usa 12 tablas, con el núcleo relacional y una tabla versionada que guarda el cronograma y las definiciones de fórmulas por presupuesto. Cada migración se incorpora con la funcionalidad que la necesita. Las revisiones cerradas conservan sus valores de cálculo y las migraciones conservan los presupuestos existentes.

## Reglas de código

- **SOLID.** Mantener una responsabilidad por módulo. Exponer interfaces pequeñas cuando exista una frontera real. Hacer que los servicios dependan de contratos de sus colaboradores y comprobar que sus implementaciones respeten las mismas garantías.
- **DRY.** Mantener una sola implementación para cada regla de negocio. Los cálculos de APU, parciales, pie y calendario se comparten entre la grilla y los reportes mediante los mismos casos de uso.
- **KISS.** Empezar con estructuras y nombres directos. Agregar una abstracción cuando reduzca una duplicación real o resuelva una dependencia que ya existe.
- **Máximo de 250 líneas físicas por archivo de código mantenido a mano.** Aplicar el límite a módulos Rust y archivos TypeScript o React. Permitir una excepción cuando sea imprescindible o cuando dividir el archivo dificulte entenderlo. Registrar el archivo y el motivo en la revisión del cambio.
- **Cambios localizados.** Mantener compatibles los contratos públicos y los datos guardados. Al añadir, cambiar o retirar una función, probar sus consumidores y los flujos que deben seguir operando. Si se modifica un contrato, actualizar conjuntamente sus consumidores y sus pruebas.

## Orquestación y revisión de la integración

- El orquestador asigna tres subagentes de implementación en paralelo cuando hay tareas independientes. Cada agente recibe sus requisitos, criterios de aceptación y archivos bajo su responsabilidad. El orquestador coordina los cambios a contratos, migraciones y otros archivos compartidos.
- El orquestador revisa personalmente cada entrega frente a la especificación, los criterios de aceptación y las reglas de código. Devuelve los incumplimientos al mismo agente con observaciones concretas y un máximo de tres rondas de corrección tras la entrega inicial. Si persisten, presenta al usuario el cambio, los hallazgos y la evidencia.
- El orquestador integra las entregas aprobadas y comprueba cómo interactúan en conjunto. Revisa contratos entre módulos, llamadas Tauri, migraciones SQLite, cálculos y flujos afectados. Resuelve directamente los conflictos de integración y vuelve a ejecutar las pruebas pertinentes, incluida la verificación del flujo completo afectado, antes de dar la integración por terminada.

## Tareas y criterios de aceptación

### Primera entrega · Elaborar el presupuesto

| ID | Tarea | Depende de | Se completa cuando |
| --- | --- | --- | --- |
| T01 | Precisar los criterios del presupuesto inicial y completar las reglas del proyecto. | — | Quedan escritas las escalas y el momento del redondeo para metrados, aportes, precios y parciales. Los casos de PowerCost quedan como ejemplos de prueba. |
| T02 | Crear la aplicación base en Windows y el arranque de SQLite. | T01 | La ventana Tauri abre, ejecuta un comando Rust y crea o reabre la base con su migración. Las comprobaciones de compilación, formato y longitud de archivos son ejecutables. |
| T03 | Implementar la gestión de obras, presupuestos y subpresupuestos. | T02 | Se puede crear y reabrir una obra con dos subpresupuestos. Agregar o mover títulos conserva la jerarquía, el orden y los datos guardados. |
| T04 | Implementar los catálogos y los precios por revisión. | T02, T03 | Dos revisiones usan el mismo insumo con precios distintos. Cambiar el precio de una revisión activa conserva el valor de la revisión cerrada. |
| T05 | Implementar la creación, el vínculo y la duplicación de APU. | T04 | Dos partidas enlazan al mismo análisis y conservan metrados propios. Duplicar permite cambiar una copia de forma independiente. Un precio actualizado se refleja en los análisis afectados de la revisión correspondiente. |
| T06 | Implementar metrado directo y planillas de detalle. | T03 | La cantidad directa y el total calculado de una planilla llegan a la partida por un único origen activo. Se verifican casos de planilla normal y de acero. |
| T07 | Implementar costo directo, subtotales y pie de presupuesto. | T05, T06 | Con precio S/ 10.05, los metrados 241.96 y 211.55 dan S/ 2,431.70 y S/ 2,126.08. El pie aplica los conceptos configurados y reconcilia su total. |
| T08 | Integrar la grilla, el APU inferior y la planilla de metrados. | T03, T05, T06, T07 | Seleccionar una partida actualiza el panel inferior. Al editar un metrado o un precio, se actualizan los resultados afectados y se mantiene la selección. Se verifica la distribución y los atajos de teclado. |
| T09 | Exportar el presupuesto, los APU y la relación de insumos a Excel. | T08 | Los archivos se abren en Excel y sus importes coinciden con los de la misma revisión en PowerChost. |

### Segunda entrega · Programación y calendario valorizado

| ID | Tarea | Depende de | Se completa cuando |
| --- | --- | --- | --- |
| T10 | Probar el intercambio con Microsoft Project instalado. | T02, T03 | Una prueba de integración exporta una jerarquía pequeña y recupera inicio, fin y duración. Queda documentado el mecanismo, el identificador de tarea y la disponibilidad de los días laborables para valorizar. |
| T11 | Exportar el presupuesto a Project y recuperar las fechas. | T08, T10 | Los ítems, nombres y niveles llegan a Project. Una tarea renombrada o reordenada se reconcilia con su partida mediante su identificador. Una importación inválida conserva el cronograma anterior. |
| T12 | Calcular y exportar el calendario valorizado. | T09, T11 | Los cortes distribuyen los importes por periodo con el calendario aplicable. Los importes por partida y periodo reconcilian con el presupuesto. Con el caso de referencia, cinco periodos suman 140 días y S/ 3,579,480.50. |

### Tercera entrega · Fórmula polinómica y paquete de Windows

| ID | Tarea | Depende de | Se completa cuando |
| --- | --- | --- | --- |
| T13 | Implementar índices, agrupamientos y monomios de la fórmula polinómica. | T04, T07 | Una fórmula se puede vincular a varios subpresupuestos. Los coeficientes se verifican contra una fórmula de referencia con incidencias conocidas. |
| T14 | Verificar regresiones, rendimiento y recuperación de datos. | T09, T12, T13 | Se prueba abrir y editar una obra con 5,000 partidas, se registran tiempos de carga y recálculo, y se verifica la apertura de una base de una versión anterior. Con Project cerrado, el flujo de presupuesto sigue disponible. |
| T15 | Empaquetar y probar el instalador de Windows. | T14 | Una instalación limpia crea una obra, guarda un presupuesto y abre sus reportes. Una actualización conserva las obras previas. |

T10 puede iniciarse cuando T03 esté completo. Así se comprueba el intercambio con Project mientras se desarrolla el presupuesto. T13 puede iniciarse cuando T07 esté completo.

## Evidencia de implementación

- **T01–T09.** El ejecutable de Windows creó una obra, un título y una partida. Guardó el insumo, su precio y el APU en SQLite. Al reabrir la obra, recuperó el parcial de S/ 2,431.70. Excel abrió el archivo con las hojas Presupuesto, Análisis unitarios e Insumos y leyó el parcial como número. Las pruebas Rust cubren APU compartidos, metrados normal y de acero, el pie y la protección de revisiones cerradas.
- **T10–T11.** Una prueba directa con Project de escritorio exportó dos partidas, recuperó duraciones de 1,920 y 960 minutos y rechazó un identificador de una exportación anterior. La prueba posterior desde PowerChost creó un documento nuevo en Project, recuperó las fechas de la partida y comprobó sus 1,920 minutos laborables. El puente usa enlace tardío para consultar la interfaz de automatización de una instancia que ya está abierta. Esto resolvió el error `0x80004002` que impedía reutilizarla.
- **T12.** PowerChost generó un calendario con fechas obtenidas de Project y Excel abrió el archivo exportado. Los valores de sus periodos sumaron S/ 2,431.70, el mismo parcial del presupuesto de prueba, que Excel leyó como número. Las pruebas comprueban los cinco importes de la partida observada de S/ 44,688.00, el recálculo con precios nuevos y el rechazo de duraciones obsoletas al cambiar el metrado. La prueba completa del cronograma de PowerCost de 140 días y S/ 3,579,480.50 requiere los datos de todas sus partidas y sus fechas.
- **T13.** El proceso de escritorio calculó y guardó una fórmula. Después de reiniciar, recuperó su definición y obtuvo el coeficiente 1.000 para el monomio de la muestra. Las pruebas Rust cubren agrupaciones, alcance y asignación de los decimales de los coeficientes.
- **T14.** En esta PC, la prueba de escritorio con 5,000 partidas midió 243 ms de guardado inicial, 397 ms de apertura con cálculo y 348 ms desde editar el metrado hasta ver el nuevo parcial. Son tiempos de una ejecución sobre una base temporal. La prueba de migración reabrió una base de esquema 1 y conservó los datos de programación al guardar el presupuesto.
- **T15.** El instalador NSIS x64 instaló una copia aislada 0.1.0. Se guardó la obra y se generó el reporte desde el ejecutable instalado. La actualización de prueba a 0.1.1 conservó el presupuesto y las fórmulas al abrir la misma base. Después se desinstaló la copia aislada.

## Referencias de aceptación

- [Funcionamiento observado de PowerCost](powercost-observaciones.md) para los casos de APU compartido, precios, fechas y calendario valorizado.
- [Distribución de la interfaz](ftd/distribucion-interfaz.md) para el presupuesto superior, el panel de detalle inferior y el estilo de Metrados_rj.
- [Reglas de cálculo y contrato de la primera entrega](sdd/primera-entrega.md) para las escalas, el redondeo y los comandos de escritorio.
