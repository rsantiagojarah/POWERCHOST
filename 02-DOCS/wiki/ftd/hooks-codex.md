---
status: verified-locally
branch: main
---
# Hooks de memoria de Codex durante compilaciones

## Intención y alcance

Evitar el aviso `hook timed out after 5s` durante las compilaciones de PowerChost. El diagnóstico de rsc 4.3.0 informó que la instalación estaba sana. La configuración local de los siete eventos de memoria de Codex había vuelto al estado anterior a la [optimización de Git para Windows](hooks-memoria-rapidos.md). Su contenido coincidía con la copia original del 14 de diciembre.

## Comprobaciones del 21 de diciembre de 2026

- [x] El instalador detectó siete comandos pendientes. Antes de corregirlo, la prueba del nuevo límite falló porque recibió 5 en lugar de 15.
- [x] La precarga volvió a resolver el ejecutable nativo de la misma instalación de Git. El perfil de edición sobre PowerChost midió 410 ms, con seis consultas a Git que incluyen el estado del repositorio y las huellas de los archivos.
- [x] La prueba de contratos de memoria verificó cambios, commits e identificación del directorio de trabajo. Con tres sesiones concurrentes y nueve muestras por variante, la mediana del comando original fue de 2 448 ms y la del optimizado de 1 330 ms.
- [x] Con la precarga ya aplicada, tres sesiones concurrentes y carga adicional, los eventos de consola tardaron entre 11 538 y 11 939 ms y los de edición entre 5 710 y 5 813 ms. El tiempo de arranque bajo carga excedía los cinco segundos disponibles.
- [x] El instalador aplica un límite de 15 s a los seis comandos de memoria que tenían 5 s. Preserva el cierre de sesión de 3 s y los tres comandos ajenos de 10 s. No cambia los límites personalizados restantes. Las pruebas unitarias pasaron y otra ejecución encontró cero cambios pendientes.
- [x] Una nueva prueba con tres repositorios aislados, 48 archivos modificados de tamaños equivalentes a los del proyecto y ocho tareas de carga produjo 21 respuestas JSON válidas y escrituras de diario verificadas. El máximo fue de 4 072 ms. Se comprobaron inicio, petición, edición, consola, compactación, fin de turno y cierre.

- [x] Al repetir con nueve tareas de carga se validaron los otros 21 registros. Cinco invocaciones duraron más de 5 s. La mayor tardó 5 425 ms. Ninguna excedió el límite configurado.

## Comprobación del cliente a las 22 horas

El 21 de diciembre, a las 21:58, la configuración de este proyecto conservaba los seis límites de 15 s y la precarga de Git. El instalador informó cero cambios pendientes. No se encontraron otros archivos de hooks de usuario o de sistema, ni definiciones duplicadas en la configuración del usuario.

La sesión de terminal empezó antes de aplicar el cambio. A las 22:00:16, 22:00:25 y 22:00:26, la observación de procesos de PowerShell y Node mostró tres ejecuciones del evento de consola sin la precarga de Git. La sesión seguía usando la definición previa. El diario se actualizó tras los eventos que terminaron, pero esto por sí solo no identifica el comando cargado. La configuración instalada y la que usa la sesión se comprobaron por separado.

## Activación y recuperación

El instalador conservó los respaldos de cada paso en `.rsc/backups/git-runtime`. La [guía de confianza de Codex](https://learn.chatgpt.com/docs/hooks#review-and-trust-hooks) indica que se deben revisar y autorizar las definiciones modificadas antes de su ejecución. No se alteraron los registros de confianza.

1. En la terminal de Codex, abrir `/hooks` para revisar los comandos del proyecto. Si aún aparecen los anteriores, cerrar y volver a abrir Codex en PowerChost al terminar las tareas en curso.
2. Revisar los siete eventos de memoria de Windows. Deben incluir `rsc-git-runtime.cjs`, la precarga de Git que acompaña al proyecto. Autorizar las definiciones revisadas en el cliente.
3. Verificar que el siguiente evento de consola lance Node con esa precarga y que el diario de la sesión se actualice. Esta verificación automática queda pendiente hasta que el cliente cargue y autorice los cambios.

Si rsc vuelve a generar su configuración, `node scripts/install-rsc-git-runtime.mjs` informa cuántos comandos necesitan corrección. La opción `--apply` guarda una copia y aplica las correcciones. Conviene revisar en Codex las definiciones resultantes.
