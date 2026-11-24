---
author: rj
branch: main
status: in-progress
---
# Distribución de la interfaz de PowerChost

## Intención

Combinar la distribución de la captura de PowerCost con el estilo visual de Metrados_rj en la aplicación de escritorio PowerChost, con Tauri 2.

## Alcance

| Ubicación | Contenido |
| --- | --- |
| Cabecera | Obra, subpresupuesto activo, barra compacta de acciones y costo directo visible. |
| Área central superior | Grilla jerárquica del presupuesto con ítem, descripción de partida, unidad, metrado, precio unitario y parcial. |
| Área central inferior | Análisis de precios unitarios (APU) de la partida seleccionada, alineado debajo del presupuesto. Incluye rendimiento, cuadrilla, insumos y resumen de costos a la derecha. |
| Lateral izquierdo | Navegación del proyecto y acciones de inserción de títulos, subtítulos y partidas. |
| Lateral derecho | Acciones de orden y portapapeles junto a la grilla del presupuesto. |

Seleccionar una partida actualiza el APU inferior y mantiene visible la grilla superior. La relación entre ambas grillas es vertical.

El estilo sigue Metrados_rj. Usa fondo carbón azulado `#11151B`, superficies `#191E26`, acento turquesa `#25B9C4` y selección azul grisácea `#2C4051`. Emplea Segoe UI para texto, Consolas para códigos e importes, barras compactas con iconos y etiquetas, y bordes finos en las grillas.

## Verificación

- [x] Registrar el orden de las áreas, la interacción entre presupuesto y APU y el estilo visual acordados.
- [x] Verificar en una ventana de PowerChost que seleccionar una partida actualiza el APU inferior y mantiene visible el presupuesto superior.
- [x] Comprobar la separación ajustable, la edición en celdas y el resumen del APU en una ventana de 960 × 620.

## Evidencia

- La captura local de PowerCost muestra el presupuesto arriba, el análisis de costos abajo y los controles a los lados.
- La captura y el tema de la copia local de Metrados_rj muestran la paleta y los controles usados como referencia visual.

La [verificación de la edición del APU](../sdd/edicion-apu.md) documenta las interacciones probadas en la aplicación de escritorio.
