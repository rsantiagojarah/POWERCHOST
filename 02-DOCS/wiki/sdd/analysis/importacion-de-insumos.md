# Revisión del plan de importación

Las dos especificaciones tienen una tarea para tratar las filas según el modo elegido y una verificación del guardado y del recálculo. El flujo de Excel agrega una tarea de lectura y validación del archivo. La interfaz comparte la misma confirmación para los dos orígenes.

La lectura no necesita datos de SQLite. El cálculo conserva la moneda y los decimales de la revisión. Las altas y los precios se escriben juntos en el borrador, que conserva la protección de las revisiones cerradas del guardado actual. El selector abre el archivo que eligió el usuario y la vista previa informa el número de las filas rechazadas.

El plan puede implementarse con los contratos registrados. Los casos de principal interés para la revisión son el precio cero, los conflictos de coincidencia, una celda de precio en blanco y el presupuesto de destino cambiado antes de confirmar.
