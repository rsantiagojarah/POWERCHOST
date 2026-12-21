# Programación de obra en POWERCHOST

Punto de partida en main · `65cc1a1` conserva el avance anterior a Programación. El módulo mantiene la estructura publicada en la [especificación](../specs/programacion-integral.md).

## Flujo de uso

1. Guardar un presupuesto. Si hay costos pendientes, revisar la partida y recalcular con F5. Abrir **Programación**.
2. Verificar metrado, rendimiento y tiempo por cuadrilla (Tu). Escribir en Nc y confirmar con Intro o al cambiar de celda. Escape recupera el valor anterior. La programación se guarda por presupuesto y por identificador de partida.
3. **Export. a Project** crea un documento nuevo. Espera a que termine de aplicar el formato antes de cambiar de documento. Conviene guardarlo en Microsoft Project. Conservar Texto30 en las tareas y en el resumen para que el enlace siga funcionando.
4. Si cambian las cuadrillas o los datos de cálculo, activar el archivo vinculado, revisar cualquier duración modificada a mano y pulsar **Actualizar Project**. Se envían las duraciones calculadas de todas las partidas. Para renovar costos, nombres, estructura o formato hay que exportar un documento nuevo.
5. **Obtener Fechas** permite revisar las diferencias. Confirmar vuelve a leer el documento y comprueba que coincida con lo revisado. Cancelar conserva los datos anteriores. Una duración editada en Project solo modifica Dur Project. La duración general cuenta días calendario e incluye los extremos.

### Formato de Project

**Config. Calend. → Más opciones** incluye la plantilla de obra, activada inicialmente. Al desactivarla, la próxima exportación usará el documento estándar de Project y su calendario, lo que puede cambiar las fechas. El cambio no modifica archivos ya exportados.

La plantilla integrada conserva la tabla Entrada, la vista de Gantt y el calendario de lunes a sábado, de 09:00 a 13:00 y de 15:00 a 19:00. Project toma la fecha actual para iniciar el nuevo archivo. El presupuesto define la jornada en horas y la moneda. Si la jornada difiere de ocho horas, revisar también los turnos del calendario en Project.

El código se escribe en Texto1 y la descripción en Nombre de tarea. Texto2 presenta los días calendario calculados por Project. El campo Parcial muestra el costo de la tarea, que se carga como costo fijo en cada partida. Los títulos acumulan sus partidas. El total corresponde al costo directo. El encabezado de impresión toma la obra y su ubicación. El hito final se vincula a los finales de los subpresupuestos para que se desplace con ellos.
6. **Config. Calend.** permite aplicar el período teórico o seleccionar otro tipo de corte y los recursos. Los calendarios y las dos curvas vuelven a calcularse al abrirlos. Las presentaciones distinguen horas-hombre y dinero. Admiten comparación entre cortes de avance programado.
7. Usar la vista previa para imprimir o Excel para crear un libro nuevo. La aplicación protege los archivos existentes.

## Límites y decisiones

- Tu usa el metrado efectivo entre el rendimiento con cuatro decimales. Dur redondea hacia arriba el cociente exacto entre el metrado y el producto de rendimiento por cuadrillas. Un metrado cero requiere cero días. Las partidas con metrado positivo necesitan un rendimiento válido.
- El puente de escritorio usa la automatización local de Microsoft Project para Windows. Requiere jornadas compatibles y tareas activas, automáticas y sin divisiones. Se rechazan los calendarios de recursos que impiden verificar los minutos diarios. Los días no laborables y las fracciones proceden del tiempo leído de Project.
- El hito final sigue el fin de los subpresupuestos. No se encadenan las partidas entre sí. No se garantiza que cualquier calendario, restricción o edición externa sea compatible.
- Los importes se prorratean por minutos de trabajo. Los centavos sobrantes se asignan por mayor residuo con desempate cronológico. Los porcentajes parciales se obtienen por diferencia de acumulados redondeados. Las cantidades físicas usan hasta doce decimales. Si un insumo solo representa un porcentaje, se conserva su importe y se deja vacía su cantidad física.
- El pie toma los totales del presupuesto. Las sumas, restas y porcentajes simples se concilian por período. Las expresiones complejas o un total negativo en algún corte pueden requerir prorratear el importe global. No se atribuyen estas reglas internas a PowerCost.
- El alcance es avance programado. Avance ejecutado y reprogramado quedan pendientes de decisión.

Ver [pruebas y revisión](../verifications/programacion-integral.md).
