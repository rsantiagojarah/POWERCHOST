---
author: Ronald Jara
branch: main
status: done
---
# Listado de insumos con precio

## Intención
El listado de insumos toma la forma del listado de S10 y se queda con el formato oscuro de PowerChost. Muestra los insumos que ya tienen precio en el presupuesto, permite ordenarlos y cambiar el índice unificado del insumo marcado.

## Alcance
La disposición copia el listado modelo: herramientas en una barra vertical a la izquierda y tabla sin columna de acciones. El filtro es una casilla sobre cada columna. La búsqueda avanzada queda a la derecha de esa fila y, activada, admite un fragmento del texto visible. Sin ella, el texto debe empezar igual. Entran también la casilla, activada, de insumos con precio en este presupuesto; Ordenar por columna; Cambiar IU del insumo marcado; y el nombre del insumo marcado al pie. Nuevo insumo, Importar precios, Editar y Reemplazar se quedan. El precio se edita con doble clic en la celda. Recalcular todo sigue en el presupuesto y con F5. Al crear un insumo, el listado muestra el catálogo completo porque el insumo nuevo aún no tiene precio. Quedan fuera categorías, purgar precios, activo, servicio, vínculo con análisis y detalle oculto.

## Comprobación
- [x] El listado con la casilla activada oculta un insumo sin precio y lo muestra al desactivarla.
- [x] La búsqueda avanzada encuentra un fragmento. Sin ella, solo un inicio de código, descripción o Id.
- [x] Ordenar cambia el orden de la tabla.
- [x] Cambiar IU deja el índice nuevo en el insumo marcado.

## Evidencia
Pasaron resource-list-unit (3) y resource-list-smoke. El recorrido ocultó Agua, lo mostró al quitar el filtro, encontró «gua» solo con búsqueda avanzada, ordenó Cemento, Arena gruesa y Agua, y dejó el índice 09 en Arena gruesa. También pasaron la importación y el reemplazo, ya con el filtro y el foco fuera de la casilla antes de deshacer. tsc y el límite de 250 líneas pasaron. Riesgo: tier 1.

## Siguiente
Abre Insumos. La casilla de precio queda activada. Marca una fila para cambiar su IU u ordenar la tabla.
