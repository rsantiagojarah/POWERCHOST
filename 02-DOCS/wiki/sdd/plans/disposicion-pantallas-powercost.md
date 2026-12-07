---
type: plan
title: Plan de distribución de pantallas de PowerChost
timestamp: 2026-12-06
topic: sdd
slug: disposicion-pantallas-powercost
status: approved-in-autopilot
---

# Plan de distribución de pantallas

Referencia: [especificación](../specs/disposicion-pantallas-powercost.md), aprobada mediante «implementalo asi» tras los esquemas de terminal.

## 0. Global Constraints

- Mantener la aplicación de escritorio modular con Tauri, React, Rust y SQLite local.
- Mantener los archivos de código escrito a mano en 250 líneas o registrar la excepción en la revisión.
- El tema actual carbón azulado y turquesa, y los textos en español.
- La distribución ya acordada: presupuesto arriba, análisis o metrados abajo, con selección vinculada.
- No modificar los datos guardados, los cálculos, el alcance por revisión ni la protección de revisiones cerradas.
- La confirmación antes de descartar fórmulas editadas y los avisos de cambios pendientes al cerrar.
- Trabajar en main según las instrucciones explícitas del proyecto; conservar los cambios ajenos de AGENTS.md, .rsc.json y el registro de arranque local. No crear ramas ni publicar cambios.

## 1. Contexto y restricciones

AC1–AC6 fijan las áreas de las cuatro pantallas. AC7–AC8 conservan los flujos y protecciones. AC9 exige acceso a las herramientas a 1920 × 1080 y 960 × 620. Es una reorganización del cliente, sin migraciones, endpoints, dependencias de producción ni nuevas capacidades del motor.

## 2. Arquitectura

```text
App (interno: selección, guardas y datos)
  -> navegación global de cuatro opciones
  -> WorkBrowser: carpetas / obras / subpresupuestos
  -> BudgetView: herramientas / presupuesto / detalle / pestañas de subpresupuestos
  -> FormulaView: herramientas / tres bloques verticales
  -> ScheduleView: herramientas / tabla o calendario
  -> puente existente -> motor Rust y SQLite (existentes)
```

La decisión principal es conservar el estado y las guardas en App. Las nuevas áreas presentan los mismos datos y reciben callbacks existentes; no duplican estados persistentes ni cálculos. Insumos y Pie siguen siendo vistas secundarias con retorno visible al presupuesto.

## 3. Interfaces y contratos

- App conserva `discardFormula(proceed)` como única puerta al cambiar vista y contexto.
- WorkBrowser conserva `actions`, `active`, `budget`, `sub` y `showBudget()`. Muestra árbol de carpetas y las revisiones en un selector con administración accesible; la tabla inferior pasa a subpresupuestos.
- BudgetView conserva sus props actuales y añade cuatro props opcionales congeladas: `subBudgets?: SubBudget[]`, `selectSub?: (id: Id) => void`, `showResources?: () => void`, `showSummary?: () => void`. El llamador pasa todos. Seleccionar subpresupuesto descarta el node previo. Las nuevas acciones no alteran el motor.
- FormulaView, FormulaEditor y FormulaResults conservan sus props públicas. Pueden reorganizar sus contratos internos para colocar edición y resultado en sus bloques correspondientes; no cambian planning-api ni la persistencia.
- ScheduleView conserva sus props públicas. El selector local alterna tiempos/calendario sin desmontar el estado de programación ni permitir acciones durante una operación pendiente.

## 4. Datos y flujo

Se reutilizan Folder.parent_id, Project.budgets, Budget.sub_budgets y Selection. No hay cambios de modelo. Carpeta filtra obras; obra determina revisiones; revisión determina subpresupuestos; subpresupuesto determina partidas; partida determina análisis/metrado. El filtrado no permite que se editen elementos ajenos a la selección visible. Los cambios conservan las reglas del borrador y las advertencias actuales.

## 5. Estrategia de pruebas

| Criterios | Prueba y observación | Dependencias reales |
| --- | --- | --- |
| AC1, AC2 | Prueba de escritorio: cuatro opciones en columna, carpetas a la izquierda, obras sobre subpresupuestos, elección y revisión | React, Tauri y SQLite en directorio de prueba |
| AC3, AC4 | Partida seleccionada actualiza APU inferior; herramientas a ambos lados; pestañas cambian subpresupuesto; Insumos/Pie tienen retorno | Mismo cálculo real y eventos de selección |
| AC5 | Fórmula nueva/guardada, tres bloques verticales, agrupamiento y monomios conservan edición | API existente de fórmulas |
| AC6 | Tabla amplia y alternancia local de calendario; carga y errores visibles | Programación existente; no se necesita Project instalado para navegar |
| AC7, AC8 | Fórmula pendiente solicita confirmación; selección/reapertura y revisiones cerradas conservan protección | Tauri/SQLite; scripts de regresión existentes |
| AC9 | Bounding boxes y desbordamiento a 1920 × 1080 y 960 × 620; capturas locales | WebView2 real |

Se escribe primero la prueba de disposición y se observa su fallo en la interfaz previa. Se reutiliza `scripts/desktop-smoke.cjs` para abrir un proceso con datos de prueba aislados. Playwright es una herramienta local en `.rsc/test-deps`, sin modificar paquetes de producción. El cierre ejecuta los comandos de config.yaml, la compilación de interfaz y los smoke pertinentes. Las comprobaciones no ejecutadas se registran expresamente.

## 6. Secuencia y dependencias

Primero se congela el contrato de callbacks anterior y se prepara la prueba de escritorio. Después, tres unidades de archivos disjuntos trabajan en paralelo: navegación/Principal, presupuesto y planificación. Al terminar se ejecutan juntas las pruebas. La escritura compartida se limita al coordinador en documentos y pruebas de integración. No se realizan commits mientras las unidades estén activas.

## 7. Riesgos y decisiones

| Riesgo | Impacto | Control |
| --- | --- | --- |
| Navegación omite guarda de fórmulas | Pérdida del borrador | Todas las rutas globales y contextuales pasan por discardFormula; prueba de cancelar/descartar |
| Carpeta y selección muestran obras diferentes | Edición de contexto equivocado | Mantener coherencia al filtrar y probar carpeta vacía/cambio de obra |
| Paneles no caben a 960 × 620 | Acciones inaccesibles | minmax(0,1fr), overflow por región y prueba geométrica |
| Renombrar navegación rompe los smoke existentes | Regresiones ocultas | Mantener nombres accesibles compatibles cuando representan el mismo trabajo; ajustar recorridos si cambia legítimamente su ubicación |

El riesgo calculado mediante rsc sobre las rutas previstas es tier 1, un revisor y sin aprobación humana adicional. La elección del usuario autoriza completar y comprobar este trabajo. La instrucción del proyecto de trabajar en main tiene prioridad sobre la sugerencia genérica de aislamiento del skill plan. No hay decisiones abiertas de producto.

### Corrección del aislamiento del probador

Durante la comprobación, el ejecutable release ignoró el directorio de prueba, porque esa sustitución estaba limitada a debug_assertions. Se retiró la obra de prueba y sus cuatro insumos usando sus identificadores exactos y la revisión esperada, tras guardar una copia. La comparación con la copia confirmó que las 16 tablas restantes conservan sus filas; solo avanzó el contador de guardado.

Para impedir que vuelva a suceder, se amplía únicamente el soporte de pruebas: producción rechazará expresamente un directorio de prueba antes de abrir datos; depuración escribirá un recibo de sesión con un identificador único en el directorio efectivo. El helper de escritorio verificará ese recibo antes de entregar la página a una fixture. Las pruebas negativas usan funciones puras o archivos temporales propios, nunca lanzan producción. No se añade API ni se altera el funcionamiento normal, el modelo o los cálculos de producción.

Contrato congelado: `POWERCHOST_TEST_DATA_DIR` identifica el directorio aislado y `POWERCHOST_TEST_SESSION` contiene un UUID nuevo por proceso. El recibo se llama `.powerchost-test-session`, contiene exactamente ese UUID y se escribe bajo el directorio efectivo, solo en depuración y cuando ambas variables están presentes. El probador falla cerrado si falta o no coincide. Se comprueba selección normal, sustitución debug, rechazo release y recibo ausente/antiguo/válido.

## Tasks

| ID | [P] | Tarea y propietario | Done-check | Depends-on | Trace | Riesgo |
| --- | --- | --- | --- | --- | --- | --- |
| T001 | | Preparar prueba de integración y observar fallo de disposición, coordinador | `node scripts/layout-smoke.cjs` falla por navegación/distribución previa, no por importaciones | — | AC1–AC9 | 1 |
| T002 | [P] | Reorganizar navegación global y Principal, developer de shell | Pruebas de navegación y geometría de Principal, tipos válidos | T001 | AC1, AC2, AC7, AC8, AC9 | 1 |
| T003 | [P] | Añadir herramientas de acceso y pestañas a BudgetView, developer de presupuesto | Partida/APU y cambio de subpresupuesto en prueba de escritorio | T001 | AC3, AC4, AC7, AC9 | 1 |
| T004 | [P] | Reorganizar fórmula y programación, developer de planificación | Tres bloques de fórmula y alternancia calendario/tabla en prueba de escritorio | T001 | AC5, AC6, AC7, AC9 | 1 |
| T005 | | Integrar, revisar y verificar los cuatro recorridos | `npm --prefix ui run build`, `npm run check:lines`, comandos de config.yaml y smoke afectados pasan | T002,T003,T004,T006 | AC1–AC9 | 1 |
| T006 | | Corregir aislamiento y sincronización del probador, coordinador | Unit de sesión, pruebas Rust y apertura real acreditan directorio, rechazo release, nonce, plazo y proceso vivo | T002,T003,T004 | AC8 | 1 |

T006 se incorporó por la incidencia observada durante T005 y se cerró antes de la verificación final. Se conservaron los identificadores anteriores.

**T002 — Interfaces.** Consume ProjectActions, Project, Budget, SubBudget y callbacks existentes. Produce cuatro vistas globales y llamadas a BudgetView con las cuatro props congeladas en §3. Archivos propios: app.tsx, project-view.tsx y auxiliares de navegación/Principal, styles/layout.css y styles/project-browser.css. No editar los archivos de T003/T004.

**T003 — Interfaces.** Consume las props existentes de BudgetView y las cuatro props opcionales de §3; sus valores tienen el mismo alcance por presupuesto. Produce accesos a Insumos/Pie y pestañas inferiores. Archivos propios: budget-view.tsx, nuevos auxiliares del presupuesto y styles/tables.css. No editar app.tsx, planning ni layout.css.

**T004 — Interfaces.** Consume y produce las props públicas actuales de FormulaView y ScheduleView. Archivos propios: formula-view.tsx, formula-editor.tsx, formula-results.tsx, schedule-view.tsx, auxiliares propios y styles/planning.css. No editar app.tsx, layout.css, tables.css ni planning-api.ts.

## Previsión de revisión y entrega

La reorganización puede superar 400 líneas y 12 archivos; se reparte en tres unidades revisables y una integración. El riesgo calculado sobre las rutas es tier 1. Se hará una revisión independiente del conjunto con la especificación y el contrato de datos; la entrega queda local, sin publicación ni cambios de datos del usuario.

## Resolución de skills

Se usan plan, tasks, analyze, implement, parallel, ux, verify y review. El registro `.rsc/skill-registry.json` no existe; se usan las guías ya instaladas directamente, sin cambiar el harness. Las pruebas siguen los helpers de escritorio existentes. No se instala una nueva skill ni se cambia de modelo de sesión.
