---
type: plan
title: Plan del catálogo de títulos
timestamp: 2026-12-12
branch: main
status: approved-in-autopilot
---
# Plan del catálogo de títulos

Especificación: [Catálogo común](../specs/catalogo-titulos.md). Constitución: [Reglas del proyecto](../constitution.md). Ejecución automática autorizada por el usuario.

## 0. Global Constraints
- «Mantener la aplicación de escritorio modular con Tauri, React, Rust y SQLite local.»
- «Mantener los archivos de código escrito a mano en 250 líneas o registrar la excepción en la revisión.»
- «Los importes, nombres, códigos, padres y vínculos de revisiones cerradas permanecen idénticos.»
- «Una operación exclusiva del catálogo no pierde ni guarda por sorpresa un borrador de presupuesto pendiente.»
- «Se exige percentil 95 de hasta 50 ms para filtrar y seleccionar, sin cálculos ni guardados por tecla o selección.»
- «Las pruebas de escritorio usarán exclusivamente una base aislada con recibo de sesión verificado.»
- Rama principal abierta: trabajar en main conservando los cambios existentes; no crear ramas o worktrees sin otra sesión concurrente, según AGENTS.md.

## 1. Contexto y restricciones
AC1–AC10 requieren un catálogo global y copias locales, no vínculos activos con los títulos del presupuesto. Se mantienen el cálculo, las reglas de numeración y la protección de revisiones cerradas. El guardado del catálogo debe convivir con un borrador no guardado y con la revisión de concurrencia del almacén.

## 2. Arquitectura
```text
Buscador de títulos (interno) -> servicio de catálogo (interno) -> puente Tauri (interno)
          |                                                        |
          v                                                        v
 inserción de copia (interno)                       almacén transaccional -> SQLite local
```
- Dominio: validar entradas, identidades, códigos y aplicar creación/edición/eliminación sin cambios parciales.
- Almacén: guardar exclusivamente el catálogo y avanzar su revisión compartida en una transacción.
- Servicio de interfaz: combinar el recibo del catálogo con el estado actual sin sustituir proyectos, insumos o borradores.
- Buscador: filtrar y mostrar una lista virtualizada, gestionar fichas y devolver una descripción para insertar.
- Presupuesto: insertar una copia usando su numeración y superior vigentes; conservar el formulario manual.

Decisión principal: guardar el catálogo de títulos dentro del contenedor de catálogos ya existente, con valores predeterminados para bases anteriores. Se evita una migración de tablas que no aporta una relación nueva necesaria. Una tabla independiente también sería viable, pero agregaría migración y más superficie de compatibilidad.

## 3. Interfaces y contratos
`update_title_catalog(expected_revision, action) -> { revision, catalog, selected_id } | error`
- Acción create: identidad nueva y nombre; asigna código automático único. Duplicar usa otra creación.
- Acción update: identidad existente y nombre; conserva código. Remove: identidad existente, sin tocar presupuestos.
- Comprueba revisión antes de escribir. Un error revierte toda la operación, incluida la revisión y el contador.
- El recibo devuelve solo el catálogo de títulos y su revisión, no reemplaza el presupuesto del cliente.

`mergeTitleCatalog(stored, receipt) -> stored actualizado`
- Conserva por identidad proyectos, recursos y otros catálogos del borrador; cambia solo catálogo de títulos y revisión.
- Conserva la condición de cambios pendientes. No ejecuta cálculo ni guardado completo.

`insertTitle(actions, description, mode, parent) -> selección de copia`
- Reutiliza la generación de códigos y la protección draft; el nuevo nodo es un título independiente.
- El contexto de superior queda fijado al abrir el buscador. Escribir usa el editor manual; cancelar vuelve al buscador.

## 4. Modelo y flujo de datos
- Entrada: id, código interno y nombre. Catálogo: entradas y siguiente código. Se almacena junto a los otros catálogos locales; faltar estos campos significa catálogo vacío.
- No se añade una relación entre entrada y nodo del presupuesto. Un nodo insertado copia el nombre y recibe su propio código y padre.
- Abrir y filtrar leen el catálogo en memoria. La consulta normalizada se reutiliza mientras las entradas no cambien.
- Confirmar una ficha llama al almacén; el cliente incorpora solo el recibo y mantiene su borrador. Aceptar después inserta la copia como cambio normal del presupuesto.
- Los formularios de proyecto deben conservar los campos del catálogo de títulos al actualizar clientes, ubicaciones y monedas.

## 5. Estrategia de comprobación
| Criterios | Evidencia prevista |
| --- | --- |
| AC3, AC8, AC9 | Pruebas Rust de valores predeterminados, validación, códigos estables, reapertura, concurrencia y reversión ante fallo de escritura. |
| AC4, AC5, AC6 | Pruebas unitarias de inserción y pruebas de escritorio de copias, modos, superior, revelado y entrada manual. |
| AC7 | Prueba de mezcla con igualdad de referencias y escritorio con metrado pendiente durante cambios del catálogo. |
| AC1, AC2, AC3 | Escritorio: búsqueda, alta, duplicación, edición, eliminación confirmada y estados vacíos. |
| AC9 | Guardar catálogo y formularios de proyecto sin perder los otros datos; revisión cerrada idéntica. |
| AC10 | Producción en instancia aislada con 10.000 títulos y 4.000 partidas; percentil 95 de 24 muestras tras calentamiento, límite 50 ms y prueba negativa que debe fallar. |

## 6. Secuencia y tareas
Los pasos comparten contratos y se ejecutan en orden. No hay tareas marcadas como paralelas.

| ID | P | Tarea | Depende | Criterios | Riesgo | Comprobación literal |
| --- | --- | --- | --- | --- | --- | --- |
| T001 | | Implementar dominio, guardado transaccional y comando del catálogo | — | AC3, AC8, AC9 | 1 | `cargo test --release -p powerchost-domain title_catalog`; `cargo test --release -p powerchost-storage title_catalog` |
| T002 | | Integrar recibos del catálogo y operaciones de inserción independientes | T001 | AC4, AC5, AC6, AC7, AC9 | 1 | `node --test scripts/title-catalog-unit.mjs`; `npm --prefix ui run check` |
| T003 | | Implementar buscador, fichas y acceso desde Título/Subtítulo | T002 | AC1, AC2, AC3, AC5, AC6, AC7 | 1 | `node scripts/title-catalog-smoke.cjs`; `node scripts/subtitle-smoke.cjs` |
| T004 | | Verificar velocidad, regresiones y aplicación actualizada | T003 | AC1–AC10 | 1 | `node scripts/title-catalog-latency-smoke.cjs`; negativa de ese control; `cargo fmt --all --check`; `cargo test --release --workspace --locked`; `npm --prefix ui run check`; `npm run check:lines`; `npm run build:app` |

Previsión de riesgo calculada con rsc para dominio, almacenamiento, comando y buscador: tier 1. Se recalcula sobre los cambios reales de cada tarea. Cada tarea usa prueba roja, verde y revisión independiente según su riesgo.

## 7. Riesgos y decisiones
1. Pérdida de borrador por recibir un estado completo: evitarlo con recibo limitado y mezcla que conserve referencias; comprobar metrado pendiente y guardado posterior.
2. Pérdida de catálogo al editar otra ficha: conservar títulos en la preparación de catálogos y lectura de clientes antiguos; comprobar ida y vuelta de los demás catálogos.
3. Catálogo grande que haga lenta la selección: índice normalizado estable y lista virtualizada; comprobar límite de 50 ms y ausencia de invocaciones por tecla.
4. Contexto de inserción que cambie al aceptar una ficha: capturarlo al abrir y validar que el superior siga existiendo al aplicar.
5. Escritura simultánea: revisión esperada y transacción; error visible y borrador intacto.

## Entrega y reversión

Correctivo técnico de T004: el control de dependencias detectó tres avisos previos de serde_json 1.0.154. Se actualiza esa dependencia a 1.0.157, versión correctiva indicada por RustSec, sin cambiar interfaces ni funcionalidades. Cargo también reajusta la referencia de cssparser-macros a syn 2.0.119, compatible con su requisito >=2,<4; no cambia la versión de otro paquete. El control fue rojo antes de la actualización; se repite junto con todas las pruebas Rust y el ejecutable. No cambia el alcance del catálogo.

La entrega autorizada es local: ejecutable actualizado y abierto tras cierre seguro de la aplicación. No se publica ni hace push sin petición. Se conservan los cambios previos del espacio de trabajo. No se altera el esquema de tablas. Para revertir, conservar la base y el ejecutable anteriores al reemplazo; los títulos insertados son copias normales y los presupuestos existentes no se migran.
