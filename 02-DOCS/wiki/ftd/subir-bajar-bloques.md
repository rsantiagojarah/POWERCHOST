---
author: Ronald Jara
branch: main
status: done
---
# Subir y bajar bloques del presupuesto

## Intención
El usuario aprueba la tabulación horizontal y pide el mismo comportamiento al mover hacia arriba o abajo.

## Alcance
Subir/Bajar cambia el orden de la fila seleccionada entre sus hermanos, con todos sus descendientes. No cambia padres ni niveles. Como move_sibling de Metrados_rj, intercambia bloques completos y renumera el subpresupuesto; usa las mismas reglas de numeración de la tabulación horizontal, incluidos códigos raíz reservados en otros subpresupuestos cuando corresponde. Conserva IDs, metrados, APU, insumos, costos y las demás revisiones/subpresupuestos. Mantiene selección y revela el bloque después de cada movimiento. Botones existentes en su lugar, deshabilitados en extremos o revisiones cerradas. Alt+Arriba/Abajo sobre la tabla; flechas sin Alt siguen seleccionando y los editores mantienen sus teclas.

## Comprobación
- [x] Pruebas rojas/verdes de bloques, límites, datos, numeración y códigos externos.
- [x] Escritorio aislado: botones, teclado, selección, totales y reapertura.
- [x] Tipos/build/líneas, selección rápida y revisión independiente según riesgo.
- [x] Actualizar y abrir el ejecutable después del cierre seguro de la aplicación real.

## Evidencia
Al inicio moveNode intercambiaba solo dos posiciones del almacenamiento y no renumeraba; Subir/Bajar no reutilizaba la operación de tabulación ni su revelado. Referencia move_sibling de Metrados_rj leída. Se trabaja sobre main conservando los cambios preexistentes de AGENTS.md y .rsc.json.

Pruebas nuevas observadas en rojo (tres casos de movimiento fallaban) y después cuatro verdes; junto con niveles/numeración, 17 PASS. El escritorio inicial fue rojo porque Bajar conservaba 01 en lugar de renumerar a 02. Después pasó: bloques completos, límites deshabilitados, códigos de hijos, selección persistente, Alt+flechas, flechas simples, partida entre hermanos, datos/otros subpresupuestos/revisión cerrada íntegros y reapertura idéntica. Metrados, IDs, padres, APU y precios conservados; costo directo anterior/posterior igual. Evidencia .rsc/qa/orden-bloques-mzFZvc/. Regresión horizontal PASS en .rsc/qa/tabulacion-mX9ZKW/.

Tipos/build de producción PASS; 200 archivos cumplen 250 líneas. npm audit --omit=dev --audit-level=high: cero vulnerabilidades; ninguna dependencia cambia. Rust no se modifica y no se repite su suite para este cambio de interfaz. Selección de producción, 24 muestras tras calentamiento: p95 de 2 ms en caso pequeño y 13,9 ms en 4.002 nodos/1.001 recursos/120 componentes por APU; cero comandos. Evidencia .rsc/qa/selection-large-76ISK4/latency.json.

Riesgo real tier1. Revisión fresca subir_bajar_review, ronda1 PASS sin hallazgos; ejecutó independientemente 10 pruebas de orden y niveles, comprobó archivo completo, guardas de datos y referencia.

Entrega final: el usuario confirmó que guardó y cerró PowerChost y se comprobó su salida antes de compilar. Respaldo del ejecutable anterior y SQLite en .rsc/qa/orden-bloques-entrega-20261212-232617/. npm run build:app con CARGO_NET_OFFLINE=true terminó con código0; bundle de interfaz index-Bl0KvjqE.js coincide con la versión verificada. Se abrió target/release/powerchost.exe y se observó proceso19808 con título PowerChost, ventana principal disponible y Responding=True. La actualización no modifica datos del presupuesto.

## Siguiente
Entrega completa. Usar ↑ Subir / ↓ Bajar o Alt+Arriba / Alt+Abajo desde la tabla; el bloque conserva sus padres y sus descendientes reciben los códigos de su nueva posición.
