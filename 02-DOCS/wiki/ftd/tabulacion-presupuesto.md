---
author: Ronald Jara
branch: main
status: in-progress
---
# Tabulación del presupuesto

## Intención
El usuario solicita tabulación izquierda/derecha en el presupuesto, usando Metrados_rj como referencia.

## Alcance
Una fila seleccionada, título/subtítulo o partida, puede aumentar o reducir un nivel. La referencia es app/metrado/hierarchy.py: change_level/change_levels y app/metrado/window.py: indent_row del proyecto Metrados_rj. Aumentar exige un título hermano inmediatamente anterior. Reducir coloca el bloque después de su superior y de sus demás hijos, dentro del abuelo o en raíz. Los descendientes acompañan al seleccionado y las demás filas conservan su padre. Se renumera el subpresupuesto según el orden jerárquico, con códigos únicos; cuando hay numeración correlativa entre subpresupuestos, se reservan los códigos raíz de los demás. No cambian identificadores, metrados, APU, insumos, importes ni otras revisiones/subpresupuestos.

Botones → Tabular y ← Tabular inv. en la barra izquierda (nombres accesibles Aumentar nivel y Reducir nivel), habilitados solo para movimientos válidos y presupuestos borrador. Las etiquetas visibles son breves para conservar el ancho de la barra. Atajos Alt+Derecha/Izquierda; Tab/Mayús+Tab desde el fondo de la tabla cuando el movimiento sea válido. Los editores numéricos mantienen su navegación habitual y Tab no se intercepta si no hay movimiento. Se conserva selección y se revela el bloque, incluso bajo un superior contraído. No se añaden selección múltiple ni cambios a Subir/Bajar.

## Comprobación
- [x] Pruebas rojas/verdes de bloques, padre válido, orden de salida, numeración y presupuesto cerrado.
- [x] Botones y teclado, ancestros contraídos, edición numérica, totales y persistencia en escritorio aislado.
- [x] TypeScript, compilación, límite de líneas y selección rápida sin regresión.
- [x] Riesgo real y revisión independiente.
- [ ] Actualizar la aplicación después del cierre seguro de los cambios pendientes.

## Evidencia
Referencia leída: aumentar requiere título hermano previo; reducir no adopta los hermanos restantes; ambas operaciones conservan bloque y renumeran. PowerChost ya guarda parent_id y una selección única, pero carece de las acciones. La captura del usuario contiene cambios sin guardar; no se cierra ni reemplaza su aplicación mientras estén pendientes.

Se observaron cinco pruebas rojas de la nueva operación y después seis verdes; junto con las siete de numeración existente, 13 PASS. El smoke inicial fue rojo por ausencia de Tabulación derecha. Después pasó con botones, Tab/Mayús+Tab y Alt+flechas, bloques completos, salida tras hermanos retenidos, revelado repetido bajo superior contraído, edición numérica conservada, numeración, guardado/reapertura y revisión cerrada intacta. APU/metrados/datos de cada partida y el otro subpresupuesto permanecen iguales; costo directo anterior y posterior 230.00. Evidencia final en .rsc/qa/tabulacion-y940x2/, captura a 960×620 inspeccionada.

TypeScript y build de producción PASS. Los 198 archivos cumplen 250 líneas. npm audit --omit=dev --audit-level=high: cero vulnerabilidades; no cambian dependencias. Rust no se modifica; no se repite su suite para este cambio de interfaz. Selección con frontend de producción: 24 muestras tras calentamiento, p95 de 2,6 ms en caso pequeño y 13 ms con 4.002 nodos/1.001 insumos/120 componentes por APU; cero invocaciones por selección. Evidencia .rsc/qa/selection-large-fagTvb/latency.json. Riesgo real tier1, ronda1 de revisión independiente en curso.

La aplicación real sigue abierta con cambios pendientes según la captura del usuario. La solicitud de guardar/cerrar ya fue presentada; no se mata el proceso ni se sustituye su ejecutable abierto.

Revisión independiente tabulacion_review: PASS sin hallazgos sobre el candidato r1-b y la referencia Metrados_rj. Contrastó reinserción tras superior, hermanos retenidos, datos, numeración, teclado, protección de revisiones cerradas y revelado repetido. La implementación está lista para compilación nativa y reapertura cuando el usuario guarde y cierre la aplicación real; no se afirma que el ejecutable abierto ya esté actualizado.

## Siguiente
Esperar la confirmación de guardado/cierre, compilar con npm run build:app y reabrir el ejecutable actualizado. Verificar proceso y ventana y completar este registro.
