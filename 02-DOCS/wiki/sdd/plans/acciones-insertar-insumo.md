---
type: plan
title: Plan de acciones en Insertar insumo
timestamp: 2026-12-15T00:00:00Z
topic: sdd
status: implemented
---

# Plan de acciones en Insertar insumo

## 0. Restricciones globales

- «Mantener la aplicación de escritorio modular con Tauri, React, Rust y SQLite local. El motor Rust comparte el cálculo con los reportes.»
- «Conservar los importes de revisiones cerradas y la lectura de presupuestos anteriores. Aplicar las reglas decimales de la primera entrega y guardar juntas las escrituras que forman una operación.»
- «Mantener los archivos de código escrito a mano en 250 líneas o registrar la excepción en la revisión.»
- «Mantener la interfaz propia y en español, con etiquetas para los controles y mensajes que permitan corregir una entrada. Verificar el recorrido afectado en la aplicación de escritorio.»
- La especificación aprobada es [acciones-insertar-insumo.md](../specs/acciones-insertar-insumo.md). La captura del usuario es [insertar-insumo-referencia.png](../insertar-insumo-referencia.png).

## 1. Contexto y restricciones

El buscador actual muestra filtros, uso consolidado, precio, vista previa y **Nuevo insumo**. El catálogo general ya ofrece importación, edición y reemplazo. El plan reutiliza sus flujos para conservar las reglas aprobadas. La eliminación y la duplicación de un recurso aún requieren contratos de catálogo.

## 2. Arquitectura

```mermaid
flowchart LR
  App[App: estado de obra y revisión] --> Budget[BudgetView]
  Budget --> Analysis[AnalysisEditor]
  Analysis --> Picker[Insertar insumo]
  Picker --> Catalog[Acciones del catálogo]
  Picker --> Import[Importación existente]
  Picker --> Replace[Reemplazo existente]
  Catalog --> Workspace[Workspace local]
  Import --> Workspace
  Replace --> Workspace
```

La decisión principal es conservar un solo catálogo y los flujos de importación y reemplazo existentes. El buscador recibe acciones de la aplicación; no guarda una segunda copia de los insumos ni define reglas nuevas de cálculo. Una pequeña capa de acciones atiende selección, formularios y bloqueos. El cuadro conserva la tabla y la vista previa actuales.

## 3. Interfaces y contratos

- **Contexto del buscador:** obra y revisión activas, catálogo completo, mutación del espacio de trabajo, importación de precios y reemplazo de la revisión. La acción rechaza cambios si la revisión ya no está en borrador.
- **Duplicar:** toma descripción, unidad, tipo e índice del origen; crea una identidad y código nuevos. No copia el precio ni modifica el origen. La copia queda seleccionada.
- **Editar:** aplica cambios al mismo insumo del catálogo. Rechaza la edición si una revisión cerrada lo utiliza, incluyendo un precio registrado.
- **Eliminar:** consulta referencias en todos los APU y precios de todas las obras y revisiones. Solo elimina tras confirmación cuando no existe ninguna referencia. Cancelar o fallar conserva el catálogo.
- **Importar:** abre el selector de dos orígenes aprobado. Al cerrar, recupera el buscador, filtros y selección. Los precios se aplican a la revisión activa.
- **Reemplazar:** usa el insumo seleccionado como origen y el flujo aprobado de factor y destino. Solo puede abrirse cuando el origen participa en la revisión activa.
- **Nuevo e Insertar:** conservan las reglas actuales de alta, inserción repetida y rechazo de códigos repetidos en el APU.

## 4. Datos y flujo

Los insumos viven en el catálogo compartido del espacio de trabajo. Los precios viven en la revisión. Los aportes viven en cada APU. El buscador mantiene filtros, selección y la acción secundaria abierta como estado de pantalla. Las operaciones usan las mutaciones y la persistencia actuales; **Guardar** conserva el borrador. Importar y reemplazar mantienen sus propias reglas y avisos de recálculo.

## 5. Estrategia de pruebas

| Criterio | Nivel y prueba |
| --- | --- |
| AC1, AC7 | Prueba de escritorio: controles visibles, botones deshabilitados y vista previa; revisión cerrada conserva su bloqueo. |
| AC2, AC6 | Prueba de catálogo: duplicado con código distinto; edición preserva identidad; eliminación solo sin referencias; cancelación y bloqueo. |
| AC3 | Prueba de escritorio existente ampliada: crear e insertar, mantener cuadro abierto y no duplicar un código. |
| AC4 | Prueba de escritorio: los dos orígenes de importación aparecen desde el buscador; confirmar y cancelar conservan el alcance de precios. |
| AC5 | Prueba de escritorio: reemplazar desde el buscador usa origen seleccionado y cambia solo la revisión activa. |
| AC8 | Guardar y reabrir el espacio de trabajo de prueba; comparar catálogo, precios, APU y revisión ajena. |

Las pruebas de escritorio usan SQLite temporal y la aplicación Tauri de prueba. Los casos de catálogo puro no necesitan abrir la ventana. La comprobación final incluye tipos, límites de líneas y una inspección visual del cuadro.

## 6. Secuencia

1. Fijar los contratos de duplicación, edición protegida y eliminación, con pruebas pequeñas.
2. Conectar el buscador con los flujos de catálogo, importación y reemplazo.
3. Disponer la barra lateral y los botones inferiores de la referencia.
4. Ejecutar el recorrido de escritorio, guardar, reabrir y revisar el conjunto de cambios.

## 7. Riesgos y decisiones

| Prioridad | Riesgo | Señal y mitigación |
| --- | --- | --- |
| Alta | Edición o eliminación cambia datos usados por otra revisión. | Comprobar referencias en todas las obras y precios antes de mutar; proteger revisiones cerradas. |
| Alta | Dos cuadros modales compiten por el foco. | Montar importación y reemplazo como cuadros hermanos; probar regreso al buscador y cancelación. |
| Media | Un duplicado hereda el código o precio del origen. | Usar nueva identidad y validación de código; verificar que el precio queda pendiente. |
| Media | El buscador crece más allá de 250 líneas. | Separar la barra de acciones de la tabla y mantener el control de líneas. |

La rama principal está abierta. La instrucción del proyecto indica trabajar en ella cuando no exige aislamiento permanente; `rsc isolation status` mostró `on`, no `always`.

## Tareas

| ID | [P] | Título | Comprobación de terminado | Depende de | Criterio | Riesgo |
| --- | --- | --- | --- | --- | --- | --- |
| T001 |  | Definir acciones seguras de catálogo | `node scripts/resource-picker-actions-unit.mjs` pasa casos de duplicación, edición protegida, eliminación y cancelación. | — | AC2, AC6 | 1 |
| T002 |  | Conectar acciones con la obra y revisión | `npm --prefix ui run check` pasa y el cuadro usa los flujos existentes de importación y reemplazo. | T001 | AC4, AC5, AC8 | 1 |
| T003 |  | Disponer controles y conservar el APU | `node scripts/insert-resource-actions-smoke.cjs` encuentra seis acciones laterales, dos inferiores, filtros y vista previa; comprueba alta e inserción sin duplicados. | T002 | AC1, AC3, AC7 | 1 |
| T004 |  | Verificar guardado y reabrir | `node scripts/insert-resource-actions-smoke.cjs` comprueba cancelación, importación, reemplazo, eliminación bloqueada y persistencia; `npm run check:lines` pasa. | T003 | AC4, AC5, AC6, AC8 | 1 |

### Interfaces por tarea

- T001 produce decisiones de catálogo a partir del espacio de trabajo completo. Consume insumos, precios y aportes de todas las revisiones; no altera el motor de cálculo.
- T002 consume los contratos de T001. Produce acciones del buscador que reciben la obra y revisión activas; reutiliza los contratos de importación y reemplazo existentes.
- T003 consume las acciones de T002. Produce los controles visibles y estados deshabilitados; conserva la tabla y el APU actuales.
- T004 consume el flujo completo. Produce evidencia de escritorio sobre SQLite temporal y reabre para comprobar los datos.
