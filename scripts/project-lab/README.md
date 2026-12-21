# Prueba local de exportación de programación

La rama `pruebas/exportacion-project` contiene un ensayo con las 217 filas de `ejemplo.xml` del escritorio. No cambia el exportador de la aplicación. El archivo aporta jerarquía, duraciones e importes. Se usa su fecha inicial y se dejan calcular las fechas de las partidas a Project. Se crean identificadores exclusivos para la prueba.

## Repetir

Desde la raíz de la rama, con Windows PowerShell y Project abierto para las pruebas MPP. Dejar Project libre durante la prueba, porque la aplicación de formato utiliza la selección activa. Cada ejecución usa su propia carpeta bajo `target/project-lab`. Las copias contienen datos del ejemplo y deben permanecer locales.

- `powershell.exe -NoProfile -Sta -File scripts/project-lab/run.ps1 -Method Xml` escribe un XML de datos sin utilizar Project.
- `powershell.exe -NoProfile -Sta -File scripts/project-lab/integrated.ps1` ejecuta el exportador de la aplicación con Project abierto. Falla si usa el respaldo. Comprueba la lectura, actualiza la partida 01.02.02 de 53 a 18 jornadas y la restaura. Cierra solo el documento de prueba identificado.
- El mismo comando con `-Method Classic` crea un MPP con la carga por tarea de POWERCHOST. Con `-Method Hybrid` añade datos XML a una copia de la plantilla, confirma los hitos y aplica los nombres después de la tipografía. Ese XML intermedio contiene nombres provisionales.
- `powershell.exe -NoProfile -Sta -File scripts/project-lab/compare.ps1 -Classic ID1 -Hybrid ID2` vuelve a abrir los archivos en solo lectura. Sustituir los identificadores por los nombres de las dos carpetas de salida. Con `-InspectView` permite ver cada archivo durante la comparación.
- `cargo test --offline --locked -p powerchost-reports --test planning_export_latency -- --ignored --nocapture` mide cinco escrituras de una tabla de tiempos de 217 filas y ocho columnas. Verifica los archivos por lectura independiente fuera del intervalo medido.

## Alcance

Medir por separado conexión, generación del XML, carga en plantilla con cálculo y formato, y guardado. El método clásico no utiliza el XML que el ensayo genera como control. Las comprobaciones de lectura y reapertura no forman parte de la latencia de exportación. La prueba de Project depende de su instalación local y del ensamblado de interoperabilidad de Office instalado.

Se comparan vista, tabla, columnas, calendario, moneda, jornada y campos de las tareas, incluidos el estado de hito, costos, fechas, jerarquía, predecesoras e identificadores normalizados. Se comprueba que el lector recupera las partidas y que el actualizador no propone cambios. El hito final se vincula como en POWERCHOST. No se evalúan todos los ajustes visuales ni escenarios con otros calendarios o configuraciones de Office.
