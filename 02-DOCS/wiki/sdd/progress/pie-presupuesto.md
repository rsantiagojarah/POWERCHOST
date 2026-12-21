---
type: progress
title: Avance del pie de presupuesto
description: Registro de implementación del pie de presupuesto.
tags: [sdd, progress, pie]
timestamp: 2026-12-20T19:50:00Z
topic: sdd
slug: pie-presupuesto
status: implementation-complete
---

# Avance del pie de presupuesto

## Inicio — 2026-12-20
- status: in-progress
- spec: approved
- plan: approved by implement request
- analyze: GATE PASS
- branch: main
- note: el usuario pidió no crear commits salvo petición expresa

## Cierre — 2026-12-20
- status: implementation-complete
- T001–T010: hechos en `main`, sin commit
- verify: [pie-presupuesto-2026-12-20](../verifications/pie-presupuesto-2026-12-20.md)
- desktop: reapertura y revisión cerrada comprobadas
- note: el usuario pidió aviso al terminar el pie

## Revisión de los vínculos y de la disposición del pie

Se distribuyeron los botones a ambos lados del pie y a la izquierda del detalle. Los selectores de títulos, insumos, precios y análisis identifican la revisión. Los títulos del catálogo común se distinguen de los utilizados en el presupuesto. Al duplicar un presupuesto también se trasladan las referencias a los análisis copiados.

El motor resuelve precios por identificador, calcula cantidad, parcial y total, y propaga el estado pendiente a las fórmulas que usan un desagregado incompleto. Se conservaron los precios manuales históricos. La importación permite revisar las líneas y avisa de las referencias que faltan en el destino.

La prueba de escritorio de `scripts/footer-smoke.cjs` comprobó con datos sintéticos que una fila nueva conserva GG al 10 %, que el detalle pasa de 82 838 a 80 900 al actualizar los precios y reabrir, y que cancelar la importación conserva la edición. Al confirmar una importación con vínculos ausentes, el total dependiente muestra `???`. Las imágenes se conservaron localmente en `target/pie-verificado` y las bases temporales se retiraron.

Compilaron TypeScript, Vite y Tauri. La suite Rust optimizada pasó 170 pruebas, con una omitida de Microsoft Project. Pasaron los recorridos de escritorio del pie, de integración con fórmula y de disposición, el formato Rust y el límite de 250 líneas en 305 archivos.
