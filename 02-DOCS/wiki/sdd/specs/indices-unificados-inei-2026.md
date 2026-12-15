---
type: spec
title: Catálogo de índices unificados INEI 2026
description: Buscador de índices unificados vigente en la ficha del insumo.
tags: [sdd, spec, insumos, inei]
timestamp: 2026-12-15T00:00:00Z
topic: sdd
slug: indices-unificados-inei-2026
status: implemented
---

# Catálogo de índices unificados INEI 2026

## Problema y por qué

La ficha del insumo acepta un índice unificado como texto, pero no ofrece el catálogo ni el buscador que el usuario mostró en sus capturas. Esto obliga a recordar códigos y permite elegir un índice retirado sin advertencia.

## Qué pasa si no lo construimos

El usuario seguirá consultando la relación del INEI fuera de PowerChost y podrá asignar un código incorrecto al crear un insumo.

## La alternativa más barata

Dejar el campo de texto y enlazar el documento oficial. Permite consultar la relación, pero no buscar ni seleccionar el código desde la ficha, que es el flujo solicitado.

## Objetivos

Ofrecer en PowerChost la relación oficial de códigos y nombres vigente en 2026, con búsqueda desde **Datos del insumo** y conservación de los presupuestos anteriores.

## Usuarios y contexto

Una persona crea o edita insumos desde el catálogo general o desde **Insertar insumo** de un análisis de precios unitarios. Puede tener obras anteriores con índices de la base previa.

## Qué podrá hacer el usuario

- Abrir **Buscador de índices unificados** desde el campo **Índice unificado** en la ficha del insumo.
- Buscar por código o nombre, seleccionar una fila y aceptar o cancelar la selección.
- Ver el código y el nombre de cada índice del catálogo oficial 2026.
- Crear, modificar y eliminar entradas propias del catálogo, como muestran las acciones de la segunda captura. Las entradas oficiales se distinguen de las propias y no se pueden modificar ni eliminar.

## Qué resultado obtiene

El buscador presenta la relación del Anexo 1 de la **Resolución Jefatural N.° 016-2026-INEI**, publicada el 20 de enero de 2026, con base diciembre de 2025 = 100. Incluye los códigos nuevos hasta el 95 y el código especial 47-1. Al aceptar una fila, su código aparece en la ficha del insumo y se conserva al guardar y reabrir. Al cancelar, el valor previo permanece.

La [captura del usuario de Datos del insumo](../indice-unificado-ficha-referencia.png) fija la ubicación del campo y su botón de búsqueda. La [captura de Buscador de índices unificados](../indice-unificado-buscador-referencia.png) fija el flujo de búsqueda, selección y las acciones **Nuevo**, **Modificar datos** y **Eliminar**. Se usa la interfaz y el tema propios de PowerChost.

## Comportamiento

El buscador se abre encima de la ficha sin perder los datos ya escritos. Los filtros de código y nombre reducen las filas visibles. La selección solo modifica la ficha cuando se acepta. Las acciones de mantenimiento muestran el motivo cuando están bloqueadas. El catálogo se conserva junto con los demás datos locales de la aplicación.

## Qué debe respetar

- La relación de código y nombre procede del [Anexo 1 oficial del INEI](https://cdn.www.gob.pe/uploads/document/file/9315744/4025211-r-j-n-016-2026-inei-cambio-de-base-dic-2025-iupc.pdf?v=1773845214). El selector indica la fuente y la base aplicable.
- Los insumos y fórmulas ya guardados con códigos de la base anterior conservan sus códigos; no se convierten automáticamente ni se alteran importes de revisiones cerradas.
- La ficha admite la entrada manual de un código. Al crear o cambiar un índice, debe corresponder a una entrada del catálogo oficial o propia; al editar sin cambiar un código antiguo, se conserva con una indicación de que no pertenece al catálogo vigente.
- Las entradas propias y oficiales sobreviven al cierre y reapertura de la base de datos. No puede haber códigos duplicados. Una entrada propia usada por un insumo no se elimina.
- El código 47-1 funciona en los insumos y en la lectura de su código compuesto; no se trunca ni se interpreta como 47.
- La importación de insumos desde Excel acepta 47-1 en la columna de índice. Al exportar una obra en formato PowerChost, viajan los índices propios necesarios para sus insumos; la importación rechaza un código propio con distinto nombre en la base destino, sin modificar esa base.

## Cómo lo demuestra

Una prueba comprueba los códigos y nombres contra el Anexo 1, incluyendo 21, 47-1, 80 y 95 y la ausencia de códigos reagrupados. Una prueba funcional abre la ficha, busca y selecciona 47-1, crea un insumo, guarda y reabre la base. Otras pruebas comprueban cancelación, duplicados, las acciones sobre entradas propias, protección de oficiales y de entradas usadas, y conservación de un insumo antiguo. Para el intercambio, una prueba con dos bases verifica conservación de un índice propio usado y conflicto atómico; otra prueba negativa usa `96-CEMENTO` para impedir una referencia falsa y `MAT01` con IU heredado `0` para comprobar su normalización. Se registra una captura del buscador en la aplicación.

## Criterios de aceptación

1. Dada una ficha de insumo nueva, al pulsar **Buscar índice unificado** aparece el catálogo oficial INEI 2026 con columnas **Código** y **Nombre**, filtros y la fuente normativa.
2. Al buscar por código o nombre, la lista muestra las coincidencias; al elegir 47-1 y aceptar, la ficha muestra 47-1. Cancelar no cambia el campo.
3. Al guardar y reabrir, un insumo con 47-1 conserva ese índice y su código compuesto, sin colisionar con un insumo de índice 47.
4. Las entradas oficiales de 2026 incluyen los códigos 81 a 95 y 47-1, y excluyen como vigentes 22, 23, 45, 64, 69, 70 y 73, reagrupados por el INEI.
5. **Nuevo** crea una entrada propia con código único y nombre no vacío; **Modificar datos** actualiza una entrada propia; **Eliminar** exige confirmación y solo elimina una entrada propia sin insumos vinculados. Las entradas oficiales no admiten modificación ni eliminación.
6. Un insumo anterior con un código no vigente mantiene su valor al editar otros datos y al reabrir la base. El buscador informa que ese código no está vigente si es el valor actual.
7. Al crear o cambiar un índice manualmente por un código ausente del catálogo, la ficha explica el error y permite corregirlo.
8. Una fila Excel con índice 47-1 se lee con ese valor, y una obra con un índice propio usado conserva su código y nombre al exportarla e importarla en otra base. Un nombre en conflicto impide la importación sin cambios parciales.

## Fuera de alcance

- Valores numéricos mensuales de los IUPC por área geográfica y cálculo de reajustes con esos valores.
- Migración automática de códigos de índices anteriores y cambios en fórmulas polinómicas existentes.
- Sincronización automática con futuras resoluciones del INEI.

## Puntos a clarificar

- **suposición tomada** — Las capturas piden el catálogo de códigos y nombres, no las series numéricas mensuales. *Base:* el buscador mostrado solo tiene las columnas **Código** y **Nombre**.
- **suposición tomada** — Las entradas oficiales son de solo lectura y las acciones de mantenimiento actúan sobre entradas propias. *Base:* así se preserva una relación oficial comprobable y se ofrecen las acciones de la captura.
- **suposición tomada** — Un índice heredado puede permanecer en un insumo anterior, pero los nuevos se validan contra el catálogo actual o propio. *Base:* la constitución exige conservar presupuestos anteriores.

## Aprobación

2026-12-15 — El usuario respondió «sí» a la aprobación del alcance y la implementación completa.

Entrega local 0.1.0: buscador y catálogo comprobados en `target/standalone/PowerChost.exe`; evidencia y pruebas en [verificación](../verifications/indices-unificados-inei-2026-12-15.md).
