---
author: Ronald Jara
branch: main
status: done
---
# Campo numérico compacto al editar

## Intención
Evitar que la entrada de cantidad o cuadrilla se estire por toda una celda amplia del APU, como muestra la captura del usuario.

## Alcance
Mantener la entrada numérica compacta y evitar que las columnas del APU cambien de posición al editar cuadrilla, cantidad o precio. Conservar alineación a la derecha, validación, Enter, Escape y valores existentes. No cambiar los cálculos.

## Comprobación
- [x] Reproducir y medir el ancho en una tabla real con SQLite aislado.
- [x] Limitar el campo, comprobar ventanas anchas y pequeñas y verificar edición/cancelación.
- [x] Compilar, revisar y abrir el ejecutable actualizado conservando la base local.
- [x] Reproducir y eliminar el desplazamiento de columnas durante la edición del APU, tanto en tablas amplias como estrechas.
- [x] Compilar y abrir la actualización que mantiene las columnas estables.

## Evidencia
Causa confirmada: la regla `.inline-decimal-editor input { width: 100%; }` extendía la entrada al ancho completo de las celdas numéricas flexibles. La reproducción real falló con una entrada de 376,125 píxeles en una celda de 390,125 píxeles.

Al cambiar únicamente a `width: min(100%, 12ch)`, la misma reproducción pasó: cuadrilla y precio ocupan 85,76 píxeles; metrado queda dentro de su celda más estrecha. Se verificaron ventanas de 1920 y 960 píxeles, alineación derecha, Escape y confirmación con Enter usando coma decimal. El cambio de cuadrilla a 2,5 produjo el parcial esperado de 50,00. Evidencia: `.rsc/qa/inline-width-XsxDRl/` y reproducción local `.rsc/qa/inline-width-smoke.cjs`.

La captura del usuario mostraba cambios sin guardar. Se esperó su aviso «LISTO ACTUALIZA» y se comprobó que PowerChost estaba cerrado antes de reemplazar el ejecutable.

Tipos TypeScript, límite de 250 líneas, compilación de interfaz y regresión completa `scripts/apu-smoke.cjs`: PASS. La revisión independiente concluyó con 0 hallazgos, APPROVE. La corrección modifica una sola regla de ancho. `npm run build:app` finalizó con código 0 y se abrió el ejecutable actualizado con la base local habitual.

## Continuación: columnas que cambian al editar
La siguiente captura del usuario mostró un segundo defecto: la tabla automática redistribuía sus columnas al sustituir el botón por una entrada, aunque la entrada ya fuera compacta. La prueba ampliada observó RED: Cuadrilla pasó de 185,81 a 381,13 píxeles y desplazó las demás columnas.

Se fijó la distribución del APU mediante columnas explícitas; el nombre del insumo aprovecha el espacio restante. La variante de ventana pequeña mantiene accesibles las acciones y la vista sin edición conserva siete columnas. Los textos truncados permiten consultar el valor completo.

La prueba ampliada pasó en `.rsc/qa/inline-width-Zsq6XK/`: compara todas las columnas antes, durante, al escribir y al cancelar en cuadrilla, cantidad de material, precio de mano de obra, precio de material y metrado, a 1920 y 960 píxeles. Mantiene la alineación, confirma con Enter y conserva el cálculo esperado. También comprueba que Editar y Quitar caben con sus márgenes. `scripts/apu-smoke.cjs` pasó nuevamente; tipos y límite de 250 líneas pasaron.

La revisión independiente detectó que las cantidades calculadas y los parciales largos necesitaban mostrar su valor completo al pasar el puntero. Se añadió esa consulta sin alterar los anchos. La reproducción sintética con cifras de un millón a 960 píxeles pasó y la revisión final concluyó APPROVE con cero hallazgos pendientes. La última reproducción real de posiciones y edición también pasó en `.rsc/qa/inline-width-o8wfqr/`.

La compilación final de producción terminó con código 0. Se comprobó que la aplicación del usuario estaba cerrada antes de compilar y se abrió el ejecutable actualizado con la base local habitual.

## Siguiente
Usar la aplicación actualizada: al editar cuadrilla, cantidad o precio, la tabla mantiene las mismas posiciones y anchos de columna.
