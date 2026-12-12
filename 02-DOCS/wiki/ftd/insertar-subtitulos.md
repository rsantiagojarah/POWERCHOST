---
author: Ronald Jara
branch: main
status: done
---
# Insertar subtítulos en el presupuesto

## Intención
Ofrecer una acción Subtítulo junto a Título y Partida para organizar el presupuesto por niveles.

## Alcance
Título propone el nivel principal. Subtítulo requiere seleccionar un título o una partida que pertenezca a uno; propone ese título como superior y exige un superior válido. Reutiliza la jerarquía de títulos existente, su numeración, totales y edición. Permite subtítulos anidados. No modifica el esquema ni renumera datos guardados.

## Comprobación
- [x] Reproducir la ausencia de la acción y verificar creación con padre y código correctos.
- [x] Comprobar título principal, subtítulo, nivel anidado y partida dentro de ellos.
- [x] Comprobar rechazo de subtítulo sin superior, cancelación, persistencia y revisión cerrada.
- [x] Ejecutar controles, revisión y actualizar la aplicación tras su cierre.

## Evidencia
Los nodos ya tienen parent_id y pueden ser títulos anidados, pero la barra solo ofrece Título y Partida. La acción Título proponía como padre el título seleccionado, sin distinguir la inserción de un nivel principal de la de un subtítulo.

Las pruebas nuevas observaron RED: se abría Agregar título en lugar de Agregar subtítulo y Título proponía el título seleccionado como padre. Después de la corrección, las siete pruebas de numeración pasaron: padre válido obligatorio, rechazo de raíz y partida como padre, niveles anidados, padre desde una partida seleccionada, título principal, presupuesto cerrado y numeración existente sin cambios.

La prueba de escritorio pasó en `.rsc/qa/subtitulos-Evmaqb/`: crear raíz, subtítulo, nivel anidado y partida; insertar bajo el título de una partida seleccionada; cancelar sin crear; revelar el subtítulo dentro de un título contraído; códigos 01, 01.01, 01.01.01 y descendientes; totales en los tres niveles; segundo título raíz 02; guardar/reabrir con jerarquía idéntica y revisión cerrada intacta. Se inspeccionó la captura a 960 px. Los códigos largos se pueden consultar completos al pasar el cursor.

La compilación de interfaz y tipos pasó; los 173 archivos cumplen 250 líneas. Riesgo tier 1. Las pruebas utilizaron bases aisladas.

La regresión completa del APU pasó en `%TEMP%/powerchost-apu-sn12jD/`. La revisión independiente aprobó sin hallazgos y comprobó adicionalmente en memoria padres inválidos, reutilización de descripción, creación anidada y edición conservando padre e hijos. Se verificó que PowerChost estaba cerrado antes de compilar. `npm run build:app` terminó con código 0. Se abrió el ejecutable actualizado y se verificó el proceso 26324 con título PowerChost y ventana principal disponible.

## Siguiente
Seleccionar un título y pulsar Subtítulo para crear un nivel dentro de él; también funciona al seleccionar una partida perteneciente al título.
