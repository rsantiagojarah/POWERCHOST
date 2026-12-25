# Verificación de Metrados vinculados

## Presupuesto y guardado

Se importó Alameda Las Flores en una base de prueba con el ejecutable de depuración. En la primera partida se preparó una planilla con largo de 5 m, ancho de 10 m y resultado pendiente. Al abrir Metrados desde la barra de la aplicación, el motor resolvió 50,00 m². La cantidad previa de 825,00 m² y sus dos detalles quedaron como respaldo. El costo directo pasó de S/ 173 318,50 a S/ 171 830,50. Se guardó, se volvió a leer la base y se comprobó que la segunda revisión conservaba su estado. La prueba está en [el guion de escritorio](../../../../scripts/metrado-desktop-smoke.cjs).

La suite de Rust del espacio de trabajo pasó con dos hilos por conjunto. En la primera ejecución una prueba de tiempo de espera del puente de Programación excedió el margen de ocho segundos. En la segunda pasó sin cambiar el plazo. Las 49 comprobaciones de almacenamiento incluyeron el respaldo de una base anterior y la cancelación si este no se podía crear. Se ejecutó aparte la prueba de apertura y cierre de la ventana real con Alameda, que normalmente queda excluida al requerir las dependencias de Windows.

## Ventana de Metrados

El ejemplo de Alameda con planillas vinculadas se generó con el motor empaquetado. La importación de la obra de formato 3 conservó 12 partidas vinculadas en cada revisión. Los costos directos fueron S/ 173 318,50 en R02 y S/ 167 479,90 en R01. El ensayo de 50 m² usó una base temporal separada de ese archivo. La prueba se puede repetir pasando el archivo de ejemplo como argumento al guion de escritorio.

El entorno de producción pudo inicializar Qt para Windows y cargar la extensión nativa de cálculo. Se comparó el contenido de los módulos de código y de la extensión con el distribuido junto al ejecutable.

Las nueve pruebas de integración de Qt pasaron con el entorno de Python incluido. Se comprobaron la edición de celdas, el cierre durante una edición, el historial, los títulos de detalle, el cambio de partida, las referencias, la recuperación de referencias pendientes al abrir, la importación sin pérdidas de precisión, el acero, la recepción de una medida de prueba y la exportación de Excel. Al quitar una partida de origen se comprobó por separado que el detalle dependiente quedara pendiente.

La prueba de interfaz con el canal de mensajes simulado cubrió doble clic, guardado con un cambio simultáneo, deshacer, rehacer, desvincular y recepción de la última edición al cerrar. La prueba de escritorio usó el canal real y una ventana de Qt fuera de pantalla.

## Límites

El programa independiente y la base de trabajo del usuario se mantuvieron intactos. No se probó AutoCAD en vivo ni se instaló el producto en un segundo ordenador. Los informes de planilla se generan en el menú de Metrados. El asistente de impresión conserva su casilla pendiente. Se mantienen los límites del motor de 10 000 filas contando encabezados y detalles, y nivel máximo 32.
