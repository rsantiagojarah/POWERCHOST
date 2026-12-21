---
author: Ronald Jara
branch: main
status: done
---
# Gastos generales en el pie de presupuesto

## Intent
Permitir desagregar los gastos generales y practicar dentro de POWERCHOST con una obra sintética.

## Scope
El acceso usa la partida GG del alcance elegido y el motor de cálculo existente. Los datos del ejemplo quedan separados de las obras del usuario.

## Checklist
- [x] Abrir GG y conservar el resto del pie.
- [x] Editar el ejemplo de fijos y variables y comprobar el presupuesto total.
- [x] Guardar y reabrir en una base de prueba.

## Evidence
El botón Gastos generales abre la fila GG. La conversión de fórmula a detalle exige confirmación y respeta el alcance del pie. Cada título muestra la suma de los parciales hasta el siguiente título. El porcentaje se calcula sobre el costo directo y se omite si falta el total o el divisor es cero.

Ejemplo de GG utiliza datos en memoria. La obra de pavimentación de prueba tiene S/ 100,000 de costo directo, S/ 2,000 fijos y S/ 8,000 variables. Al cambiar al residente del 50 al 100 % los GG pasan a S/ 15,000 y el presupuesto de S/ 138,060 a S/ 143,960. La clasificación y los precios son ilustrativos.

Compilación de interfaz y escritorio correcta. Pasaron las ocho pruebas del motor en footer_eval y footer_links y las tres pruebas de escritorio en overhead-smoke, footer-smoke y footer-assistant-smoke. La revisión independiente detectó el redondeo en puntos medios y el cierre con Escape dentro del selector. Ambos se corrigieron y se probaron, incluido el paso de 10.005 % a 10.01 %. Se verificaron la inserción en el grupo elegido, las filas pendientes, la cancelación, los vínculos y la reapertura de SQLite en una carpeta nueva. Revisión de diferencias y límite de líneas correctos.

## Next
La [integración con los catálogos principales](catalogos-desagregado.md) retiró el ejemplo de la interfaz. Entrar a Subpresupuesto → Pie de presupuesto → Gastos generales y usar Guardar.
