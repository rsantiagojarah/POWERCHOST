---
type: verification
title: Verificación de índices unificados INEI 2026
timestamp: 2026-12-15T00:00:00Z
topic: sdd
slug: indices-unificados-inei-2026
status: passed
---

# Verificación de índices unificados INEI 2026

| Criterio | Resultado observado |
| --- | --- |
| AC1 | Buscador con código, nombre, filtros, origen INEI y 78 filas oficiales; [captura](../indices-unificados-implementado.png). |
| AC2 | Selección de 47-1 y cancelación comprobadas en escritorio. |
| AC3 | Código `47-1-00001` guardado y leído tras reabrir SQLite; 47 permanece distinto. |
| AC4 | Prueba de conjunto de 78 códigos, incluidos 81–95 y excluidos los reagrupados. |
| AC5 | Alta, edición, borrado propio y bloqueo de oficial o usado comprobados; también recurso cuyo IU se infiere del código compuesto. |
| AC6 | Insumo 22 antiguo editado y reabierto sin cambio de código; aviso distinto para índice no vigente nuevo. |
| AC7 | Código 22 manual en una ficha nueva genera error de catálogo. |
| AC8 | Excel acepta 47-1; archivo de obra conserva índice propio usado y rechaza conflicto sin cambios. Casos negativos de código heredado y normalización de IU 0 comprobados. |

La prueba de escritorio pasó con el ejecutable `target/debug/powerchost.exe` generado por `npx tauri build --debug --no-bundle` y con Vite cerrado. Se copió a `target/standalone/PowerChost.exe` para uso local. Se comprobó el proceso con título PowerChost y respuesta de ventana. La compilación de interfaz, tipos, formato Rust, límite de 250 líneas y batería Rust completa pasaron.
