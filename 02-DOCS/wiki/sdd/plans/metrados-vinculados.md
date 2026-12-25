# Plan de integración de Metrados

1. Preparar una copia del motor nativo, su interfaz y dependencias que se pueda distribuir junto con PowerChost en Windows.
2. Abrir la ventana desde el programa principal. Mantener un canal privado de entrada y salida con identificación de sesión y cierre ordenado.
3. Proyectar la jerarquía sin alterar los códigos. Enviar los detalles y los totales calculados por el motor de Metrados. Mantener los datos previos para poder recuperar la cantidad anterior.
4. Integrar las actualizaciones en el historial, el recálculo, el guardado de SQLite y los archivos de obra. Probar las migraciones, copias y revisiones cerradas.
5. Probar con datos aislados, compilar la distribución de escritorio y documentar las diferencias de versión.
