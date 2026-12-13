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
- [x] Compactar las filas mostrando el grupo en una línea y conservar la revisión en la ayuda al pasar el cursor.
- [x] Ampliar el formulario para aprovechar la pantalla y dar un ancho legible a los nombres de insumos.
- [x] Actualizar el ejecutable con el formulario ampliado después del cierre confirmado.

## Evidencia
El buscador comparte las clases apu-picker y apu-picker-filters. Conservaba cinco bloques directos, mientras la distribución del buscador de insumos se había reducido a cuatro filas. Los filtros y acciones estaban mezclados en una barra flexible; las columnas también seguían otro orden que la referencia.

La instancia aislada `.rsc/qa/buscador-antes-0NjAMU/` confirmó una barra de filtros de 202 px de alto a 960 × 620. La captura y medición corregidas en `.rsc/qa/buscador-ordenado-VRdNJ6/` verifican lateral izquierdo, catálogo, controles intermedios y vista previa inferior a 1920, 960 y 700 px. Los cinco filtros comparten los anchos de sus columnas; al desplazar la tabla permanecen alineados. Buscar, seleccionar y cancelar conservó idéntica la base aislada.

La compilación de interfaz y tipos pasó; los 171 archivos cumplen 250 líneas. Riesgo tier 1; revisión independiente APPROVE. `analysis-catalog-smoke.cjs` pasó en `%TEMP%/powerchost-catalog-7cnw1E/`: vinculación, catálogo externo, duplicación, alta, edición y persistencia.

La primera ejecución de `apu-smoke.cjs` falló porque contaba un encabezado y un resultado como dos filas. La fila nueva de filtros elevaba ese total a tres. Se precisó la aserción para exigir una fila de resultados dentro de tbody; la ejecución completa pasó en `%TEMP%/powerchost-apu-xGDsE8/`, incluida selección, cancelación, unidad, vista previa e inserción múltiple. Ninguna prueba utilizó la base real.

La revisión independiente confirmó que la adaptación de la aserción mantiene su propósito. Tras la confirmación del usuario se comprobó que la aplicación estaba cerrada. `npm run build:app` terminó con código 0 y generó `target/release/powerchost.exe`. Se abrió el ejecutable actualizado y se verificó el proceso 1796 con título PowerChost y ventana principal disponible.

El usuario solicitó después reducir la altura causada por Grupo y revisión en dos líneas. La medición aislada `.rsc/qa/filas-antes-SFrl3T/` mostró filas de 40,8 px. Se dejó Grupo en una sola línea, conservando obra y revisión completas en el atributo title. Se ajustó el relleno vertical y el botón de descripción para obtener filas de 28 px. Las mediciones a 960 y 1920 px y la inspección de la captura `.rsc/qa/filas-despues-eQUT1l/despues-960.png` confirmaron la reducción y la ayuda con la revisión. La compilación de interfaz, tipos y límite de líneas pasaron; riesgo tier 1. No cambió la lógica de datos.

La revisión del ajuste de filas aprobó sin hallazgos. Tras confirmar el usuario que guardó y cerró la aplicación, `npm run build:app` generó de nuevo el ejecutable con código 0. Se abrió la versión de filas compactas y se verificó el proceso 25708 con título PowerChost y ventana principal disponible.

El usuario pidió después ampliar el formulario para leer los insumos. La medición aislada `.rsc/qa/buscador-amplio-antes-72xVif/` confirmó que el límite de 920 px dejaba solo 48,4 px para el nombre a 1536 y 1920 px de pantalla. El buscador ahora ocupa el espacio disponible con márgenes de 16 px y máximo de 1600 px de ancho; la vista previa conserva un mínimo de tabla de 900 px con desplazamiento interno en ventanas pequeñas. Las reglas están limitadas al buscador de análisis.

En `.rsc/qa/buscador-amplio-despues-drpo4f/` se midieron 632,4 px para el nombre a 1536 × 864 y 728,4 px a 1920 × 1080; a 960 y 700 px se conservaron 404 px mediante desplazamiento. El nombre largo de prueba se mostró completo, el formulario quedó dentro de pantalla, Cancelar permaneció accesible y la base aislada quedó idéntica. Se inspeccionó la captura a 1536 px. Compilación de interfaz, tipos y límite de líneas pasaron; riesgo tier 1.

Revisión del formulario ampliado: APPROVE, sin hallazgos. Después del cierre confirmado por el usuario, `npm run build:app` terminó con código 0. Se abrió el ejecutable actualizado y se verificó el proceso 13320 con título PowerChost y ventana principal disponible.

## Siguiente
Comprobar el formulario ampliado y los nombres de insumos en la aplicación abierta.
