---
type: plan
title: Plan del catálogo de índices unificados INEI 2026
description: Persistencia, buscador y validación de índices unificados.
tags: [sdd, plan, insumos, inei]
timestamp: 2026-12-15T00:00:00Z
topic: sdd
slug: indices-unificados-inei-2026
status: approved-in-autopilot
---

# Plan del catálogo de índices unificados INEI 2026

> Especificación: [índices unificados](../specs/indices-unificados-inei-2026.md) · Constitución: [reglas del proyecto](../constitution.md) · Aprobación: «sí», 2026-12-15.

## 0. Restricciones globales

- «Mantener la aplicación de escritorio modular con Tauri, React, Rust y SQLite local. El motor Rust comparte el cálculo con los reportes.»
- «Conservar los importes de revisiones cerradas y la lectura de presupuestos anteriores.»
- «Mantener los archivos de código escrito a mano en 250 líneas o registrar la excepción en la revisión.»
- «Mantener la interfaz propia y en español, con etiquetas para los controles y mensajes que permitan corregir una entrada.»
- Relación oficial: R. J. N.° 016-2026-INEI, Anexo 1, base diciembre 2025 = 100.

## 1. Contexto y restricciones

El insumo ya guarda `unified_index` y el espacio de trabajo guarda catálogos en SQLite. El índice 47-1 necesita ampliar la lectura del código compuesto. No se modifican montos, fórmulas ni códigos anteriores.

## 2. Arquitectura

```mermaid
flowchart LR
  F[Ficha del insumo] --> P[Buscador IU]
  P --> C[Catálogo oficial y propio]
  C --> W[Workspace]
  W --> S[SQLite]
  F --> R[Insumo]
  R --> S
```

La relación oficial se suministra con la aplicación y se siembra sin duplicados en el catálogo del espacio de trabajo. Las entradas propias se guardan en el mismo catálogo. Un marcador permite incorporar futuras filas oficiales sin borrar datos previos. La ficha y el buscador comparten un borrador del catálogo; aceptar la ficha guarda el índice y el catálogo en una sola mutación del espacio de trabajo.

## 3. Interfaces y contratos

- **Preparar catálogo**: datos existentes → relación oficial más entradas propias, sin códigos duplicados. Conserva valores previos de insumos. Las filas oficiales prevalecen por código.
- **Buscar y seleccionar**: catálogo, código actual e insumos → código elegido y borrador del catálogo, o cancelación. Filtra por código y nombre. Ofrece alta, edición y eliminación de entradas propias con confirmación y bloqueo por uso.
- **Leer insumo**: formulario, catálogo y recurso actual → recurso validado o mensaje. Permite conservar un índice anterior sin modificarlo; para crear o cambiar exige un código de catálogo. Acepta 47-1 como índice distinto de 47.
- **Persistir**: al confirmar la ficha, recurso y catálogo viajan juntos al espacio de trabajo, cuyo guardado existente escribe el JSON de catálogos y la fila del recurso en SQLite.
- **Intercambiar obra**: el archivo incluye solo las entradas propias usadas por los insumos exportados. La importación incorpora entradas compatibles y rechaza los conflictos de código y nombre en la misma transacción.
- **Importar Excel**: la lectura de la columna IU acepta el código especial 47-1 como texto y lo entrega a la asignación de códigos de insumo existente.

## 4. Datos y flujo

**Entrada del índice**: código, nombre, origen oficial o propio. **Catálogo**: lista de entradas y versión de siembra. **Insumo**: código compuesto e índice. El código es único; la edición de una entrada propia usada cambia solo su nombre; su código es estable. Una eliminación exige que ningún insumo referencie el código.

1. Se abre la ficha desde el catálogo general o desde Insertar insumo.
2. El usuario abre el buscador, filtra y selecciona o mantiene una entrada propia.
3. El buscador entrega el código y el borrador a la ficha.
4. La ficha valida y aplica recurso y catálogo juntos.
5. Guardar conserva ambos en SQLite; al reabrir se reconstruye la lista sin duplicados.

El almacenamiento ya dispone de `project_catalogs.payload`; el campo nuevo de su JSON tiene valor predeterminado para abrir bases antiguas. No hay migración destructiva de esquema.

## 5. Estrategia de pruebas

| Criterio | Evidencia |
| --- | --- |
| AC1, AC2 | Prueba del buscador: controles, filtros, selección de 47-1 y cancelación. Captura de escritorio. |
| AC3 | Prueba de código compuesto y guardado/reapertura en SQLite. |
| AC4 | Prueba del conjunto de códigos contra el Anexo 1: 47-1 y 81–95 presentes, reagrupados ausentes. |
| AC5 | Prueba de alta/edición/eliminación propia y bloqueos oficial, usado y duplicado. |
| AC6, AC7 | Prueba de edición heredada y rechazo de código desconocido nuevo. |
| AC8 | Libro Excel con 47-1; exportación e importación a dos SQLite y conflicto atómico. |

## 6. Secuencia y tareas

| ID | Tarea | Terminado cuando | Criterio |
| --- | --- | --- | --- |
| T001 | Relación oficial y catálogo persistente | Datos y reglas pasan prueba; SQLite reabre lista. | AC3–AC5 |
| T002 | Código y validación de ficha | 47-1 y código heredado pasan pruebas. | AC3, AC6, AC7 |
| T003 | Buscador y acciones | Selección, filtros y mantenimiento funcionan desde ambas fichas. | AC1, AC2, AC5 |
| T004 | Compatibilidad y verificación de escritorio | Excel e intercambio conservan 47-1 y entradas propias; se guarda y reabre un caso real; tipos y límites pasan. | AC1–AC8 |

## 7. Riesgos y decisiones

- **Alta**: alterar índices heredados. Se conserva el valor sin cambio y no se remapea.
- **Media**: códigos duplicados entre oficial y propio. Se valida en la interfaz y el dominio.
- **Media**: dos diálogos modales y pérdida de foco. Se sigue el patrón del selector de unidades.
- **Media**: compilar en C: con poco espacio. Se reutiliza el perfil de desarrollo compacto.

## Decision queue

- [review-after] Q1 — Las entradas oficiales se mantienen de solo lectura y las acciones son para entradas propias; está registrado en la especificación, T001–T003.
