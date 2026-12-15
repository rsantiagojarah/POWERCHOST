---
type: spec
title: Acciones del cuadro Insertar insumo
description: Acciones de catálogo e importación dentro del buscador de insumos del APU.
tags: [sdd, spec, insumos, apu]
timestamp: 2026-12-15T00:00:00Z
topic: sdd
slug: acciones-insertar-insumo
status: implemented
---

# Acciones del cuadro Insertar insumo

## Problema y por qué

Durante la edición de un análisis de precios unitarios (APU), el usuario debe salir de **Insertar insumo** para importar precios, editar datos o reemplazar insumos. La [captura proporcionada por el usuario](../insertar-insumo-referencia.png) muestra esas acciones junto al listado y la vista previa del APU.

## Qué pasa si no lo construimos

El usuario cambia de pantalla para gestionar un insumo y luego debe volver a localizar el APU y el insumo. Las acciones de duplicar y eliminar tampoco están disponibles desde el buscador.

## La alternativa más barata

Conservar el cuadro actual y gestionar precios, edición y reemplazo desde **Insumos**. Esto permite completar la operación, pero interrumpe la selección y no ofrece los controles que el usuario señaló en la captura.

## Objetivos

Permitir que el usuario gestione insumos desde el cuadro **Insertar insumo** mientras ve el APU activo y mantiene su selección.

## Usuarios y contexto

Una persona edita una revisión en borrador y abre **Insertar insumo** desde un APU. El catálogo puede compartir insumos con otras revisiones y obras.

## Qué podrá hacer el usuario

En el cuadro **Insertar insumo** verá, junto a la tabla, estas acciones de la referencia: **Importar precios**, **Nuevo**, **Duplicar**, **Editar insumo**, **Eliminar insumo** y **Reemplazar**. Abajo verá **Insertar insumo** y **Cerrar**. La tabla conservará sus filtros y el cuadro mostrará la vista previa del APU activo.

**Importar precios** y **Nuevo** estarán disponibles sin seleccionar una fila. Las otras acciones requieren un insumo seleccionado. **Reemplazar** también requiere que ese insumo esté usado en la revisión activa. Cada acción deshabilitada explica el motivo.

## Qué resultado obtiene

| Acción | Resultado visible |
| --- | --- |
| Importar precios | Elige **Desde otro presupuesto** o **Desde Excel**, usa el flujo ya disponible y vuelve al buscador con los precios actualizados. La importación no inserta por sí sola el insumo seleccionado en el APU. |
| Nuevo | Crea un insumo del catálogo y lo inserta en el APU activo, como hace el botón actual. |
| Duplicar | Abre una ficha con los datos del insumo seleccionado. La copia recibe identidad y código nuevos. Al aceptar, aparece en el catálogo y queda seleccionada para insertarla. El precio no se copia. |
| Editar insumo | Abre los datos del insumo seleccionado. Al aceptar, la fila muestra los cambios. Si una revisión cerrada usa el insumo, la edición queda bloqueada y se explica el motivo. |
| Eliminar insumo | Pide confirmación y elimina del catálogo el insumo seleccionado solo si no aparece en ningún APU ni tiene precios registrados en alguna revisión. Si tiene referencias, informa cuáles impiden eliminarlo. |
| Reemplazar | Abre el reemplazo ya definido para el insumo seleccionado cuando se usa en la revisión activa. La ficha muestra el alcance y el factor; al confirmar, vuelve al APU y marca el recálculo pendiente. |
| Insertar insumo | Agrega el insumo seleccionado al APU activo y mantiene abierto el cuadro para insertar otro. Si ya está incluido, impide duplicar el aporte. |
| Cerrar | Cierra el cuadro sin aplicar la operación que estuviera sin confirmar. |

## Comportamiento

La selección de una fila determina el origen de **Duplicar**, **Editar insumo**, **Eliminar insumo**, **Reemplazar** e **Insertar insumo**. El cuadro conserva filtros y selección al volver de una ficha. Una ficha cancelada deja el catálogo, los precios y el APU como estaban. Una acción que no puede aplicarse queda deshabilitada con una explicación visible.

## Qué debe respetar

- Conserva la distribución propia de Powerchost, en español, con las acciones laterales y los dos botones inferiores como en la captura. No copia la marca ni los iconos de PowerCost.
- La revisión cerrada permanece de solo lectura. El catálogo compartido conserva los vínculos de los insumos usados.
- Los precios pertenecen a cada revisión. Las dos importaciones conservan los modos y reglas ya aprobados en [importación entre presupuestos](importacion-precios-entre-presupuestos.md) e [importación desde Excel](importacion-insumos-excel.md).
- Reemplazar conserva el alcance y las reglas de [reemplazo individual](reemplazo-individual-insumos.md): cambia la revisión activa, no otras obras o revisiones.
- La vista previa, los filtros, la selección, la prevención de duplicados y el guardado del presupuesto mantienen su comportamiento actual.

## Cómo lo demuestra

La comprobación abre una obra de prueba con un APU, dos insumos, otra revisión y una revisión cerrada. Registra la ventana antes y después de cada acción, el APU visible y los datos tras guardar y reabrir. Las pruebas automatizadas comprueban los estados permitidos, los bloqueos, el alcance del reemplazo y la conservación de precios y vínculos. La captura del usuario sirve como referencia de disposición, etiquetas y acciones.

## Criterios de aceptación

1. Dada una revisión en borrador, al abrir **Insertar insumo** aparecen las seis acciones laterales, **Insertar insumo**, **Cerrar**, los filtros y la vista previa del APU.
2. Al seleccionar un insumo, **Duplicar** y **Editar insumo** abren fichas con ese insumo. Cancelar no cambia el catálogo. Confirmar una copia crea otro código y deja intacto el original.
3. Al crear un insumo, este se inserta en el APU activo. Al insertar un insumo existente, el cuadro sigue abierto y el mismo código no se añade dos veces al APU.
4. **Importar precios** ofrece los dos orígenes aprobados. Confirmar actualiza solo los precios que corresponden a la revisión activa; cancelar no los cambia.
5. **Reemplazar** usa el insumo seleccionado como origen. La confirmación afecta los APU de la revisión activa según la regla aprobada. La cancelación conserva la composición.
6. **Eliminar insumo** exige confirmación. No elimina un insumo con aportes o precios referenciados, ni uno usado por una revisión cerrada; explica el bloqueo. Un insumo sin referencias desaparece tras confirmar.
7. En una revisión cerrada, **Insertar insumo** permanece deshabilitado, como ocurre ahora. El catálogo general conserva la consulta de insumos.
8. Tras guardar y reabrir, persisten los insumos creados, duplicados o editados, los precios importados y el reemplazo confirmado. Otra obra conserva sus precios y APU.

## Fuera de alcance

- Reemplazo en bloque, sugerencias automáticas y la opción **También eliminar precio** de PowerCost.
- Cambio de las reglas del motor de cálculo, de los códigos existentes o de los formatos de importación.
- Eliminación forzada de insumos usados y edición de revisiones cerradas.
- Búsqueda avanzada adicional a los filtros actuales.

## Puntos a clarificar

- **suposición tomada** — La captura destaca las seis acciones laterales y los dos botones inferiores. Los filtros y la vista previa actuales permanecen; la casilla de búsqueda avanzada queda fuera de esta entrega. *Base:* son los controles marcados en rojo por el usuario.
- **suposición tomada** — **Eliminar insumo** actúa sobre el catálogo general y solo admite insumos sin referencias. *Base:* la etiqueta de la captura nombra al insumo, mientras el APU ya dispone de **Quitar** para retirar un aporte.
- **suposición tomada** — **Duplicar** copia datos descriptivos y propone otro código; no copia el precio. *Base:* el precio pertenece a la revisión, mientras la identidad del insumo pertenece al catálogo.
- **suposición tomada** — **Reemplazar** aplica a la revisión activa, como ya aprobó el usuario para esa función.
- **suposición tomada** — La revisión cerrada conserva el bloqueo actual de **Insertar insumo**. *Base:* el editor del APU ya impide abrir este cuadro cuando la revisión no está en borrador.

## Clarificaciones

- 2026-12-15 — Se revisaron la captura, el editor actual, la constitución y las especificaciones de importación y reemplazo. Los controles marcados en rojo fijan el alcance visual. El cuadro se abre solo en borradores; la revisión cerrada conserva su bloqueo actual.

## Aprobación

El usuario aprobó la especificación y la implementación continua el 15 de diciembre de 2026.
