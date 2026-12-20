---
author: Ronald Jara
branch: main
status: done
---
# Participación predeterminada del pie en la fórmula polinómica

## Intent
Aplicar en contrata el costo directo por insumos y sumar gastos generales y utilidad una sola vez, sin agregar subtotal, IGV ni total.

## Scope
Los presupuestos nuevos por contrata parten de 10 % de GG, 7 % de utilidad y 18 % de IGV editables. Las fórmulas nuevas de contrata parten del IU 39 para GG y utilidad. Se conservan los valores guardados y el comportamiento de administración directa.

## Checklist
- [x] Verificar las seis filas del pie y la configuración inicial de la fórmula.
- [x] Probar las incidencias, exclusiones y persistencia.
- [x] Compilar la aplicación.

## Evidence
Pasaron 88 pruebas de los módulos de dominio y fórmula. Con S/ 100,000 de costo directo, el cálculo produjo S/ 17,000 de gastos generales y utilidad. Los factores fueron 0.855 y 0.145. Cambiar el IGV a cero mantuvo la misma fórmula.

Las pruebas de escritorio cubrieron el alta sin asignaciones, los importes de las seis filas, el selector IU 39, la exclusión manual guardada y el alcance de hoja resumen. Pasaron también el asistente, las operaciones de fórmula y el desagregado de gastos generales. La revisión independiente detectó un aviso ambiguo sobre el alcance y una diferencia al leer variables con espacios. Se corrigieron ambos. Pasaron el límite de líneas y la revisión de diferencias.

La interfaz y el ejecutable optimizado compilaron. Se comprobó la coincidencia del ejecutable final con el generado por Cargo y se abrió la ventana habitual de POWERCHOST.

## Next
En una obra nueva por contrata, consultar la columna Polinómica en el pie. Crear una fórmula, comprobar el IU 39 y asignar los subpresupuestos deseados.
