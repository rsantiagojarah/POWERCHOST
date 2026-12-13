# Revisión del catálogo de títulos

Fecha: 12–13 de diciembre de 2026. Base de la función: 5c1857c. Candidato de código aprobado: árbol b2cd46d4892fe2ad3e95618affa0635bab138314. Riesgo real tier 1; revisores independientes con contexto fresco.

| Alcance | Rondas | Resultado |
| --- | --- | --- |
| T001 Dominio/almacén/comando | 1 | PASS, sin hallazgos; ocho pruebas repetidas por el revisor. |
| T002 Recibo e inserción | 1 | PASS, sin hallazgos; once pruebas y TypeScript repetidos. |
| T003 Buscador | 2 | Hallazgo L9 de entrada nueva fuera de vista, confirmado por verificador y corregido; regresión roja/verde. Segunda ronda PASS, con 10.000 entradas a 960×620, teclado y cinco controles. |
| T004 Medición y cierre técnico | 2 | L10 terminación prematura del medidor y L11 falta de siguiente oportunidad de pintado, ambos confirmados por verificadores y corregidos. Segunda ronda APPROVE. |
| Cierre del conjunto | 2 | Primera ronda repitió L11; se consolidó sin contarlo como defecto nuevo. Segunda ronda APPROVE para AC1–AC10. |

Tres defectos únicos reportados y confirmados; tres corregidos. Ningún hallazgo refutado, pendiente o descartado. Los duplicados L12/L13 del cierre remiten a L11/L10 y están registrados como corregidos.

El revisor final comprobó los flujos de dominio a interfaz, errores, concurrencia, compatibilidad, copias independientes, borrador pendiente, jerarquía, cancelación, teclado y virtualización. Ejecutó seis pruebas unitarias del catálogo/medidor; recalculó percentiles y verificó en lectura las bases aisladas y sus recibos.

Evidencia final: 24 muestras por operación con estado y siguiente oportunidad de pintado; p95 de 5,3 ms al filtrar, 1,3 ms al seleccionar catálogo y 22,0 ms en presupuesto. Cero comandos por búsqueda/selección. La negativa falló con 105,1 ms. Las advertencias informativas del escáner, una prueba externa ignorada y un intento de arranque durante escritura de dist se identifican expresamente en la [comprobación](../verification/catalogo-titulos.md).

**Veredicto final: APPROVE.** Entrega local compilada y abierta; no se realiza push.
