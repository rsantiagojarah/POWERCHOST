---
author: rj
branch: main
status: done
---
# Aviso al cerrar con cambios pendientes

## Intent
Evitar perder cambios pendientes al cerrar PowerChost.

## Scope
Proteger los cambios del presupuesto y de las fórmulas; conservar el cierre normal sin cambios.

## Checklist
- [x] Reproducir el cierre con cambios pendientes.
- [x] Avisar y permitir cancelar o confirmar el cierre.
- [x] Comprobar el cierre y las pruebas relevantes.

## Evidence
La prueba de escritorio cerró la aplicación sin aviso antes del cambio. Después comprobó que cancelar conserva el borrador, guardar permite cerrar y confirmar descarta una fórmula pendiente. La compilación de interfaz, la comprobación de formato y las pruebas de Rust pasaron; una prueba de Microsoft Project está marcada como ignorada. La evaluación de riesgo de rsc no respondió y se interrumpió.

## Next
Continuar con otras mejoras solicitadas.
