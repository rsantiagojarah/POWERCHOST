---
title: Importación de insumos y precios desde Excel
status: approved
timestamp: 2026-12-01
---

# Importación de insumos y precios desde Excel

## Problema y por qué

Una lista de insumos preparada en Excel requiere capturar los mismos datos otra vez al armar el presupuesto.

## Objetivos

Dar de alta insumos o aplicar precios desde un libro. Identificar cada fila que requiere corrección antes de aplicar los cambios.

## Usuarios y contexto

Quien consolida precios de obra en Excel y los carga en un presupuesto en borrador.

## Qué podrá hacer el usuario

Desde **Insumos → Importar Precios → Importar Precios e Insumos desde MS Excel**, el usuario podrá consultar el formato y seleccionar un archivo Excel para importar al presupuesto abierto.

## Qué resultado obtiene

PowerChost leerá las filas a partir de la segunda según el formato que muestra PowerCost 4.00. La primera fila puede contener encabezados. Las columnas posteriores a la E se ignoran. El usuario puede dejar el precio en blanco para omitirlo y el Índice Unificado (IU) puede quedar vacío. [Formato observado en la captura](../../powercost-flujo-insumos.md#importar-precios)

| Columna | Dato |
| --- | --- |
| A | Nombre del insumo |
| B | Unidad |
| C | Precio opcional |
| D | Tipo numérico. **1** para mano de obra, **2** para materiales y **3** para equipo. |
| E | Índice Unificado opcional |

Después de leer el archivo, la vista previa muestra el número de fila, el insumo, su unidad, el precio actual y el precio de Excel. El usuario elige cómo aplicar las filas válidas.

## Comportamiento

| Modo | Resultado |
| --- | --- |
| Solo faltantes | Incluye los insumos nuevos y completa precios pendientes de insumos existentes. Los precios ya registrados, incluido cero, se conservan. |
| Todos | Incluye los insumos nuevos y aplica los precios válidos del archivo, incluso cuando reemplazan un precio existente. |
| Elegir insumos | Aplica solo las filas válidas que marca el usuario. |

Una celda de precio vacía permite dar de alta un insumo nuevo sin precio. Para un insumo existente, deja el precio como estaba. La vista previa distingue altas, cambios de precio y filas con errores. Confirmar aplica el conjunto elegido y **Cancelar** descarta la selección.

## Qué debe respetar

- Los precios pertenecen a la revisión abierta. Las revisiones cerradas conservan los valores emitidos.
- Los insumos y precios importados siguen las reglas de validación y cálculo de PowerChost. La ficha conserva el estilo visual de PowerChost.
- El usuario puede cancelar la selección del archivo y seguir editando el presupuesto.

## Cómo lo demuestra

Preparar un archivo de prueba con tres insumos nuevos. Colocar un encabezado en la fila 1 y un dato de control en la columna F. Probar los tres tipos con una fila por tipo. Dejar vacío un precio y un Índice Unificado. Comparar los insumos y precios que presenta PowerChost con los datos del archivo. Guardar y reabrir el presupuesto de prueba para comprobar el resultado.

## Criterios de aceptación

| Fila | Nombre | Unidad | Precio | Tipo | IU | Comprobación |
| --- | --- | --- | --- | --- | --- | --- |
| 2 | Operario de prueba | HH | 28.95 | 1 | 47 | Se identifica como mano de obra. |
| 3 | Arena de prueba | M3 | 50.00 | 2 | 04 | Se identifica como material. |
| 4 | Equipo de prueba | HM | | 3 | | Se identifica como equipo. El archivo omite el precio y el IU. |

Probar también un APU que use un insumo existente a S/ 40.00 y una fila de Excel que ofrezca S/ 50.00 para ese insumo. **Solo faltantes** conserva S/ 40.00. **Todos** aplica S/ 50.00. En **Elegir insumos**, el precio cambia si se marca la fila. Añadir una fila con precio cero, otra con tipo fuera de 1 a 3 y dos filas con precios distintos para el mismo insumo. La vista previa muestra los errores con su fila. Al guardar y reabrir, se comprueba qué altas y precios se aplicaron.

## Qué pasa si no lo construimos

Los insumos y precios que el usuario ya tiene en Excel se ingresan uno por uno. Una lista extensa multiplica las búsquedas, las altas y el registro de precios.

## La alternativa más barata

Copiar manualmente cada insumo mediante el listado actual. Sirve para unas pocas filas y exige repetir el trabajo para cada archivo.

## Fuera de alcance

- La [importación de precios entre presupuestos](importacion-precios-entre-presupuestos.md) tiene su propio flujo.

## Puntos a clarificar

- **suposición tomada** — PowerChost admite libros `.xlsx` y `.xls` y lee su primera hoja. La captura define una estructura para una hoja.
- **suposición tomada** — Se identifica un insumo por nombre, unidad y tipo, con el IU como dato adicional si está informado. Si hay más de una coincidencia posible o dos filas se contradicen para el mismo insumo, la ficha identifica esas filas y las excluye de la selección. Un insumo nuevo recibe un código de catálogo aunque tenga el IU vacío.

## Aprobación

El 1 de diciembre de 2026, el usuario aprobó los tres modos y la vista previa. También aprobó el modo automático para implementar y probar los dos flujos.
