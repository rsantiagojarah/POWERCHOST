---
author: Ronald Jara
branch: main
status: done
---
# Filtros alineados en Insertar insumo

## Intención
Colocar cada filtro sobre la columna correspondiente del catálogo de insumos.

## Alcance
Compartir el ancho y el orden de columnas entre filtros y resultados: índice unificado, Id, tipo, descripción y unidad. Mantener búsqueda, inserción, creación y prevención de duplicados.

## Comprobación
- [x] Observar el desfase original en una instancia con base aislada.
- [x] Alinear los cinco filtros con las columnas a distintos anchos y con desplazamiento.
- [x] Verificar filtros, inserción y compilación.

## Evidencia
La fila de filtros usa distribución flexible independiente de la tabla; además Tipo aparece después de Unidad, aunque la columna de Tipo está antes de la descripción.

Antes: `.rsc/qa/filtros-antes-TW6W0R/antes.png` y medición en escritorio aislado mostraron desajustes de 110 px para Id, 135 px para Descripción y 553 px para Tipo.

Después: `.rsc/qa/filtros-despues-lDKXfp/` conserva los cinco campos exactamente dentro de sus columnas, con los 9 px de relleno previstos. Se midió a 1920, 960 y 700 px, con desplazamiento horizontal y vertical, cinco filtros combinados y sin resultados. Los anchos coinciden con la columna menos su relleno. Se inspeccionó la captura de 960 px y se añadió fondo al encabezado fijo para cubrir las filas que pasan detrás.

La compilación de interfaz y tipos pasó. Los 170 archivos cumplen el límite de 250 líneas. La prueba existente de inserción, teclado, edición y bloqueo de duplicados pasó en `.rsc/qa/apu-unique-ftgmQR/`. Riesgo: tier 1. Revisión independiente: APPROVE, incluidos los últimos ajustes del fondo y el tamaño de botones. Las pruebas utilizaron bases aisladas.

Se inspeccionó la captura final con desplazamiento en `.rsc/qa/filtros-final-Z1bElc/scroll.png`. Tras la confirmación del usuario, se comprobó que PowerChost estaba cerrado. `npm run build:app` terminó con código 0 y generó `target/release/powerchost.exe`. Se abrió el ejecutable actualizado y se verificó el proceso 12796 con título de ventana PowerChost y ventana principal disponible.

## Siguiente
Comprobar la nueva disposición en Insertar insumo dentro de la aplicación abierta.
