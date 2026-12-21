# Asistente para imprimir · plan y tareas

## 0 Global Constraints
Aplicación de escritorio en español. Mantener cálculos decimales de Rust, sin escrituras en la base ni cambios en los comandos anteriores. Máximo 250 líneas por archivo de código. Pruebas primero. Se trabaja en main con archivos separados por responsable.

## Diseño
Ventana React y comando Tauri en segundo plano. Obtener las definiciones guardadas por revisión y versión, calcular los informes seleccionados con una misma instantánea del presupuesto. El generador de Excel reutiliza las propiedades de impresión y estilos extraídos de los ocho modelos, sin contenido, rutas ni impresoras del usuario. Cada fila toma el estilo de una fila del ejemplo. Generar archivos temporales antes de publicar sin sobrescritura. Reversión mediante retirada del botón, comando y módulo de impresión independiente.

## Tareas e interfaces
- T1. Ventana y conexión. Selección por identificador y controles masivos. Consumir export_print(&Project, &Budget, &[Resource], &ProjectCatalogs, &[PrintFormula], &PrintSelection, &Path) -> Result<usize,String>. Verificar tipos y recorrido en escritorio. Criterios 1, 2, 3, 7.
- T2. Preparar estilos, filas y lote. Producir la función export_print y Sheet::row(usize) con text(char, impl ToString) y number(char, impl ToString). Verificar cantidad, nombres, colisiones y formato al reabrir. Criterios 1 a 4.
- T3. Presupuesto y análisis. Producir budget y analyses con parámetros (&mut Sheet, &Context, usize) y retorno Result<(),String>. Verificar jerarquía y costos por partida frente al motor. Criterio 4.
- T4. Resumen, gastos e insumos. Producir summary y expenses con (&mut Sheet, &Context), supplies añade Option<usize>. Mismo retorno que T3. Verificar alcances, consumos y parciales. Criterios 4 a 6.
- T5. Fórmula y agrupamiento a partir de preview_formula. Comprobar índices, alcance y expresión en cada archivo y ausencia de fórmulas. Criterios 4 y 7.

## Revisión
Riesgo previsto de nivel 1 en los cinco bloques. Revisar por separado el flujo, los cálculos y las salidas. Comparar propiedades de Excel y abrir archivos de prueba. Ejecutar pruebas de Rust, interfaz, formato y límite de líneas.
