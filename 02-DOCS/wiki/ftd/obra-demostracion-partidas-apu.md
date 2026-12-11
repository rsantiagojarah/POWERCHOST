---
author: Ronald Jara
branch: main
status: done
---
# Obra de demostración con partidas y APU

## Intención
Crear la obra nueva de demostración autorizada por el usuario para revisar títulos, partidas y análisis completos.

## Alcance
Tres títulos, seis partidas, seis APU y once insumos con precios ilustrativos. Guardar mediante Store, con validación y revisión esperada, preservando las obras e insumos anteriores.

## Comprobación
- [x] Guardar y verificar cantidades, cálculo y conservación de datos anteriores.

## Evidencia
Store guardó «DEMO - Presupuesto con 6 partidas y APU». Se verificaron 9 nodos (3 títulos y 6 partidas), 6 análisis y 11 insumos con sus precios. Costo directo PEN 9923.40; total PEN 13466.05. Las obras y los insumos anteriores se compararon con el estado guardado y permanecen iguales. Copia previa local: `.rsc/demo-estado-anterior.json`.

## Siguiente
Retomar mañana la revisión del formato y funcionamiento de PowerChost. El usuario indicó que no le gusta el resultado actual. No hay una nueva propuesta aprobada ni cambios de rediseño iniciados.

## Estado al cierre de la sesión
La demostración está guardada en la base local de la aplicación. Se inició PowerChost, pero no se confirmó visualmente la selección de la obra de demostración: el usuario detuvo el control con Escape. La base local y sus copias permanecen fuera de Git.
