# Plan de implementación local

1. AC2 y AC3. Extender el motor Rust existente con proporciones decimales, borradores y vista previa para representantes sin símbolo. Conservar el cálculo estricto y el reparto de milésimas. Probar con importes controlados.
2. AC1. Ampliar el JSON de la extensión SQLite sin migración. Validar identidad, alcance y estructura, conservar revisión y versión. Leer obra y catálogo desde datos existentes.
3. AC1 a AC3. Vista React con árbol, selección de alcance, tablas editables y recálculo protegido frente a resultados viejos.
4. AC4. Informes de impresión y XLSX a partir del mismo resultado. Verificar el archivo con lector independiente.
5. Verificar flujo en escritorio aislado, tipos, pruebas Rust y límite de líneas. Dejar cambios locales.
