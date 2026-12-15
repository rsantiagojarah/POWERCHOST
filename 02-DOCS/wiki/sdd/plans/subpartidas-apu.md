---
type: plan
title: Plan de subpartidas dentro del APU
description: Vínculos entre análisis, cálculo, persistencia e interfaz.
tags: [sdd, plan, apu]
timestamp: 2026-12-15T00:00:00Z
topic: sdd
slug: subpartidas-apu
status: approved-in-autopilot
---

# Plan de subpartidas dentro del APU

Especificación aprobada: [subpartidas](../specs/subpartidas-apu.md). El usuario indicó «implementalo» después de revisar el alcance.

## Restricciones

Proteger las revisiones cerradas, conservar obras anteriores y cálculos existentes, usar el motor decimal común y comprobar los flujos en escritorio con datos aislados.

## Arquitectura y contratos

Un aporte identifica exclusivamente un insumo o un análisis de la misma revisión. Los aportes antiguos se leen como insumos. El motor valida referencias y ciclos, calcula los hijos antes que sus padres, propaga pendientes y consolida solamente recursos reales. El vínculo SP se expresa como cantidad por unidad del APU padre y no tiene precio editable.

La persistencia conserva el vínculo en SQLite con migración transaccional. La copia y el intercambio remapean todo el grafo. El editor permite seleccionar un análisis asociado a una partida existente, insertar el vínculo y abrir su análisis con doble clic. Toda edición pasa por el historial actual.

## Pruebas

Pruebas de dominio con costes, anidamiento, ciclos, pendientes, cero y consolidación. Pruebas de base anterior, migración, guardado, reapertura, revisiones cerradas, copia e intercambio. Pruebas de interfaz con selección de partida existente, navegación, cambio de recurso, actualización de importes y Ctrl+Z. Verificar informes, fórmulas y compatibilidad con casos previos.

## Tareas

- [ ] T1 Definir el contrato de componentes y validar vínculos y ciclos.
- [ ] T2 Calcular el grafo y consolidar los insumos reales con pendientes y redondeo.
- [ ] T3 Migrar y conservar SQLite, copias, registros e intercambio.
- [ ] T4 Ofrecer selección y edición navegable de subpartidas en el APU.
- [ ] T5 Adaptar reportes, fórmulas y usos de recursos; verificar recorrido completo y datos previos.
- [ ] T6 Revisión independiente, pruebas configuradas y compilación de escritorio.

## Riesgos

Migración de la tabla de componentes, referencias cruzadas, cálculo de porcentajes y redondeo entre niveles. La migración es de riesgo 2 y requiere revisión de corrección, seguridad y pruebas antes de integrar.
