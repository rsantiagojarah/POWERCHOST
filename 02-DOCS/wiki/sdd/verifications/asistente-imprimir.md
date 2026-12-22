# Asistente para imprimir · comprobaciones del 21 de diciembre de 2026

## Recorrido de uso

En una revisión con importes calculados, abrir **Asistente para imprimir** junto a **Exportar Excel**. Elegir la carpeta y marcar los informes. **Aceptar** genera los archivos y muestra cuántos se guardaron. La opción **Metrados** permanece deshabilitada. Si un archivo ya existe, elegir otra carpeta o renombrar antes ese archivo.

## Pruebas

La compilación de producción de PowerChost terminó correctamente. Pasaron 221 pruebas del espacio de trabajo, sin fallos. Quedaron excluidas las dos pruebas manuales de Microsoft Project y tiempo de escritura de programación. También pasaron la compilación de interfaz, el formato de Rust y el límite de 250 líneas.

- Criterios 1 a 3. Las pruebas de integración de `crates/reports/tests/print.rs` reabrieron ocho libros individuales, mantuvieron los números originales de la selección parcial y comprobaron los conflictos antes de guardar. Con dos subpresupuestos y dos fórmulas se obtuvieron trece libros.
- Criterios 2, 3 y 7. La prueba de escritorio `scripts/print-assistant-smoke.cjs` utiliza una base aislada. Comprobó las dos tablas, selección masiva, cancelación, destino inexistente, dos informes elegidos, colisión, exportación completa y rechazo de una versión de fórmulas obsoleta.
- Criterio 4. Se compararon ocho libros generados con los ejemplos originales de la carpeta de referencia. Coincidieron los anchos, alturas y estilos de encabezados, estilos originales de celdas, fuentes, bordes, formatos numéricos, márgenes, escala del 95 %, papel A4 vertical, pie de página y filas repetidas. Excel abrió los ocho archivos de prueba y produjo vistas de impresión. En el caso de 46 partidas, el encabezado apareció en las 16 páginas de los análisis.
- Criterio 5. El insumo común figura una sola vez en el listado total. Sus cantidades por subpresupuesto fueron 100 y 10, con 110 en el consolidado. En el alcance de pie solo en resumen, el importe local en letras corresponde al costo directo.
- Criterio 6. Se releyó el desagregado de una obra con S/ 100 000 de costo directo, S/ 2 000 de fijos y S/ 8 000 de variables. Se comprobaron S/ 38 060 indirectos y S/ 138 060 de presupuesto.
- Criterio 7. Se comprobó que el agrupamiento de la primera fórmula conserva sus dos subpresupuestos aunque solo se pida el listado individual del segundo. El porcentaje se almacena como razón numérica con formato de porcentaje.

## Hallazgos y límites

Los dos listados separan mano de obra, materiales y equipos. En el [ejemplo de veredas y sardineles](../../ftd/ejemplo-veredas.md) los tres subtotales suman S/ 175,145.00, el costo directo del presupuesto. Los ocho informes y la obra editable están en la [carpeta del ejemplo](../../../../Ejemplos/Veredas%20y%20sardineles/).

La revisión independiente detectó títulos demasiado largos para Windows y membretes que podían cortarse. Se limitó la parte variable del nombre por unidades UTF-16, conservando el prefijo y la extensión. Se ajustó el espacio de los dos membretes. Las pruebas cubren caracteres de dos unidades y dos textos de 120 letras.

La primera prueba de jerarquía suponía que se imprimían primero todos los títulos. Se corrigió la expectativa para mantener el orden de los hermanos en la obra. La revisión de impresión también reveló que los separadores vacíos de los ejemplos eran demasiado bajos para las filas nuevas. Los detalles de insumos y gastos usan filas de 13,2 puntos que crecen para textos largos.

Las filas ausentes en las referencias se completan con los datos de PowerChost y la tipografía del modelo. Su distribución es una adaptación. Se comprobaron formatos y valores. No se compararon imágenes píxel a píxel de obras con datos diferentes.

El usuario pidió [filas de alto uniforme](../decisions.md) en el presupuesto. La comprobación posterior en Excel mostró códigos completos y títulos y partidas de 10,2 puntos con el ancho original de la columna A. Las descripciones especialmente extensas pueden imprimirse con letra más pequeña.

## Reversión

Los libros se generan sin migraciones ni cambios de datos. Para retirar la función se puede quitar su acceso de la cabecera junto con sus comandos y el módulo de impresión. La exportación anterior permanece disponible.
