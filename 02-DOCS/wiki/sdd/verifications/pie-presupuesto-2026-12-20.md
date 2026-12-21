---
type: verification
title: Verificación del pie de presupuesto
description: Evidencia de cierre del pie de presupuesto con líneas, fórmulas, asistente y desagregado.
tags: [sdd, verification, pie]
timestamp: 2026-12-20T21:40:00Z
topic: sdd
slug: pie-presupuesto
status: passed
---

# Verificación del pie de presupuesto

## Gate
- `cargo fmt --all --check` → PASS
- `cargo test --release --workspace --locked` → PASS
- `npm --prefix ui run check` → PASS
- `npm run check:lines` → PASS (286 archivos)

## Criterios
| Criterio | Evidencia |
| --- | --- |
| AC1 | Escritorio: tabla, selector de subpresupuesto, tres alcances y acciones visibles. |
| AC2 | `classic_percent_footer_matches_the_current_totals`: 455.78 / 319.04 / 5332.60 / 959.87 / 6292.47. |
| AC3 | Escritorio: contratación carga GG, UT e IGV; administración directa carga EX y oculta UT e IGV. Cancelar no cambia el pie. |
| AC4 | Unidad y escritorio: fórmula válida actualiza; `NOPE` muestra error. |
| AC5 | Unidad y escritorio: desagregado 2 × 10.00 = 20.00; cantidad vacía muestra `???`. |
| AC6 | Escritorio: cancelar deja «Pie destino»; aceptar copia «Gastos del resumen» y el desagregado. |
| AC7 | Escritorio: total en letras con `CON nn/100 SOLES`. Unidad: ignorar GG conserva el importe del pie. |
| AC8 | Unidad: solo resumen deja CD. Escritorio: el subpresupuesto se edita aparte y el diseño común copia el resumen. |
| AC9 | Reabrir SQLite conserva L1 y el desagregado. Revisión cerrada deja Asistente deshabilitado. |
| AC10 | `workbook_lists_the_current_footer_lines`. Calendario y fórmula leen `calculate_budget`. Presupuesto sin JSON abre con los tres porcentajes. |

Prueba de escritorio aislada: `C:\Users\rsant\AppData\Local\Temp\powerchost-footer-RC9NWX`.

## Rollback
Revertir los archivos del pie en `main`. El esquema v6 añade `footer_json` nullable; un presupuesto sin esa columna sigue leyendo los tres porcentajes.
