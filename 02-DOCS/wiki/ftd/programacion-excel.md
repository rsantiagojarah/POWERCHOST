---
branch: pruebas/exportacion-project
status: done
---
# Exportación de Programación a Excel

## Intención y alcance

Aplicar los formatos de los libros cv, cvhh, cai, caic, calenmixto, s y sh al presupuesto que se está consultando. La aplicación guarda directamente el archivo XLSX y conserva la protección frente a sobrescrituras. El catálogo de estilos incorpora solo formatos y medidas, sin datos de obra ni vínculos a archivos locales.

## Comprobaciones

- [x] Conservar tipografías, bordes, sangrías por nivel, formatos numéricos, tamaños, márgenes, orientación, escala y filas repetidas de los modelos.
- [x] Incluir el pie calculado del presupuesto en los calendarios valorizados completos. Mantener separados los importes y las cantidades físicas. En el mixto, la primera hoja muestra importes y la segunda conserva cantidades.
- [x] Generar las curvas con las fechas y porcentajes de cada serie. Las gráficas de Excel son editables y dejan visible la tabla de cortes. Los modelos llevan una imagen fija, por lo que pueden variar las marcas intermedias y el trazado.
- [x] Mostrar únicamente SP0 en Curva S y Curva S-HH. La hoja oculta Datos de curva contiene los acumulados, nombres de series y coordenadas. La exportación de tiempos conserva la pestaña Programación.
- [x] Probar un período fechado, períodos de distinta longitud, jerarquías, comparación de series, columnas de datos y entradas inválidas.

## Evidencia y siguiente paso

Se compararon 565 estilos de celda en muestras de las siete hojas principales con la misma jerarquía y se comprobaron sus medidas. Pasaron las pruebas de programación, calendarios e informes y la compilación de escritorio. La medición de escritura de tiempos de 217 filas obtuvo 39,3 ms de mediana en cinco ejecuciones locales.

Queda contrastar en Excel de escritorio la vista de impresión con presupuestos de distintas extensiones, especialmente el trazado de las curvas. Tiempos no tenía un libro de referencia entre los siete entregados.
