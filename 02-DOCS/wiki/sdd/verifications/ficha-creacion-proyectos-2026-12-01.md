# Verificación de la ficha de proyectos

Se compiló PowerChost para Windows y se ejecutó la prueba de escritorio en una base temporal.

| Comprobación | Resultado |
| --- | --- |
| Alta, guardado y reapertura | La prueba creó una obra con cliente nuevo, ubicación Miraflores en Arequipa, fecha 29/02/2028, jornada de 7.5 horas, USD y dos membretes. Verificó los datos guardados, el código automático y el botón **Hoy**. Un cambio de cliente cancelado conservó el dato guardado. |
| Primer análisis de precios unitarios | Al registrar el primer análisis antes del guardado manual, la base temporal recibió el cliente y la ubicación referenciados. El guardado posterior registró el catálogo de 1892 ubicaciones. |
| Nombre y moneda | La prueba convirtió el nombre de una segunda obra a mayúsculas, dio de alta el euro con su descripción, lo buscó por símbolo y comprobó que seguía seleccionado al reabrir la obra. |
| Administración directa | En la aplicación, un material con precio base de 100.00 y cantidad 1 produjo un total de 118.00 con IGV de 18 %. El pie indicó que el IGV ya estaba incluido en los insumos. |
| Ítems | La prueba de escritorio obtuvo `01` y `02` en dos subpresupuestos. Las pruebas de numeración comprobaron ambos modos, incluidos los datos anteriores. |
| Base y reportes | Pasaron 88 pruebas de los módulos Rust. La prueba opcional de Microsoft Project quedó omitida. La prueba de reportes comprobó los dos membretes en los encabezados de impresión de las tres hojas de presupuesto. |

Al editar una obra, la configuración sirve de valor inicial para las revisiones nuevas. La tasa de IGV inicial del ejemplo es 18 % y se puede editar en el pie del presupuesto. Se verificaron las dos reglas en PowerChost con el comportamiento descrito por el usuario.

El catálogo se preparó a partir de una copia pública de la lista de UBIGEO del INEI. [Recurso original](https://www.datosabiertos.gob.pe/dataset/datos-de-registros-de-nacidos-vivos/resource/573f433b-0d44-46e2-932e-14abb9757860), [copia usada](https://raw.githubusercontent.com/ArnoldZamoratec/analisis-nacidos-vivos-peru/main/Lista_Ubigeos_INEI.csv).
