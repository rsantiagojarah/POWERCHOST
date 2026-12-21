---
author: Ronald Jara
branch: feat/formula-polinomica
status: in-progress
---
# Alta de fórmula polinómica

## Intent
Crear una fórmula mediante código automático y descripción, sin asignar subpresupuestos por defecto.

## Scope
Alta, cancelación, selección explícita y reutilización independiente. Conservar la lectura histórica de alcances y las fórmulas existentes. Integración con el pie pendiente del aviso del usuario.

## Checklist
- [x] Probar cancelación y validación de descripción.
- [x] Guardar y reabrir el alcance vacío.
- [x] Compartir un subpresupuesto en dos fórmulas y verificar incidencias de sus insumos.

## Evidence
La prueba inicial reprodujo el alta automática con dos asignaciones. El recorrido corregido de Tauri y SQLite en `target/alta-0522/target/qa-formula-Q7uX9G` confirmó código de solo lectura, descripción obligatoria y cancelación sin cambios. Después de reiniciar el ejecutable, la nueva fórmula mantuvo cero asignaciones y las casillas vacías. Dos fórmulas compartieron Arquitectura, con IU 47 al 100%, factor 1.000 y símbolos independientes J y ???. La prueba de disposición completa pasó. El resultado final de la prueba adicional de aviso al cerrar no se recuperó tras la interrupción.

Pasaron la compilación de interfaz y de Tauri, las 15 pruebas Rust de fórmula, las tres pruebas de adaptación del alcance y el control de 282 archivos. Se abrió la demo corregida con base sintética `target/alta-0522/target/demo-0522-HzwXGt/powerchost.sqlite3`.

## Next
La [matriz de integración](../sdd/verifications/integracion-formula-pie.md) recoge la prueba posterior en la tercera copia, con cierre sin guardar y reapertura verificados.
