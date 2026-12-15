---
type: progress
title: Avance del catálogo de índices unificados
timestamp: 2026-12-15T00:00:00Z
topic: sdd
slug: indices-unificados-inei-2026
status: implementation-complete
---

# Avance del catálogo de índices unificados

- [x] Especificación aprobada por el usuario.
- [x] Plan y análisis de consistencia preparados.
- [x] T001 Relación oficial y catálogo persistente: 78 códigos, SQLite y reapertura.
- [x] T002 Código y validación de ficha: 47-1, código heredado y rechazo de índice ausente.
- [x] T003 Buscador y acciones: filtros, selección, alta, edición y eliminación propia protegida.
- [x] T004 Compatibilidad y escritorio: Excel 47-1, intercambio de índices propios, pruebas y ejecutable independiente.

## Evidencia de cierre

- `node --test scripts/unified-indices-unit.mjs scripts/resource-picker-actions-unit.mjs scripts/resource-import-unit.mjs scripts/title-catalog-unit.mjs`: 21 pruebas verdes.
- `cargo test --workspace --locked -q`: toda la batería pasa; una prueba de Office permanece omitida por el proyecto.
- `node scripts/unified-index-smoke.cjs`: guardar y reabrir en SQLite, incluso con Vite cerrado; evidencia `.rsc/qa/unified-index-st7sa8`.
- `node scripts/project-exchange-smoke.cjs`: intercambio de obra sin regresiones; evidencia `.rsc/qa/project-exchange-xx9ZO2`.
- `npm --prefix ui run build`, `npx tauri build --debug --no-bundle`, `npm run check:lines`, `cargo fmt --all --check` y `rsc spec gate`: verdes.
- [Captura del buscador implementado](../indices-unificados-implementado.png).
- Revisión adversarial: cinco hallazgos únicos corregidos; segunda revisión sin hallazgos abiertos. Ledger L1–L5 cerrado como `fixed`.
- Ejecutable local: `target/standalone/PowerChost.exe`. Se abrió con ventana PowerChost y estado `Responding=True`.

## Decision queue

- [review-after] Q1 — Las entradas oficiales se mantienen de solo lectura y las acciones son para entradas propias; está registrado en la especificación, T001–T003.
