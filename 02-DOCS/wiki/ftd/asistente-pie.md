---
author: Ronald Jara
branch: main
status: done
---
# Asistente visual del pie de presupuesto

## Intent
Comparar los dos diseños del pie en un diálogo con las casillas de las capturas y el aspecto de POWERCHOST.

## Scope
Mostrar los importes del alcance elegido. Desagregar gastos generales y una línea adicional independiente de utilidad. Conservar el modo de precios de la revisión. No cambiar el motor polinómico ni el esquema SQLite.

## Checklist
- [x] Verificar la distribución, las casillas independientes y la vista previa con datos sintéticos.
- [x] Comprobar cancelar, aceptar y conservar las casillas al reabrir el asistente.
- [x] Compilar la aplicación y verificar la integración del pie.

## Evidence
Las capturas de referencia del asistente muestran dos diseños simultáneos. Utilidad mantiene su porcentaje con ambas casillas activas.

En `scripts/footer-assistant-smoke.cjs`, para un costo directo de 100 000, la vista previa de contratación pasó de 138 060 a 126 260 al marcar ambos desagregados vacíos. Utilidad conservó el 7 %. El ejemplo de administración directa pasó de 110 000 a 100 000. Pasaron las comprobaciones de cancelación, confirmación, reapertura, diseño independiente del modo de precios y porcentaje vacío. Las capturas están en `target/pie-verificado`.

Compilaron TypeScript, Vite y Tauri. Pasaron los recorridos de escritorio del asistente, del pie y de integración con fórmula, además del control de 308 archivos. Vite avisó del tamaño del paquete principal de 539,46 kB.

## Next
Repetir la prueba del asistente si se modifican las plantillas o el cálculo del pie.
