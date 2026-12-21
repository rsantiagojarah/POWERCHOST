---
type: analysis
title: Consistencia del pie de presupuesto
description: Cruce de constitución, especificación, plan y tareas del pie de presupuesto.
tags: [sdd, analysis, pie]
timestamp: 2026-12-20T19:50:00Z
topic: sdd
slug: pie-presupuesto
---

# Consistencia del pie de presupuesto

**GATE: PASS** — 0 CRITICAL, 0 HIGH, 2 MEDIUM, 1 LOW.

## Mapa de cobertura

```text
REQ-ID | Spec requirement                         | Plan section | Task(s)        | Status
------ | ---------------------------------------- | ------------ | -------------- | ----------
AC1    | Tabla, alcance y acciones visibles       | §3, §5       | T007, T009     | covered
AC2    | Pie 10/7/18 igual al cálculo actual      | §4, §5       | T001, T002, T004 | covered
AC3    | Asistente contratación y adm. directa    | §3, §5       | T007, T009     | covered
AC4    | Fórmula válida e inválida                | §3, §5       | T003, T004     | covered
AC5    | Desagregado, total y ???                 | §4, §5       | T003, T004, T007 | covered
AC6    | Importar y cancelar                      | §3, §5       | T007, T009     | covered
AC7    | Total en letras e ignorar en polinómica  | §4, §5       | T003, T004, T008 | covered
AC8    | Alcances y copias                        | §4, §5       | T003, T004, T007 | covered
AC9    | Guardar, reabrir y revisión cerrada      | §4, §5       | T005–T007, T009 | covered
AC10   | Excel, calendario y presupuesto anterior | §4, §5       | T002, T006, T008, T009 | covered
```

## Hallazgos

| # | Severity | Type | Artifact A | Artifact B | Conflict | Resolve in |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | MEDIUM | AMBIGUOUS | spec §Desagregado | plan §4 | La cantidad con personas, tiempo y participación no fija si el porcentaje se divide entre 100 | implement, con decisión registrada |
| 2 | MEDIUM | AMBIGUOUS | spec AC7 | spec §área no formulable | El efecto de ignorar con índice propio de fórmula queda sin contrastar con PowerCost | review-after |
| 3 | LOW | wording | plan §3 `preview_footer` | código actual `preview_budget` | El plan nombra un comando nuevo; el motor puede extender `preview_budget` | implement |

## Por qué no bloquea

Los MEDIUM no impiden construir. La cantidad del desagregado se puede fijar al implementar y dejar constancia. El índice propio de fórmula ya estaba diferido en la especificación aprobada.

## Enrutado

- Implementar T001–T010 en `main`.
- Registrar la fórmula de cantidad del desagregado en `decisions.md`.
- Dejar el índice propio de fórmula como revisión posterior.
