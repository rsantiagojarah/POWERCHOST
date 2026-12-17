---
author: rj
branch: main
status: done
---
# Buscador para insertar subpartidas

## Intención
Elegir una subpartida con el mismo buscador de análisis que ya se usa para ingresar partidas. La cantidad se escribe después, en la columna Cantidad de la fila.

## Alcance
El botón Insertar subpartida abre el buscador. Aceptar agrega la fila con la cantidad vacía. La unidad no queda fija. Un enlace circular no se puede aceptar. Insertar varias sigue disponible. Insertar antes de… solo actúa si hay una fila marcada en el análisis. El panel ya no muestra Nueva subpartida ni Nuevo APU: la partida nueva se crea con ＋ Partida, y el análisis nuevo con Nuevo dentro del buscador.

## Comprobación
- [x] Insertar un análisis de otra unidad y escribir la cantidad en la fila.
- [x] Deshacer la cantidad y luego la fila, rehacer el cálculo y conservar el enlace al guardar.
- [x] Crear una subpartida nueva sin pedir cantidad y duplicar el análisis que la contiene.

## Evidencia
Pasaron las pruebas de escritorio subanalysis-unit-smoke, subanalysis-smoke y subanalysis-duplicate-draft-smoke, además de subanalysis-ui-unit y el control de TypeScript. La ventana de desarrollo recargó el cambio.

## Siguiente
Abrir un análisis, pulsar Insertar subpartida y escribir la cantidad en la fila.
