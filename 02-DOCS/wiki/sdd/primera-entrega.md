# Primera entrega de PowerChost

## Precisión y alcance

Monolito modular de escritorio para Windows con Tauri 2, React, TypeScript, Rust y SQLite. El núcleo utiliza decimales para cantidades, aportes y precios. Los datos viajan como texto decimal y mantienen su precisión en SQLite. Admitir seis decimales de entrada en cantidades, dimensiones, rendimientos y factores, y hasta dos en precios de insumos. Redondear cada aporte del APU a dos decimales con mitades alejadas de cero, sumar los aportes para obtener el precio unitario y redondear a dos decimales el producto del metrado por el precio unitario. Redondear cada concepto del pie antes de incorporarlo al siguiente. Estos criterios son decisiones iniciales de PowerChost. Los dos parciales de referencia de PowerCost son S/ 2,431.70 y S/ 2,126.08.

## Contrato entre interfaz, base y motor

Los nombres JSON y de parámetros están en `snake_case`. Los identificadores son cadenas estables. Los importes, cantidades, porcentajes y factores son cadenas decimales con punto. Los campos opcionales pueden omitirse o ser `null`. Las listas conservan su orden.

- `Workspace`: `folders`, `projects`, `resources`.
- `Folder`: `id`, `name`, `parent_id?`.
- `Project`: `id`, `name`, `client`, `location`, `folder_id?`, `budgets`.
- `Budget`: `id`, `name`, `currency`, `status` (`draft` o `closed`), `workday_hours`, `sub_budgets`, `prices`, `analyses`, `footer`.
- `SubBudget`: `id`, `name`, `nodes`.
- `Node`: `id`, `parent_id?`, `kind` (`title` o `item`), `code`, `name`, `unit`, `quantity`, `analysis_id?`, `measurements`.
- `Measurement`: `id`, `name`, `kind` (`normal` o `steel`), `count`, `length`, `width?`, `height?`, `weight_per_meter?`.
- `Resource`: `id`, `code`, `name`, `unit`, `kind` (`labor`, `material` o `equipment`), `unified_index?`.
- `Price`: `resource_id`, `amount`.
- `Analysis`: `id`, `name`, `unit`, `productivity`, `components`.
- `Component`: `id`, `resource_id`, `mode` (`quantity`, `crew` o `percent_labor`), `factor`.
- `Footer`: `overhead_percent`, `profit_percent`, `tax_percent`.
- `BudgetTotals`: `nodes`, `analyses`, `direct_cost`, `overhead`, `profit`, `subtotal`, `tax`, `total`.
- `NodeTotals`: `id`, `quantity`, `unit_price`, `partial`.
- `AnalysisTotals`: `id`, `unit_price`, `components`.
- `ComponentTotals`: `id`, `quantity`, `unit_price`, `partial`.

La cantidad directa aplica cuando la planilla está vacía. Un detalle normal usa factor, largo y dimensiones opcionales. Un detalle de acero usa factor, largo y peso por metro. Los títulos suman parciales monetarios de sus partidas. En el APU, cuadrilla usa `factor × jornada ÷ rendimiento`; porcentaje de mano de obra aplica la tasa al subtotal de mano de obra. En el pie inicial, gastos generales y utilidad se calculan sobre el directo y el impuesto sobre el subtotal. Los porcentajes son configurables.

La fórmula polinómica conserva la precisión de los aportes por índice al calcular incidencias. Los coeficientes finales se expresan con tres decimales y suman 1.000. El calendario valorizado usa los parciales ya redondeados del presupuesto y distribuye cada céntimo según los minutos laborables de Project.

Comandos de escritorio iniciales:

- `load_workspace()` devuelve `{ revision: integer, data: Workspace }`.
- `save_workspace(expected_revision, data)` devuelve `{ revision: integer, data: Workspace }`. Ejecuta una transacción y rechaza una revisión desactualizada. Respeta el cierre y protege los datos ya emitidos.
- `calculate_budget(budget, resources)` devuelve `BudgetTotals` o un mensaje preciso en español.
- `export_budget(budget, resources, path)` genera un `.xlsx` de presupuesto, APU e insumos en la ruta elegida por el usuario.

Los módulos Rust de dominio y cálculo son puros. El almacenamiento implementa la persistencia y conserva la revisión de guardado. Tauri coordina las llamadas y mantiene los errores de validación, persistencia y exportación separados. La interfaz maneja formularios y selección y presenta los resultados del motor.

## Comprobaciones de aceptación

Crear una obra, agregar dos subpresupuestos, reutilizar un APU, cargar metrados, calcular el pie, guardar, reiniciar y recuperar los datos. Comprobar que las revisiones cerradas conservan sus importes y que las exportaciones calculan con las mismas reglas. Verificar las escalas, las referencias y el límite de 250 líneas por archivo de código. Los módulos que se incorporen después consumen los resultados del presupuesto mediante contratos explícitos.
