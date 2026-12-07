# Progreso de disposición de pantallas

## Autorización y preparación — 2026-12-06

El usuario aprobó los cuatro esquemas con «implementalo asi». Se prepararon el plan, contratos y tareas; analyze devuelve PASS. rsc calcula tier 1 para los archivos previstos. Se preservan los cambios anteriores del usuario. El trabajo continúa en main según la instrucción explícita del proyecto.

## Decision queue

Sin decisiones pendientes.

## T001 — Prueba previa

La prueba real de escritorio falló inicialmente por siete opciones globales en lugar de cuatro. Los recorridos independientes fallaron por falta de la barra del presupuesto y de los tres bloques de fórmula. Los fallos fueron de aserción/elementos requeridos, no de importación. Las ejecuciones sin permisos de conexión a WebView2 no se contaron como RED.

## T002–T004 — Implementación e integración

Tres desarrolladores trabajaron en archivos propios con contratos congelados. Principal incorpora carpetas jerárquicas, obras y subpresupuestos con administración de revisiones. Presupuesto conserva divisor y detalle vinculado y añade barra de accesos y pestañas inferiores. Fórmula y Programación reorganizan las áreas sin alterar las API de cálculo.

El recorrido integrado pasó con Tauri y SQLite aislado: navegación, carpeta vacía, selección, cambio de subpresupuesto, análisis, Insumos/Pie, fórmulas pendientes, guardado, programación/calendario, revisión cerrada y reapertura. La versión reforzada comprueba cada herramienta a 1920 × 1080 y 960 × 620. Evidencia: `.rsc/qa/layout-CfF2xx` (antes del recibo de sesión añadido al probador).

## T005 — Revisión y fortalecimiento de la prueba

La primera revisión independiente no encontró defectos del runtime de la interfaz. Sus tres hallazgos de evidencia se confirmaron y corrigieron: ancho fijo que rechazaba una columna válida, herramientas no verificadas en ambas resoluciones y modo parcial desconocido aceptado. La prueba corregida pasó y el control que oculta herramientas solo a 960 falló por la aserción esperada. El modo desconocido y la combinación de mutación con recorrido parcial se rechazan antes de abrir procesos.

Las regresiones de escritorio pasaron para presupuesto/Excel/fórmula/reapertura, APU/copia/unidades/inserción, ficha de proyectos, importación, reemplazo, catálogo y cierre. Se ajustaron los selectores a los nombres visibles y a la nueva ubicación de los controles, conservando las aserciones de datos y cálculos.

## Incidencia del probador y recuperación

Un intento de comprobar el release usó la base habitual porque el backend anterior ignoraba el directorio de prueba en producción. Se detuvo la ejecución, se guardó una copia y se retiraron únicamente la obra y los cuatro insumos añadidos, comprobando IDs, ausencia de uso compartido y revisión esperada. La comparación posterior verificó que las filas restantes de las 16 tablas son idénticas a la copia filtrada; integridad y claves externas son válidas. Solo avanzó el contador de guardado de 3 a 4. Informes y copia locales: `.rsc/qa/database-cleanup-inspection.json`, `database-cleanup-verification.json` y `database-before-test-cleanup.sqlite3`.

Se corrigió la causa: producción rechaza expresamente el directorio de prueba antes de abrir datos; depuración emite un recibo único bajo el directorio efectivo. El helper comprueba ese recibo antes de entregar una página a las fixtures. Las pruebas negativas son funciones puras y archivos propios; no lanzan producción. Rust observó RED en rechazo/recibo y después siete pruebas del paquete pasaron. El probador también rechaza rutas ajenas, recibos ausentes o antiguos, y acepta el recibo vigente sin procesos en sus unit.

También se retiraron, con transacción y comprobaciones de revisión/propiedad, las reservas de numeración y el recibo interno correspondientes exclusivamente a la obra de prueba. Se preservó la numeración previa y se repitió la comparación de las 16 tablas restantes, integridad y claves. El contador de guardado queda en 4.

## T006 — Recibo y sincronización de arranque

Un CDP disponible antes de terminar setup producía un rechazo prematuro por recibo todavía ausente. La espera ahora admite la llegada del recibo durante un plazo acotado y lo exige antes de entregar la página. La revisión focal confirmó y corrigió revalidación posterior de plazo/vida y lectura bloqueada. El control de filesystem bloqueado observó RED y después GREEN por temporizador independiente; el unit también cubre proceso terminado durante lectura. Se conserva el cierre de navegador e hijo en error.

## Cierre T005 — 2026-12-06

T001–T006 completos. La revisión de integración concluyó sin hallazgos en su tercera ronda; la revisión de sincronización también concluyó sin hallazgos en la tercera. Los ocho hallazgos únicos quedaron corregidos y sus resultados se registraron en el ledger local.

Pasaron los comandos de config.yaml, compilación del ejecutable, auditoría de producción (cero vulnerabilidades) y las regresiones de escritorio. El recorrido final con las protecciones vigentes pasó en `.rsc/qa/layout-Bh2fsf`: cuatro pantallas, datos reales de prueba aislados, herramientas en ambas resoluciones, revisión cerrada, guardas y reapertura. El ejecutable compilado tiene SHA-256 `B02E04ACE1AA3B1AA6B6F207E46E44847C72CB5B3A4B9C14B26DA5D568BF8C78`.
