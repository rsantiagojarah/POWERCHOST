# Progreso: catálogo de títulos

Modo automático autorizado con «automatico». Especificación y clarificaciones aprobadas en este modo; plan y tareas preparados y análisis PASS.

- [x] T001 Dominio, almacén y comando.
- [x] T002 Servicio de interfaz e inserción.
- [x] T003 Buscador y flujos.
- [x] T004 Velocidad, regresiones y entrega local.

## Decision queue
Sin entradas bloqueantes. La autorización cubre la ejecución de esta función y no cambia la configuración interactiva general.

## Evidencia
Previsión de riesgo: tier 1 para las rutas previstas. Se conservarán aquí los resultados observados por tarea.

- T001: pruebas de dominio y almacén observadas en rojo y después en verde (4 y 4 casos). Bibliotecas y compilación nativa debug completadas; riesgo real tier 1; ronda 1 independiente PASS sin hallazgos. El revisor repitió los 8 casos con éxito. No se modifica la base real.
- T002: 4 pruebas nuevas observadas en rojo y verde; 11 casos de catálogos/numeración PASS, TypeScript y límite de líneas PASS. Riesgo real tier 1; revisión independiente ronda 1 PASS sin hallazgos, con repetición de los controles. Se conserva dirty y la identidad del borrador durante el guardado limitado.
- T003: prueba inicial de escritorio roja (faltaba el buscador), implementación y flujos en verde. Revisión ronda 1 encontró una entrada guardada fuera del área visible; hallazgo L9 confirmado por otro agente, corregido y regresión roja/verde. Ronda 2 PASS sin hallazgos; cinco controles y prueba adicional de 10.000 entradas a 960×620 por el revisor. Escape también corregido con comprobación. No se escriben bases reales durante pruebas.
- T004: dos brechas del medidor confirmadas y corregidas con pruebas rojas/verdes. Revisión independiente ronda 2 y cierre ronda 2 APPROVE sin hallazgos. p95 final: filtro 5,3 ms, selección catálogo 1,3 ms, presupuesto 22,0 ms, con 10.000 títulos/4.002 nodos y 24 muestras por operación; siguiente oportunidad de pintado registrada por separado. Negativa código1 a 105,1 ms; positiva código0. Rust 103 PASS/0 fallos/una prueba externa ya ignorada, seis unitarias catálogo/medidor PASS, TypeScript/build/líneas PASS, audit npm/Rust cero vulnerabilidades tras parche correctivo serde_json. Ejecutable final abierto, PID7784, título PowerChost y responde. [Comprobación](../verification/catalogo-titulos.md) y [revisión](../reviews/catalogo-titulos.md).
