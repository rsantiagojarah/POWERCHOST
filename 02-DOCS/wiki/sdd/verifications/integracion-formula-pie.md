# Integración local del pie y la fórmula polinómica

## Alcance y plan

Conservar ambos trabajos sin commits, ramas nuevas ni escritura sobre las bases de usuario. Comparar los importes del pie, el selector de subpresupuestos y el cálculo polinómico. Ensayar cierres, migración y reportes en datos sintéticos de la tercera copia. Solo se abrirá la demo si se verifica la identidad de la base de prueba.

## Casos de aceptación

En la base de prueba del motor, los costos directos de los dos subpresupuestos son 30 y 60. El mismo diseño de pie se evalúa una vez por el alcance. Con diseños individuales, se suman los importes de los subpresupuestos seleccionados. En modo solo resumen, los subpresupuestos explícitos se consideran a costo directo. Los importes originales no se modifican al excluir conceptos de la fórmula.

La interfaz debe conservar la creación vacía, los dos agrupamientos, los símbolos y el aviso de fórmula incompleta. El cierre descartando un símbolo no guardado debe recuperar el último valor guardado tras reabrir el ejecutable. Deben conservarse las fórmulas de una base sintética anterior al pie personalizado.

## Resultados

**Resultado del 20 de diciembre de 2026** · Aprobada la matriz local de integración. El ensayo usa la copia `.worktrees/integracion-formula-pie` en el punto común `2ac0a65`, con HEAD separado (sin rama nueva). Los registros, las capturas y los libros de target eran temporales. Se retiraron las bases sintéticas después del ensayo.

| Prueba | Resultado observado | Evidencia local |
|---|---|---|
| Preservación | Coinciden las 82 huellas SHA-256 de los archivos de origen, 47 del pie y 35 de fórmula. Se combinaron los cambios coincidentes de `ui/src/app.tsx` y `02-DOCS/wiki/index.md`. | `target/origenes.csv` |
| Compilación | TypeScript y Vite compilaron. Tauri compiló en depuración con recursos integrados. La prueba contrastó el recurso `index-B3R2arN1.js` con el cargado en la ventana. | `target/compilacion.log`, `ui/dist/index.html` |
| Cálculo | Pasaron los siete casos de integración de cargos, exclusiones, alcances, desagregado, validación y administración directa. El desagregado común de 20 se cuenta una sola vez para la selección. | `crates/formula/tests/footer_integration.rs`, `target/matriz-rust.log` |
| Solo resumen y diseño común | En Infraestructura, el selector mostró 100 000,00 y 135 700,00 según el alcance. Con ambos subpresupuestos, el índice de gastos quedó ausente en solo resumen y sumó 39 604,80 con el diseño común. | `target/escritorio.log` |
| Pies individuales | Infraestructura con costo directo 100 000,00 y total 147 500,00. Arquitectura con 164 032,00 y 193 581,36. El selector reprodujo las dos filas y columnas del pie. | `scripts/integration-smoke.cjs` |
| Ignorar en Polinom. | Los gastos generales de Infraestructura son 20 000 y el desagregado de Arquitectura aporta 2 × 10. Al volver a incluir la utilidad de Infraestructura, el IU 05 pasó de 20 020 a 25 020. El total de Infraestructura siguió en 147 500. | `scripts/integration-footer.cjs` |
| Diseño posterior al alta | Un subpresupuesto sin ficha propia aceptó editar el 10 % heredado a 20 %. La hoja resumen conservó el 10 %. Al separar un diseño común editado a 15 %, la copia individual recibió 15 %. | `target/diseno-previo.log`, `target/escritorio.log` |
| Creación y selección | Código automático, descripción, asignación inicialmente vacía incluso al reabrir, selección explícita, restauración de casillas, reutilización del mismo subpresupuesto y retiro de ítem. Un IU único da factor 1.000. Se rechazaron código duplicado y versión obsoleta. | `target/formula-smoke.log`, `scripts/formula-smoke.cjs` |
| Agrupamiento preliminar | Al agrupar 29 y 34, el primero acumula 0.984 % y el hijo deja de tener monomio. Desagrupar lo recupera. Tomar 29 y sumar a 34 invierte la raíz con factor 0.010. | `scripts/formula-smoke.cjs` |
| Monomios | Subir y bajar cambian también el orden preliminar. El grupo G de 34 y 39 resulta en 0.180 con participaciones de 5.56 % y 94.44 %. | `scripts/formula-smoke.cjs` |
| Impresión | Ambas vistas se comprobaron en modo impresión. La fila sin símbolo queda en blanco, aparece el aviso y la expresión es `K = 0.180*(Gr/G0)`. | `scripts/integration-smoke.cjs` |
| Excel | Se comprobó el ZIP y se leyeron las celdas XML de las dos hojas de forma independiente. Factor numérico 0.18, participaciones 0.0556 y 0.9444, total 1, misma expresión, acumulado 0.00984, incidencia propia 0.00274 e hijo 29 con 0.0071. | `crates/reports/tests/formula.rs` |
| Cierre sin guardar, símbolo | Se cambió G por TEMP. Cancelar conservó TEMP. Cerrar sin guardar y reabrir recuperó G y los dos pies. | `target/escritorio.log` |
| Cierre sin guardar, pie | Se cambió 20 % a 30 %. Cancelar mantuvo 30 % y el total calculado de 159 300,00. Cerrar sin guardar y reabrir recuperó 20 %, 147 500,00 e IU 05 con 20 020,00. | `target/escritorio.log` |
| Persistencia y migración | Se reconstruyó el esquema v5 en una base temporal. La apertura en v6 y una edición de pie conservaron los porcentajes iniciales en la migración y el contenido y versión 2 de la extensión de fórmulas. La base sintética final pasó la comprobación de integridad de SQLite. | `crates/storage/src/tests/footer.rs` |
| Regresión | Guardar, cerrar y reabrir, presupuesto, análisis de precio unitario de S/ 2 431,70, exportación y navegación a 960 × 620 y 1920 × 1080. | Registros `window-close-smoke.log`, `desktop-smoke.log` y `layout-smoke.log` en `target` |

## Comprobaciones y correcciones en esta copia

- La suite Rust completa en modo optimizado, con las versiones fijadas y sin red, dejó 167 pruebas correctas, ninguna fallida y una omitida por requerir Microsoft Project de escritorio. Pasaron las tres pruebas de estructura de Node, las comprobaciones de rutas y recibos de sesión, el formato Rust, la revisión de espacios de Git y el límite de 250 líneas en 301 archivos.
- La primera ejecución falló al contar el desagregado excluido, al usar el pie general en diseño individual y al añadir cargos en solo resumen. Los registros de los casos fallidos se conservan en `target/previo.log` y `target/diseno-rust-previo.log`. Las correcciones de cálculo están en `crates/formula/src/source.rs`, `crates/domain/src/footer.rs` y `crates/domain/src/footer_eval.rs`. Se rechazan variables duplicadas y fórmulas vacías, salvo la fila de costo directo y la reserva EX sin concepto del asistente.
- `ui/src/footer-data.ts`, `ui/src/footer-view.tsx` y `ui/src/formula-scope.tsx` calculan sobre el subpresupuesto seleccionado. Se evita mostrar 264 032 de toda la obra al elegir Infraestructura. La edición crea la ficha individual faltante y la eliminación distingue referencias completas de variables y separadores.
- Los controles de escritorio arrancan el ejecutable local de depuración y verifican el recibo antes de sembrar datos. Las pruebas usaron puertos efímeros de 127.0.0.1. La demo manual usa la interfaz integrada, sin servidor Vite ni depuración remota. No requiere el puerto 1420.

## Cómo repetir la prueba

Con el ejecutable de depuración de Tauri y la interfaz integrada, ejecutar `node scripts/integration-smoke.cjs --demo` para preparar una base sintética nueva. El ensayo necesita Playwright y WebView2. Para abrir el resultado, usar el lanzador `scripts/abrir-demo-formula.ps1` con el nombre de la carpeta recién generada como parámetro `-Carpeta`. El lanzador selecciona el directorio de prueba y el perfil aislado.

1. En **Subpresupuesto → Pie de presupuesto**, elegir Infraestructura y Arquitectura sucesivamente. Comparar los importes con **Fórmula polinómica → PIE → Insertar SubPpto**.
2. En **VAC**, confirmar que no hay asignaciones. En **0522**, probar el agrupamiento de los cuatro índices de Infraestructura. En **G**, revisar el informe, la fila sin símbolo y la expresión incompleta.
3. Para repetir el descarte, editar G con doble clic, pulsar Intro y cerrar la ventana. Cancelar conserva el borrador. Cerrar sin guardar y reabrir con el lanzador recupera lo guardado.

## Decisiones y límites

La hoja resumen usa sus propias líneas. En la fórmula se acumulan los pies individuales de la selección y se evalúa una sola vez el pie común. Con pie solo en resumen, las selecciones explícitas usan costo directo. Se conserva la interpretación histórica de las fórmulas antiguas sin selección explícita. El IU 05 es una asignación de prueba de gastos y utilidad. El IU 29 se muestra sin descripción porque falta en el catálogo disponible.

Son decisiones de integración local. Siguen pendientes de contraste con PowerCost los umbrales de color, los empates de redondeo, los factores de cero milésimas y las jerarquías de más niveles. No se aplicaron reglas normativas nuevas ni se calculó un valor numérico de K sin series históricas. Se comprobó la presentación de impresión sin enviar trabajos a una impresora. Vite advirtió del tamaño de un paquete de 527,32 kB. La revisión local clasificó el conjunto como nivel 2 por la migración v6 del pie. La aprobación para publicación queda fuera del ensayo.
