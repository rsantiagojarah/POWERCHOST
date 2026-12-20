---
type: plan
title: Plan del pie de presupuesto con líneas, fórmulas, asistente y desagregado
description: Estructura para un pie editable, compatible con presupuestos anteriores y con los consumidores actuales del total.
tags: [sdd, plan, pie]
timestamp: 2026-12-20T19:40:00Z
topic: sdd
slug: pie-presupuesto
status: draft
---

# Plan del pie de presupuesto

> Spec: [../specs/pie-presupuesto.md](../specs/pie-presupuesto.md) · Constitution: [../constitution.md](../constitution.md) · Status: draft
> Last updated: 2026-12-20

## 0. Restricciones globales

- «Mantener la aplicación de escritorio modular con Tauri, React, Rust y SQLite local. El motor Rust comparte el cálculo con los reportes.»
- «Conservar los importes de revisiones cerradas y la lectura de presupuestos anteriores. Aplicar las reglas decimales de la primera entrega y guardar juntas las escrituras que forman una operación.»
- «Mantener los archivos de código escrito a mano en 250 líneas o registrar la excepción en la revisión.»
- «Mantener la interfaz propia y en español, con etiquetas para los controles y mensajes que permitan corregir una entrada. Verificar el recorrido afectado en la aplicación de escritorio.»
- Redondear cada concepto del pie antes de usarlo en el siguiente.
- Cantidades: hasta seis decimales. Precios: hasta dos decimales. Mitades alejadas de cero.
- Trabajar en `main`, por decisión del usuario del 20 de diciembre de 2026.
- La especificación aprobada es [pie-presupuesto.md](../specs/pie-presupuesto.md).

## 1. Contexto y restricciones

- Criterios que fijan el diseño: spec AC1 a AC10.
- Hoy el pie solo guarda tres porcentajes y el motor calcula gastos generales, utilidad, impuesto y total de forma fija.
- Excel, fórmula polinómica y calendario leen esos totales.
- Fuera de alcance: apariencia de PowerCost, importar desde Excel o PowerCost, editor nuevo de fórmula, acelerar el recálculo.

## 2. Arquitectura

```text
[Pie de presupuesto UI] --> [estado de la revisión]
         |                         |
         v                         v
[asistente / desagregado] --> [motor de pie]
                                   |
                                   v
                    [totales] --> [Excel / fórmula / calendario]
                                   |
                                   v
                              [SQLite]
```

- **Vista Pie** (interno) — muestra líneas, alcance, asistente y detalle.
- **Motor de pie** (interno) — evalúa fórmulas, desagregados y errores.
- **Almacén** (interno) — guarda líneas y lee presupuestos anteriores.
- **Consumidores** (interno) — Excel, fórmula y calendario usan el total del motor.

**Decisión principal:** el motor Rust calcula el pie. La interfaz no inventa importes. Así se respeta que reportes y fórmula compartan el mismo cálculo.

## 3. Interfaces y contratos

```text
preview_footer(budget, resources, scope) -> FooterPreview | Error
  - scope: resumen | subpresupuesto
  - si no hay líneas guardadas, usa el pie equivalente a los tres porcentajes
  - error visible si hay fórmula inválida, variable inexistente o ciclo
  - revisión cerrada: solo lectura

apply_footer_assistant(budget, style, percents, flags) -> Budget | Error
  - style: contratacion | administracion_directa
  - reemplaza el pie del alcance activo tras confirmación si ya hay líneas propias

import_footer(source_budget, target_budget, scope) -> Budget | Error
  - copia líneas, fórmulas y desagregado
  - el origen puede ser una revisión cerrada
  - cancelar no cambia el destino
```

Invariante: una revisión cerrada no acepta cambios de pie. Los importes cerrados no se recalculan al abrir.

## 4. Datos y flujo

**Entidades**

- **Pie** — alcance, líneas ordenadas, diseño por subpresupuesto si aplica.
- **Línea** — descripción, variable, porcentaje, fórmula, importe, negrita, sangría, tipo (cálculo, desagregado o separador), marca de ignorar en polinómica.
- **Desagregado** — títulos e insumos de una línea; total alimenta esa línea.
- **Totales** — siguen exponiendo costo directo, gastos generales, utilidad, subtotal, impuesto y total, derivados de las líneas, para no romper consumidores.

**Flujo principal**

1. El usuario abre Pie de presupuesto.
2. Si el presupuesto es anterior, se arma el pie equivalente.
3. El motor calcula importes.
4. Guardar persiste líneas y alcance.
5. Excel, fórmula y calendario leen el total vigente.

- Consistencia: el pie se guarda con la revisión, en la misma operación.
- Migración: los presupuestos viejos no se reescriben al abrir. Al guardar un borrador, se persisten las líneas equivalentes.

## 5. Estrategia de pruebas

| Criterio | Nivel | Qué afirma | Qué no simula |
| --- | --- | --- | --- |
| AC1, AC9 | escritorio | controles visibles, reapertura, revisión cerrada | — |
| AC2, AC4 | unidad de dominio | importes del pie clásico y error de fórmula | interfaz |
| AC3 | escritorio | asistente de ambos estilos | — |
| AC5 | dominio + escritorio | total del desagregado y `???` | — |
| AC6 | escritorio | importar y cancelar | — |
| AC7 | unidad + escritorio | total en letras e ignorar en polinómica | — |
| AC8 | dominio + escritorio | alcances y copias | — |
| AC10 | reportes + reapertura | Excel, calendario y presupuesto anterior | — |

La prueba de escritorio usa Tauri y SQLite aislados. El motor y el almacén se prueban de verdad, sin simular el cálculo.

## 6. Secuencia

1. Modelo y lectura compatible del pie anterior — depende de: nada — serial
2. Motor de fórmulas, desagregado y totales — depende de: 1 — serial
3. Persistencia del pie nuevo — depende de: 1 — serial
4. Vista Pie, asistente y detalle — depende de: 2 y 3 — serial
5. Excel, fórmula y calendario — depende de: 2 — serial
6. Prueba de escritorio del recorrido completo — depende de: 4 y 5 — serial

No hay pasos paralelos: cada uno cambia el contrato del pie.

## 7. Riesgos y decisiones abiertas

| Riesgo | Disparo | Impacto | Mitigación |
| --- | --- | --- | --- |
| Presupuesto anterior cambia de total | lectura sin pie equivalente | rompe AC10 | sintetizar las seis líneas actuales |
| Fórmula con ciclo | líneas que se citan entre sí | total falso | error visible, sin total inventado |
| Consumidores leen solo tres porcentajes | Excel o fórmula ignoran líneas nuevas | total distinto | derivar los totales clásicos desde las líneas |
| Archivo de más de 250 líneas | vista o motor crecen | incumple constitución | partir por responsabilidad |

**Decisiones abiertas**

- Ninguna que bloquee el plan. El usuario pidió trabajar en `main` y no usar otra rama.
- El efecto fino de **Ignorar en Polinom.** con índice propio de fórmula queda para contrastar con PowerCost, como dice la spec.
