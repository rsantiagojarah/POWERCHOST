---
author: rj
branch: main
status: done
---
# Deshacer y rehacer en PowerChost

## Intención
Recuperar el último cambio confirmado con Ctrl+Z como en Metrados_rj. Ofrecer Ctrl+Y, Ctrl+Mayús+Z y botones para rehacer.

## Alcance
Historial en memoria del espacio de trabajo, con hasta 50 operaciones. Incluir edición de partidas, metrados, análisis, insumos, precios, reemplazos e importación de insumos. Respetar el editor de texto y los diálogos. Guardar marca el punto limpio. Evitar que el historial revierta revisiones protegidas o escrituras independientes en la base. Las fórmulas y la programación tienen guardado propio.

## Comprobación
- [x] Reproducir la falta de deshacer en escritorio y comprobar los atajos, botones y edición de texto.
- [x] Probar operaciones consecutivas, cambios nuevos tras deshacer, recálculo, guardado y reapertura.
- [x] Comprobar el límite y las protecciones, compilar y revisar el cambio.

## Evidencia
Metrados_rj usa una pila de operaciones y marca el punto guardado en app/metrado/window.py. PowerChost recibe los cambios del presupuesto en useWorkspace.

La prueba de escritorio workspace-history-smoke falló antes del cambio porque Ctrl+Z dejó el metrado en 12 en vez de restaurar 2. Pasó con la nueva compilación. Verificó edición nativa, botones, atajos, eliminación y recuperación de una partida, cambio del total entre 230 y 460, guardado y reapertura con SQLite aislado. Captura local en .rsc/qa/history-5SDDiL/historial.png.

Pasaron las cuatro pruebas de workspace-history-unit y las pruebas de escritorio de importación y reemplazo de insumos, títulos, catálogo de análisis, acciones de insumos e intercambio de obras. Para probar la selección de APU fue necesario limitar al buscador de insumos las reglas de columnas que reducían la tabla de análisis a 36 píxeles.

La revisión de nivel 1 terminó sin hallazgos abiertos. Se reprodujo y corrigió el total anterior que reaparecía al deshacer un metrado tras F5. El guardado protege el cierre y la creación de revisiones y subpresupuestos para conservar referencias de fórmulas. Una prueba con un archivo real de obra confirmó que la importación conserva los recálculos pendientes e inicia un historial nuevo.

Pasaron la compilación de escritorio con Tauri, TypeScript, el control de 250 líneas y la revisión de espacios de Git. Sin escáner de seguridad configurado en el proyecto. Se actualizó target/standalone/PowerChost.exe y se comprobó la respuesta de su ventana.

## Siguiente
Usar Ctrl+Z tras confirmar una edición de presupuesto con Enter. Ctrl+Y vuelve a aplicarla.
