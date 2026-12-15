---
type: progress
title: Acciones del cuadro Insertar insumo
timestamp: 2026-12-15T00:00:00Z
topic: sdd
slug: acciones-insertar-insumo
status: implementation-complete
---

# Avance de acciones de Insertar insumo

| Tarea | Estado | Evidencia |
| --- | --- | --- |
| T001 · Protección del catálogo | Hecha | `node scripts/resource-picker-actions-unit.mjs`: 5 casos aprobados, incluidos duplicados sin IU y códigos legados con espacios. |
| T002 · Conexión con obra y revisión | Hecha | `npm --prefix ui run check` aprobado; reutilizados los diálogos de importación y reemplazo. |
| T003 · Barra lateral y APU | Hecha | `node scripts/insert-resource-actions-smoke.cjs` aprobó los ocho botones, filtros, vista previa, alta e inserción. |
| T004 · Guardado y reapertura | Hecha | La misma prueba confirmó duplicación, edición, eliminación, reemplazo en la revisión activa y persistencia SQLite. |

La prueba de escritorio usa una carpeta aislada. La [captura de la ventana](../insertar-insumo-implementado.png) muestra el resultado. También se verificó que una fila seleccionada sigue visible si deja de coincidir con el filtro y que Ctrl+N no abre una tercera ficha desde un diálogo de importación.

También pasaron `scripts/resource-import-smoke.cjs`, `scripts/resource-replacement-smoke.cjs`, `scripts/apu-unique-resource-smoke.cjs` y `npm run check:lines` (233 archivos dentro del límite).

La interfaz de producción compiló con `npm --prefix ui run build`. La compilación del ejecutable de producción se detuvo porque la unidad C: no tenía espacio libre. Se retiraron únicamente los archivos incompletos de `target/release` con `cargo clean --release`; el ejecutable de depuración y los datos del proyecto permanecen disponibles.
