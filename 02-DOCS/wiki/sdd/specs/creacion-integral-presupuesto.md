---
title: Creación integral de presupuestos
status: draft
date: 2026-12-05
branch: main
---

# Creación integral de presupuestos

## Problema y objetivo

Preparar un presupuesto requiere crear una obra y su estructura, insertar partidas y completar sus análisis con insumos, precios y metrados. El objetivo es completar ese recorrido en PowerChost de forma cómoda, sin perder información y con teclado y ratón.

## Usuarios y contexto

La persona que prepara un presupuesto de obra en Windows. PowerCost 4.00 es la referencia funcional acordada; PowerChost conserva su propia interfaz en español.

## Qué podrá hacer el usuario

1. Crear o editar una obra con sus datos, clientes, ubicación, moneda y valores de presupuesto existentes.
2. Crear y editar subpresupuestos y distinguirlos en la obra. La ficha debe contemplar código, descripción, estado y jornada particular observados en PowerCost, una vez comprobado el efecto de cada opción.
3. Crear títulos y subtítulos dentro de una jerarquía, editar sus datos y organizar las filas sin perder sus descendientes.
4. Crear partidas, ingresar unidad y metrado, y crear, seleccionar, vincular o duplicar un análisis de precios unitarios (APU).
5. Crear o seleccionar insumos, asignar sus precios por revisión, incorporarlos a un APU e ingresar sus cantidades o cuadrillas.
6. Guardar y reabrir una obra para continuar con los mismos datos. Cancelar un formulario conserva el estado anterior a ese formulario.
7. Trabajar con teclado en formularios, buscadores y grilla, con acciones y atajos visibles y coherentes.

## Resultado esperado

En una obra de prueba, crear dos subpresupuestos; en uno, crear título, subtítulo y partida; asociar un APU con un insumo y precio; ingresar metrado; guardar y reabrir. Deben conservarse la jerarquía, el vínculo, los valores y el importe calculado. La referencia para el comportamiento es la documentación existente de PowerCost y las reglas ya aprobadas para PowerChost.

## Qué debe respetar

- Conservar los proyectos existentes y las revisiones cerradas, sus importes y vínculos.
- Conservar las reglas aprobadas de ficha de obra, códigos, grupos de APU, precios por revisión y cálculos decimales.
- Mantener los datos incompletos identificados como pendientes, sin confundirlos con cero.
- Avisar antes de descartar cambios y explicar los errores de entrada.
- Mantener las opciones de accesibilidad existentes y permitir desplazamiento por teclado.
- No modificar los datos reales de PowerCost al observar la referencia; usar copias de prueba para operaciones de edición.

## Comportamiento y criterios de aceptación

| Área | Comprobación |
| --- | --- |
| Obra | Crear y editar los datos previstos en la ficha aprobada; guardar, reabrir y verificar valores y catálogos. Cancelar conserva los datos previos. |
| Subpresupuesto | Crear dos subpresupuestos, seleccionarlos, editar sus datos y reabrir; sus partidas y valores permanecen separados. Comprobar código, estado y jornada conforme a la referencia observada y las decisiones aclaradas. |
| Títulos | Crear título y subtítulo, insertar partidas debajo, editar y reorganizar; la jerarquía y los códigos resultantes se conservan al reabrir. |
| Partidas y APU | Crear una partida, registrar metrado y asociar un APU. Duplicar o compartir un APU muestra claramente el alcance y conserva la independencia cuando corresponda. |
| Insumos | Crear y reutilizar insumos, asignar precios en la revisión e incorporarlos al APU. El precio de otra revisión permanece sin cambios. |
| Cálculo | Con metrado 2, aporte fijo 3 y precio unitario del insumo S/ 10, el APU da S/ 30 y la partida S/ 60, sin otros aportes. Un dato ausente se señala como pendiente. |
| Teclado | Completar el recorrido principal con teclado: desplazarse entre controles, seleccionar, confirmar, cancelar y volver al control apropiado. Los atajos acordados se muestran y no interfieren con la edición de texto ni con formularios abiertos. |
| Protección | Cancelar y rechazar entradas inválidas no modifica datos previos; cerrar con cambios pendientes muestra aviso. Las revisiones cerradas no se alteran. |

## Cómo se demuestra

Registrar el recorrido completo en la aplicación de escritorio usando datos de prueba; comparar campos y acciones pertinentes con la referencia; guardar y reabrir; comprobar importes y datos pendientes. Repetir el recorrido con teclado y ejecutar las pruebas automáticas de cálculo, persistencia y regresión afectadas.

## Puntos por aclarar

- **Suposición tomada:** se conserva PowerCost 4.00 como referencia funcional y no se exige copiar sus colores o marca, según la especificación de paridad aprobada.
- **Área no formulable:** código, estado activo y jornada particular del subpresupuesto están documentados como controles visibles; sus reglas de cálculo, valores predeterminados y efectos aún requieren observación.
- **Suposición tomada:** crear un insumo y editar su precio siguen siendo operaciones distintas, porque el catálogo es compartido y el precio pertenece a una revisión.
- **Decisión diferida:** los atajos concretos que no estén documentados en PowerCost se definirán tras observar el flujo y evitar conflictos con atajos existentes.

## Fuera de alcance

Programación y calendario valorizado, cambios de fórmula polinómica, importación masiva y formatos propietarios; salvo las verificaciones necesarias para evitar regresiones. La eliminación definitiva de obras y el traslado o restauración de bases de datos requieren alcance separado.

## Alternativa más sencilla

Mantener los formularios actuales y completar manualmente los datos disponibles. Evita cambios, pero conserva las limitaciones detectadas en el recorrido y la ficha mínima de subpresupuesto.

## Aprobación

Pendiente de revisión por el usuario. No se da por verificado ningún comportamiento de PowerCost solo por ser visible en una captura.
