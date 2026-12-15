---
type: analysis
title: Consistencia del catálogo de índices unificados
timestamp: 2026-12-15T00:00:00Z
topic: sdd
slug: indices-unificados-inei-2026
status: passed
---

# Consistencia del catálogo de índices unificados

La [especificación aprobada](../specs/indices-unificados-inei-2026.md) cubre búsqueda, mantenimiento propio, persistencia y compatibilidad heredada. El [plan](../plans/indices-unificados-inei-2026.md) asigna los ocho criterios a las cuatro tareas. El uso del JSON de catálogos ya guardado en SQLite evita una migración destructiva. La principal excepción, 47-1, exige prueba de lectura, generación de códigos y entrada Excel. El intercambio conserva las entradas propias usadas, como exige el contrato anterior de obras. No hay contradicciones con la constitución ni con la especificación anterior de Insertar insumo.
