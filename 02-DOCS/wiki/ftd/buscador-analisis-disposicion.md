---
author: Ronald Jara
branch: main
status: done
---
# Distribución del buscador de análisis

## Intención
Reproducir la ubicación de los bloques del buscador de la referencia aportada por el usuario, conservando el tema oscuro y el funcionamiento actual.

## Alcance
Acciones Duplicar, Nuevo y Editar Datos en el lateral izquierdo. Catálogo a la derecha con filtros alineados: Código, Grupo, Descripción, Unidad y Rendimiento. Controles de inserción entre catálogo y vista previa. Vista previa inferior. El acceso a grupos utiliza el filtro ya existente; no se incorpora registro de frecuencia ni se cambia el modelo de datos.

## Comprobación
- [x] Observar la distribución original y su espacio vacío en una base aislada.
- [x] Verificar ubicación, orden y alineación a distintos tamaños.
- [x] Comprobar búsquedas, selección, inserción, vínculo y compilación de interfaz.
- [x] Revisar y actualizar la aplicación después del cierre confirmado.

## Evidencia
El buscador comparte las clases apu-picker y apu-picker-filters. Conservaba cinco bloques directos, mientras la distribución del buscador de insumos se había reducido a cuatro filas. Los filtros y acciones estaban mezclados en una barra flexible; las columnas también seguían otro orden que la referencia.

La instancia aislada `.rsc/qa/buscador-antes-0NjAMU/` confirmó una barra de filtros de 202 px de alto a 960 × 620. La captura y medición corregidas en `.rsc/qa/buscador-ordenado-VRdNJ6/` verifican lateral izquierdo, catálogo, controles intermedios y vista previa inferior a 1920, 960 y 700 px. Los cinco filtros comparten los anchos de sus columnas; al desplazar la tabla permanecen alineados. Buscar, seleccionar y cancelar conservó idéntica la base aislada.

La compilación de interfaz y tipos pasó; los 171 archivos cumplen 250 líneas. Riesgo tier 1; revisión independiente APPROVE. `analysis-catalog-smoke.cjs` pasó en `%TEMP%/powerchost-catalog-7cnw1E/`: vinculación, catálogo externo, duplicación, alta, edición y persistencia.

La primera ejecución de `apu-smoke.cjs` falló porque contaba un encabezado y un resultado como dos filas. La fila nueva de filtros elevaba ese total a tres. Se precisó la aserción para exigir una fila de resultados dentro de tbody; la ejecución completa pasó en `%TEMP%/powerchost-apu-xGDsE8/`, incluida selección, cancelación, unidad, vista previa e inserción múltiple. Ninguna prueba utilizó la base real.

La revisión independiente confirmó que la adaptación de la aserción mantiene su propósito. Tras la confirmación del usuario se comprobó que la aplicación estaba cerrada. `npm run build:app` terminó con código 0 y generó `target/release/powerchost.exe`. Se abrió el ejecutable actualizado y se verificó el proceso 1796 con título PowerChost y ventana principal disponible.

## Siguiente
Comprobar la nueva distribución en el buscador de análisis de la aplicación abierta.
