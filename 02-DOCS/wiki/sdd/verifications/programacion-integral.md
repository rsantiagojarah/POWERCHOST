# Verificación de Programación

Trabajo local en main a partir del commit `65cc1a1`. Las pruebas de escritorio usan WebView2 en loopback, una base temporal por ejecución y la comprobación de identidad del binario de prueba. Las fechas del ensayo de escritorio se cargan únicamente en esa base, con la aplicación de prueba cerrada.

| Área | Comprobación | Evidencia |
|---|---|---|
| Tiempos | Con metrado 2 y rendimiento 0.038, Tu permanece en 52.6316 y Nc 1, 2, 3 da 53, 27, 18 días. | `crates/programming/src/tests/planned.rs` y `scripts/schedule-smoke.cjs` |
| Project | Identidades, jornada, jerarquía, enlaces, fallo y reversión, fechas y duración propia de Project. Simulación del puente PowerShell. | `crates/programming/src/tests/planned_bridge.rs` |
| Cálculo | 70 días en 30, 30 y 10. Una partida de 32,129.56 se distribuye en 15,155.45, 15,761.67 y 1,212.44 para pesos de 25, 26 y 2. Subanálisis, filtros, cortes y pie por período. | `crates/calendar/tests/planning.rs` y sus módulos |
| Persistencia | Versiones en conflicto, conservación de metrados y APU, presentación, cuadrillas y bloqueo de informes con fechas antiguas. | `src-tauri/src/advanced/programming/tests.rs` y `scripts/schedule-checks.cjs` |
| Interfaz | Alta y orden de presentaciones, comparación, eliminación de serie, cancelación y guardado de cortes, vista previa y llamada de impresión interceptada, cinco calendarios y dos curvas. Tres aperturas del ejecutable de prueba por ejecución. | `scripts/schedule-smoke.cjs` |
| Excel | Cinco archivos generados a través de Tauri, lectura de celdas, códigos de texto, fechas de gráfico, períodos distintos y obra de un día. | `scripts/schedule-checks.cjs` y `crates/reports/tests/planning_grid.rs` |

## Revisión independiente

Se corrigieron el borrado de la referencia anterior al actualizar, la aceptación de cortes incompatibles con el intervalo actual, la escala de fechas de Excel y el reparto independiente de componentes del pie. La revisión de datos detectó que el intervalo importado podía excluir partidas. Se añadió validación previa a la importación. Se amplió la cobertura para releer un cronograma antiguo y para rechazar un cambio ocurrido durante la confirmación.

## Resultados

La compilación de la interfaz y de los ejecutables de depuración y lanzamiento terminó correctamente. Pasaron 190 pruebas de Rust y cinco pruebas de series en Node. Una prueba de Office quedó omitida. La última ejecución de escritorio comprobó los cinco libros, la repetibilidad de los informes y el bloqueo de una escritura con versión antigua. Los 347 archivos revisados cumplen el límite de líneas. El formato de los archivos Rust de Programación pasa. La comprobación global señala una diferencia previa en la llamada que construye la fila IGV de `crates/domain/src/footer.rs`.

## Ensayo autorizado con Microsoft Project de escritorio · 20 de diciembre de 2026

Después de la batería automática se ejecutó una prueba adicional desde la ventana de POWERCHOST con una base temporal y Microsoft Project real. Se exportó un documento nuevo con nueve filas, dos subpresupuestos, dos títulos, dos partidas e hitos. Se comprobó la identidad del documento y de las dos tareas antes de cada edición externa. Los documentos anteriores quedaron abiertos, con sus cantidades de tareas y estados de guardado previos.

- El cartel empezó el 21/12/2026. Al cambiar su duración externa de 2 a 3 días, el fin pasó del 22 al 23 de diciembre. POWERCHOST conservó Dur en 2 y actualizó Dur Project a 3. Al restaurarlo, ambas columnas volvieron a 2.
- Se añadió una relación de fin a comienzo entre cartel y caseta. Actualizar Project cambió la caseta de 53 a 18 días con tres cuadrillas y de vuelta a 53 con una. La relación se conservó en ambas actualizaciones. El hito final coincidió con el cierre del cronograma.
- El horizonte final del 20/12/2026 al 05/03/2027 cubrió 76 días en cortes de 30, 30 y 16. El valorizado sumó S/ 258,803.92, S/ 68,088.76 y S/ 37,139.32, con total de S/ 364,032.00 y avance acumulado de 100 %.

La lectura inicial de fechas tardó decenas de segundos en este caso. Los archivos de Excel se comprobaron mediante su contenido, sin abrir Excel ni enviar trabajos a una impresora física. Las reglas adoptadas se detallan en la [guía de uso](../progress/programacion-integral.md).

## Vista de Gantt y rendimiento · 20 de diciembre de 2026

Se obtuvo una plantilla vacía a partir de una copia de ejemplo.mpp. Se retiraron las tareas y los datos de obra y se comprobó que no hubiera recursos. La aplicación integra el archivo de `crates/programming/assets/POWERCHOST.mpp`. La exportación usa una copia temporal de la plantilla. Los dos originales de referencia conservaron sus huellas SHA-256.

- Desde la aplicación se comprobó el viaje de ida y vuelta con dos partidas. Se conservaron los vínculos, los costos y las duraciones esperadas. La primera lectura tardó 2,41 segundos y la última 0,37 segundos.
- Se alimentó el puente de Project con la jerarquía, códigos, tiempos y costos del XML, en un nuevo documento de 217 filas. Se contrastaron las fechas de las 167 partidas y los nombres, niveles, importes y minutos de las filas 3 a 216 sin diferencias. El resumen dio 70 días calendario, 60 laborables y 2 754 561,76 de costo directo. La última exportación de control tardó 133,95 segundos y la lectura 20,99 segundos. Los tiempos dependen de la carga del equipo.
- Coincidieron los 12 anchos de la tabla Entrada. Se revisaron visualmente el Gantt, las columnas y los tipos de letra del resumen, subpresupuesto, títulos y partidas. El formato de celdas se aplica por nivel, porque no sobrevive a borrar las tareas de la copia.
- El título del control identifica la prueba. A diferencia del XML, el hito final está vinculado al fin de los subpresupuestos. Los vínculos de POWERCHOST se guardan en Texto30. No se certificaron todas las preferencias locales, impresoras, versiones de Office ni obras mayores.
- Pasaron 196 pruebas automáticas de Rust, cinco de series, la validación de 350 archivos y las compilaciones de interfaz, depuración y lanzamiento. La prueba interactiva de Office se ejecutó por separado durante la integración.

## Optimización de intercambio · 20 de diciembre de 2026

Se midió el puente de Project en el mismo equipo y con las mismas 217 filas. La exportación de referencia tardó 54,48 s y la última con formato por grupos, 47,30 s. La parte de formato pasó de 8,55 s a 3,21 s. Estas son ejecuciones individuales y varían según la carga del equipo. El control verificó los 12 anchos, el costo directo de 2 754 561,76, el plazo de 70 días calendario y las fechas de las 167 partidas. No se encontraron diferencias en nombres, niveles, importes ni minutos de las filas 3 a 216.

Para aislar el tiempo de lectura se alternaron cuatro pares de consultas sobre un único documento de control abierto, sin recursos asignados. Se invirtió el orden en cada par. La medición excluye abrir Project, mostrar la revisión y guardar el presupuesto.

| Lectura | 1 | 2 | 3 | 4 | Mediana |
|---|---:|---:|---:|---:|---:|
| Anterior, ms | 3223 | 2796 | 2498 | 4033 | 3009,5 |
| Optimizada, ms | 2171 | 2079 | 2878 | 3083 | 2524,5 |

Las ocho respuestas coincidieron con la referencia completa, incluidos 1125 registros diarios. Cada consulta vuelve a leer el documento. Solo se comparten intervalos idénticos del mismo calendario dentro de la consulta, después de validar cada partida. Si el conjunto de recursos es desconocido o tiene entradas, se conservan las comprobaciones de asignaciones por tarea. La confirmación vuelve a consultar Project.
