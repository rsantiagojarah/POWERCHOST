---
author: Ronald Jara
branch: main
status: in-progress
---
# Hooks de memoria dentro de su límite

## Intención
Corregir los avisos repetidos «hook timed out after 5s» conservando el registro automático de contexto y sus controles. El usuario autorizó la corrección después del diagnóstico.

## Alcance
Optimizar el arranque de Git for Windows en los hooks de memoria mediante una precarga local, con respaldo y aplicador reproducible. Ejecutar directamente el binario de la misma instalación, evitando el intermediario cmd/git.exe. Conservar el núcleo de rsc 4.2.8, sus datos de sesión, seguimiento de cambios, atribución de commits, aislamiento de worktrees y límites de espera. La configuración automática pendiente de rsc queda fuera de este cambio.

## Comprobación
- [x] AC1: Demostrar que Windows usa el intermediario y que la precarga resuelve Git al binario nativo de esa misma instalación; comprobar idempotencia y compatibilidad.
- [x] AC2: Mantener metadatos, cambios entre turnos, commits propios, cancelación de sesión y ubicación de worktrees.
- [x] AC3: Ejecutar hooks reales con escritura en repositorios aislados y comprobar tiempos menores a 5 s con tres sesiones concurrentes.
- [x] AC4: Revisión independiente, sintaxis, longitud y diagnóstico del harness; dejar la corrección local aplicada con respaldo.

## Evidencia
Base: `f07e47cdb391afb61221c6dacb21c51a3d1e4397`. doctor de rsc 4.2.8: healthy. .codex/hooks.json mantiene 5 s para memoria (3 s al terminar sesión); los avisos de 5 s corresponden a esa rutina. Un perfil de solo lectura encontró 15 procesos Git y 2.248 ms en el núcleo. Con tres procesos PowerShell y consultas concurrentes, sin escritura del diario, se midieron 4.680–4.754 ms: margen insuficiente bajo carga. Se observaron consultas repetidas de ubicación y rama y una comprobación de commit anterior a consultarlo de nuevo.

La medición de ejecutables confirmó un costo evitable por proceso: cmd/git.exe tuvo mediana 101,05 ms y mingw64/bin/git.exe, 65,95 ms. Se descartó modificar el núcleo de memoria, que participa en el aislamiento y cuya ruta recibe tier 2. El núcleo no fue modificado. El cambio final solo optimiza el arranque de los mismos comandos Git: riesgo observado tier 1, también para .codex/hooks.json.

La prueba de resolución falló primero porque no elegía el binario nativo, y luego pasó con la precarga. Comprueba el primer Git elegido por el usuario, instalación no compatible, otro sistema y llamadas repetidas. La prueba del instalador pasó: mismos eventos, límites, comandos de otros sistemas y hooks ajenos; entrada intacta e instalación idempotente. Existe una alternativa funcional cuando el script no está disponible en otra rama.

La regresión del núcleo original pasó con la precarga en `%TEMP%/powerchost-hook-memory-x1nl9H`: metadatos persistidos, cambios nuevos entre turnos, commits propios excluyendo importaciones automáticas, cierre de sesión, base inexistente, HEAD separado y worktree independiente. Conserva las 15 consultas y su semántica; el registro medido tardó 645 ms frente a 1.626 ms antes en el mismo escenario de contratos.

Hook completo mediante PowerShell, entrada JSON real y escritura de diarios en tres repositorios temporales: nueve muestras por variante, tres sesiones concurrentes y orden alternado. `%TEMP%/powerchost-hook-latency-hlwv67/latency.json`: sin precarga mediana 1.444 ms y máximo 1.578 ms; con precarga mediana 1.232 ms y máximo 1.416 ms. Todos los registros conservaron HEAD, base, commits y archivos correctos.

Instalación local aplicada a siete comandos Windows. Respaldo: `.rsc/backups/git-runtime/0a990b5fd904adec6ee91ddfc5cc04f35adccaa1105f503179b29756595b8769.json`. where.exe confirmó que Git se resuelve primero a `C:/Program Files/Git/mingw64/bin/git.exe`; versión y datos completos de compilación idénticos a los del intermediario (2.49.0.windows.1). Archivos de código dentro del límite: 211 comprobados. doctor tras instalar: healthy. El SHA256 del núcleo sigue siendo `4f457fa1ceabadd88cfd1a4de2345731b1acc451a63a1a175dc7e6df3205a030`, idéntico al paquete instalado de rsc. No se ejecutó la compilación ni la suite de PowerChost porque no cambiaron su código, motor o dependencias.

Revisión r1: tres should-fix, consolidados y confirmados por tres verificadores independientes. Se corrigieron el reconocimiento por subcadena de comandos personalizados, la resolución de una junction del primer Git y la aceptación de un diario anterior en la medición. La nueva prueba de comandos parte siempre de un fixture legado independiente de la configuración instalada. Las pruebas de comentario y junction fallaron antes y pasaron después. La variante --mutate-noop del benchmark fue rechazada por no escribir el marcador de esa invocación. Evidencia: `.rsc/qa/hooks-memoria-rapidos-verificacion.md` y reportes de revisión.

Código final r2: contratos del núcleo correctos en `%TEMP%/powerchost-hook-memory-CoLnFV`, registro medido 678 ms. Medición con marcador nuevo exigido en cada escritura: `%TEMP%/powerchost-hook-latency-F6TA4k/latency.json`, tres sesiones concurrentes y nueve muestras por variante; base mediana 1.508 ms y máximo 1.584 ms, optimizado mediana 1.268 ms y máximo 1.295 ms. Revisión r2 limitada a las correcciones: cero hallazgos abiertos, cerrados los tres casos. El revisor repitió las dos unidades y las pruebas positiva/negativa de latencia: `%TEMP%/powerchost-hook-latency-Fkg91G`, mediana optimizada 1.174 ms y máximo 1.196 ms. La variante sin escritura falló exactamente por el marcador antiguo. Informe: `.rsc/qa/hooks-memoria-rapidos-review-r2.md`. Ambas rondas registradas en el ledger.

Activación en el cliente: [Codex requiere revisar y confiar las definiciones modificadas por su hash](https://learn.chatgpt.com/docs/hooks#review-and-trust-hooks). No se modificó ni se evitó esa política. El usuario contestó que no ve ningún aviso. La lectura de config.toml confirmó entradas de confianza para este proyecto; no se modificaron sus hashes ni se afirmó que correspondan a las definiciones nuevas. Queda pendiente que el usuario revise los hooks en Configuración → Hooks y observar la ejecución desde el cliente, separada de las pruebas directas que ya pasaron. Un futuro sync de rsc puede regenerar su configuración: el aplicador versionado permite reinstalar esta precarga de forma idempotente, con nuevo respaldo y revisión de confianza si cambia la definición.

## Siguiente
Código revisado, instalado y probado. Revisar y autorizar los hooks actualizados desde Configuración → Hooks de Codex; comprobar su ejecución automática y entonces cerrar el estado del documento.
