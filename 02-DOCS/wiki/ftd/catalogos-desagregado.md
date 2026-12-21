---
author: Ronald Jara
branch: main
status: done
---
# Catálogos compartidos del desagregado

## Intent
Usar los mismos buscadores de títulos e insumos en el presupuesto y en los desagregados del pie. Mostrar la aplicación habitual sin ejemplos.

## Scope
Se mantiene el precio por revisión y la cantidad por fila. Se retira la práctica de GG. Se conservan las obras existentes.

## Checklist
- [x] Abrir los buscadores principales desde el pie.
- [x] Comprobar inserción sin precio, precio compartido, guardado y referencias.
- [x] Compilar y abrir la aplicación habitual.

## Evidence
Se usan los componentes TitlePicker y ApuResourcePicker. El título se inserta con su código y descripción. La cantidad pertenece al desagregado. Editar precio modifica el precio del insumo para la revisión completa. Buscar Precio mantiene la acción de vincular un insumo que ya tiene precio.

Pasaron 13 pruebas de catálogo e importación y 43 de almacenamiento. La revisión independiente detectó que faltaban los vínculos del pie al importar precios e intercambiar obras. Se incluyeron las referencias del resumen y de los diseños de subpresupuesto. La transferencia conserva el enlace incluso con identificadores distintos en la base de destino. Las referencias ausentes en archivos antiguos permanecen pendientes.

Pasaron las pruebas de escritorio de gastos generales, pie, acciones de insumos y asistente. Se verificó un insumo sin precio ni análisis, su precio compartido y el recálculo tras reabrir. La interfaz carece del ejemplo de gastos generales. El control de líneas y la comprobación de diferencias pasaron.

## Next
Se compiló la versión de producción y se verificó la ventana de PowerChost en ejecución con la configuración habitual. Las dos pruebas de escritorio del pie pasaron tras proteger el guardado por teclado mientras se elige un insumo. Para usar los catálogos, abrir Subpresupuesto → Pie de presupuesto → Gastos generales.
