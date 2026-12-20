# Fórmula polinómica · entrega local

## Implementación

- Motor y casos reproducibles en `crates/formula`. Los resultados se derivan del presupuesto guardado y de los análisis de precios unitarios. El importe directo del presupuesto puede diferir del total usado como base si cambian las opciones de inclusión de gastos generales y utilidad. Se mantiene el origen de importes de la rama base.
- Comandos en `src-tauri/src/advanced/formulas.rs` y registro en `src-tauri/src/main.rs`. Las fórmulas se guardan en la extensión versionada `formulas` de SQLite. Un registro antiguo sin código recibe un correlativo disponible en la interfaz. Una lista vacía histórica incluye todos los subpresupuestos. El nuevo indicador de alcance explícito permite conservar una selección vacía.
- Vista, selector, edición, estructura e impresión en `ui/src/formula-*`, estilos en `ui/src/styles/formula*.css` y enlace a Tauri en `ui/src/planning-api.ts`. La única línea de integración en `ui/src/app.tsx` pasa proyecto y datos del espacio de trabajo. Al integrar con el pie hay que mantener esa línea y los cambios independientes de Cursor.
- Excel en `crates/reports/src/formula.rs`, con sus pruebas de relectura y dependencia del motor. No se guardan importes duplicados en SQLite.

## Decisiones de cálculo

El agrupamiento preliminar suma importes originales y conserva los hijos. Se redondea una vez para mostrar incidencias con tres decimales. Para la vista interactiva se reparten mil milésimas entre los representantes según los restos mayores. Los empates se resuelven por orden de IU, estable al mover filas. El cálculo clásico mantiene su reparto por monomio y las incidencias de cuatro decimales.

Los monomios combinan los factores ya asignados a sus IU. La incidencia se sigue calculando a partir del importe total del monomio. En el ejemplo parcial, 0.010 / 0.180 da 5.56% y 0.170 / 0.180 da 94.44%. Si todas las milésimas de un monomio son cero, se muestra la composición relativa de sus importes. Los porcentajes de detalle se redondean por fila.

El signo `???` solo marca la celda pendiente de edición. Las vistas previas y Excel conservan su fila en blanco y omiten el término de K. No se renormaliza el resto ni se calcula un valor numérico de K. Al separar un monomio, el primer IU conserva su símbolo. Cambiar el alcance conserva la estructura compatible y pide confirmación antes de retirar índices sin incidencia.

## Prueba manual

1. Usar la obra sintética **DEMO AISLADA · FÓRMULA 0522**. Abrir **Fórmula polinómica** y elegir **0522**.
2. Pulsar IU 29 y Ctrl+clic en 34. Agrupar en el bloque 2. Verificar el 0.984% de 29 y el factor 0.010. Elegir el hijo y desagrupar.
3. Tomar valor de 29 y sumar valor a 34. Editar con doble clic los símbolos de 34 y 39. Probar Bajar y Subir. Agrupar los monomios G e IG en el bloque 3.
4. Comparar con **G · Ejemplo agrupado**. Inspeccionar ambos informes, exportar a una ruta nueva, guardar y reabrir.
5. La prueba `scripts/formula-smoke.cjs` requiere el ejecutable de depuración con recursos integrados y Playwright local. Con `--demo` crea otra base sintética en un directorio nuevo. El lanzador `scripts/abrir-demo-formula.ps1` recibe el nombre de esa carpeta y verifica el recibo de la aplicación. Abrir el ejecutable directamente no selecciona la base de demostración.

## Comprobaciones del 20 de diciembre de 2026

| Prueba | Evidencia de la ejecución local |
| --- | --- |
| Rust completo en modo release con dependencias bloqueadas | 149 pasaron, cero fallos y una omitida por el proyecto porque abre Microsoft Project. Registro en `target/final-rust.log`. |
| Alcance | Tres pruebas Node pasaron al retirar un hijo, retirar un representante y añadir IU manteniendo símbolos. |
| Compilación | TypeScript, Vite y Tauri de depuración con interfaz integrada pasaron. El paquete principal pesa 514.34 kB antes de gzip y activa el aviso de Vite. |
| Formato | Rustfmt, comprobación de diferencias de Git y 281 archivos dentro del límite de 250 líneas. |
| Interfaz | El recorrido de `scripts/formula-smoke.cjs` pasó con directorio propio, incluidos Ctrl+clic, agrupaciones en ambos sentidos, alcance con distintos IU, edición, vistas previas, XLSX, conflictos y reapertura. La carpeta `target/qa-formula-Vp0tnK` guarda capturas y libro locales. |
| Disposición | `scripts/layout-smoke.cjs` pasó en modo completo con su propia base y ambas resoluciones. |

La revisión independiente identificó cambios de factores por empates y referencias obsoletas al cambiar alcance. Se fijó el desempate por IU, se adaptó la estructura al cambiar la selección y se evitó que una definición antigua intacta bloquee la edición de otra. Los controles no requieren los hooks. No se envió ningún documento a una impresora.

En esta copia, el comando de PowerShell `./scripts/abrir-demo-formula.ps1 -Carpeta demo-0522-fekTnJ` reabre la demo tras cerrarla. Su base sintética local es `target/demo-0522-fekTnJ/powerchost.sqlite3`. Las comprobaciones automatizadas usaron loopback para WebView2 y el paquete de esta copia, sin Vite.

## Pendientes de contrastar

No se aplicaron umbrales de color ni restricciones normativas. Falta contrastar empates, factores de cero milésimas y casos de más de un nivel de anidación con la referencia. La descripción de un IU ausente del catálogo se muestra sin completar. El IU 29 proviene de la observación y carece de etiqueta en el catálogo de prueba. No hay datos históricos para valorizar K.

El pie y la fórmula se probaron juntos en la tercera copia. La [matriz de integración](../verifications/integracion-formula-pie.md) documenta el alcance, la base sintética, los resultados y las comprobaciones de cierre sin guardar.

Las carpetas y las bases de los ensayos son temporales. Los scripts permiten repetir las pruebas con datos sintéticos.
