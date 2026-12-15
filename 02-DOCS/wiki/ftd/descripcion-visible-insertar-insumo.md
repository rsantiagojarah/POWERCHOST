---
branch: main
status: done
---
# Descripción visible en Insertar insumo

## Intención

Mostrar el nombre de cada insumo en la vista previa del APU. En la [captura enviada](descripcion-insumo-antes.png), la columna Insumo queda comprimida y apenas muestra una letra.

## Alcance

Ampliar el cuadro Insertar insumo dentro de la ventana disponible. En ventanas estrechas, situar el resumen debajo de la tabla para dejar espacio al código, la descripción y los importes. Conservar desplazamiento horizontal si la pantalla es aún más angosta.

## Comprobación

- [x] El cuadro usa casi todo el ancho y alto disponibles sin exceder la ventana.
- [x] La tabla recibe espacio para la descripción en la resolución de la captura (963 × 640).
- [x] La interfaz compila y cumple el límite de líneas.
- [x] El ejecutable actualizado se genera sin cerrar ni perder el trabajo abierto.

## Evidencia

La tabla ya pinta `resource.name`; el problema es de distribución: con 920 px de cuadro, la barra lateral y el resumen lateral reducen demasiado el ancho de la columna Insumo. El cambio amplía el cuadro y mueve el resumen debajo de la tabla cuando la ventana mide hasta 1100 px de ancho.

`npm --prefix ui run build` compiló 107 módulos; `npm run check:lines` aprobó los 233 archivos. `npm run build:app` terminó con salida 0 en `target/next-release/release/powerchost.exe`. La ventana anterior sigue abierta; la compilación separada preservó cualquier dato pendiente. El control visual de esa ventana no estuvo disponible: `Computer Use native pipe is unavailable: failed to connect native pipe: El sistema no puede encontrar el archivo especificado. (os error 2)`.

Una comprobación de diseño en Microsoft Edge con los estilos compilados midió 305 px para la columna de descripción en 963 × 640 y 520 px en 1440 × 900. El cuadro midió 951 × 628 y 1428 × 850 respectivamente; a 963 × 640, el resumen quedó debajo de la tabla.

## Siguiente

Guardar y cerrar la ventana anterior; después abrir el nuevo ejecutable para ver el cuadro ampliado.
