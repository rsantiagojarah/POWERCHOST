---
author: rj
branch: main
status: done
---
# Buscar precio desde el análisis

## Intención
Con un insumo marcado en el análisis, buscar un precio ya usado en otro presupuesto y dejarlo en ese insumo.

## Alcance
El botón Buscar precio abre un formulario con el formato de PowerChost. Se busca por código o por descripción y unidad. La búsqueda avanzada admite un fragmento. La tabla muestra precio, moneda, IGV, presupuesto, año, mes y lugar. Aceptar copia el precio si la moneda coincide. La columna Ppto queda en blanco: la obra no guarda un código de presupuesto.

## Comprobación
- [x] Encontrar precios por código, por descripción y por fragmento.
- [x] Elegir un precio de otro presupuesto y verlo en el insumo marcado.
- [x] Conservar el precio al guardar.

## Evidencia
Pasaron price-search-unit y price-search-smoke. El recorrido aplicó 31.86 al operario de prueba y lo guardó en SQLite.

## Siguiente
Marcar un insumo del análisis y pulsar Buscar precio.
