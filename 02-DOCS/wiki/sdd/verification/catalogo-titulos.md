# Comprobación del catálogo de títulos

Fecha de ejecución: 12–13 de diciembre de 2026. Base de la función: 5c1857c. Entorno: Windows, Tauri debug con recibo de sesión, SQLite aislado y frontend de producción servido en localhost:1420.

## Resultados observados

| Control | Evidencia |
| --- | --- |
| Dominio y almacenamiento | 4 + 4 pruebas nuevas: rojo y verde. CRUD, códigos estables, concurrencia y reversión. Revisiones cerradas idénticas. |
| Recibos e inserción | 4 pruebas nuevas rojas/verdes; 11 casos de numeración y catálogos PASS. Conserva referencias del borrador y otros catálogos. |
| Escritorio funcional | Catálogo vacío, cancelación, alta, duplicado, edición, eliminación, copias en dos obras, escritura manual y metrado pendiente PASS. |
| Fallo de revisión | Error visible; ficha no confirmada y metrado pendiente conservado; base sin cambios de la operación fallida. |
| Subtítulos | Jerarquía, numeración, ancestros contraídos, metrado, totales, revisión cerrada y reapertura PASS. |
| Lista virtualizada | Regresión de alta fuera de vista: roja con 100 entradas, corregida y verde. Alta/edición visibles; Home/End/Enter PASS. Escape desde filtro fue rojo y se corrigió. |
| Regresión de presupuesto | Escritorio completo: partida, APU, precio, exportación XLSX, fórmula polinómica y reapertura PASS. Ficha de proyectos, moneda y numeración correlativa PASS. |
| Rust completo | cargo fmt --all --check y cargo test --release --workspace --locked: código 0, 103 pruebas aprobadas y ninguna fallida; una prueba externa ya ignorada, indicada abajo. |
| Interfaz | TypeScript, build de producción y límite de 250 líneas PASS. |

## Rendimiento

Con 10.000 títulos, 4.002 nodos y 24 muestras tras calentamiento, mismo equipo y frontend de producción:

| Operación | p95 de actualización | Siguiente oportunidad de pintado, p95 | Límite de actualización |
| --- | --- | --- | --- |
| Seleccionar en presupuesto | 22,0 ms | 47,4 ms | 50 ms |
| Filtrar catálogo | 5,3 ms | 6,1 ms | 50 ms |
| Seleccionar catálogo | 1,3 ms | 8,2 ms | 50 ms |

La selección del catálogo se verifica mientras el ratón sigue presionado. Buscar y seleccionar no invocaron guardado ni cálculo. Evidencia final: `.rsc/qa/catalogo-latencia-A6pgZU/latency.json`, con 24 muestras de estado y siguiente oportunidad de pintado por operación y registros completos del presupuesto. Los resultados de filtrado se comprueban por cantidad total y códigos esperados, sin aceptar indicadores de carga sobre resultados obsoletos.

Control negativo final: el mismo comprobador con 100 ms de demora introducida en la captura del evento de filtro falló con código 1, p95 de 105,1 ms y siguiente oportunidad de pintado 105,9 ms. Evidencia: `.rsc/qa/catalogo-latencia-piyOT5/latency.json`. El control normal pasó con código 0. La demora pertenece exclusivamente al comprobador, no al producto. Dos pruebas unitarias del medidor fueron rojas antes de implementarlo y después verdes: rechazan una mutación con resultados obsoletos y conservan por separado la siguiente oportunidad de pintado.

Regresión adicional de selección anterior: 4.002 nodos y APU de 120 insumos, p95 12,1 ms, sin invocaciones. Las mediciones varían con la carga del equipo; no son un compromiso universal de hardware.

## Revisión y límites

- T001 y T002: revisión independiente tier 1, primera ronda PASS sin hallazgos.
- T003: un hallazgo de visibilidad, confirmado independientemente y corregido con regresión roja/verde; segunda ronda PASS sin hallazgos. Revisor comprobó cinco controles y 10.000 entradas a 960×620.
- Se registró un fallo de arranque de una prueba mientras el build reemplazaba ui/dist. Repetición con archivos estables PASS; no se contó el intento fallido como PASS.
- npm audit --omit=dev --audit-level=high: código 0, cero vulnerabilidades. Rust: herramienta oficial cargo-audit 0.23.0 instalada solo en .rsc/test-deps y hash verificado con el activo de GitHub. Control inicial rojo con tres avisos de serde_json 1.0.154; actualización mínima a 1.0.157; control final Windows x86_64 verde, cero vulnerabilidades entre 488 dependencias. Se conservan avisos informativos preexistentes de paquetes sin mantenimiento/retirados, sin tratarlos como vulnerabilidades nuevas. Fuentes de la corrección: [RustSec 0649](https://rustsec.org/advisories/RUSTSEC-2026-0649.html), [0650](https://rustsec.org/advisories/RUSTSEC-2026-0650.html), [0659](https://rustsec.org/advisories/RUSTSEC-2026-0659.html).
- La aplicación real y sus datos no se usan para pruebas. Copia previa del ejecutable y respaldo SQLite en `.rsc/qa/catalogo-entrega-20261212-222100/`.
- Tras el correctivo de dependencias, cargo fmt y las pruebas Rust completas volvieron a pasar. La prueba ya ignorada de Microsoft Project requiere abrir un documento externo y no corresponde al catálogo; no se cuenta como ejecutada.
- Compilación nativa final PASS tras el correctivo: npm run build:app generó target/release/powerchost.exe. Aplicación abierta y observada con título PowerChost y ventana visible, PID 7784. No se cambia la base real para probar la función.
- T004 y cierre: dos brechas únicas en el comprobador (fin prematuro y falta de siguiente oportunidad de pintado), confirmadas por verificadores frescos; corregidas con pruebas rojas/verdes. Segunda revisión independiente APPROVE sin hallazgos en ambos alcances. El revisor recalculó los percentiles, ejecutó seis unitarias PASS y comprobó las bases aisladas/recibos en lectura; no se cuentan los informes duplicados como defectos diferentes.

## Stack gate

Generic gate según config.yaml: test Rust completo PASS, formato y límite de líneas PASS, TypeScript PASS, build de interfaz y aplicación PASS, audit npm y Rust PASS con cero vulnerabilidades. Ninguna dependencia de npm cambia; el único cambio de versión Rust es serde_json y el resolvedor reajusta una referencia a syn compatible.
