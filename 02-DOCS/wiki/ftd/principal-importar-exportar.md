---
author: Ronald Jara
branch: main
status: done
---
# Importar y exportar obras PowerChost desde Principal

## Intención
Implementar Importar y Exportar en Principal. El usuario confirmó que en este caso quiere formato propio de PowerChost o base de datos, no Excel. Se elige archivo de obra `.powerchost`, portable y con versión explícita.

## Alcance
Exportar la obra seleccionada guardada con todas sus revisiones, subpresupuestos, títulos/partidas, metrados, APU, precios, insumos referenciados, ficha, catálogos necesarios y datos guardados de fórmulas/programación. Importar la añade y persiste como obra nueva en la carpeta seleccionada, sin reemplazar obras ni recursos existentes. La operación se confirma eligiendo el archivo y se realiza en una única transacción. Se exige guardar cambios pendientes antes de intercambiar obras. Cancelar selectores no cambia nada.

Formato JSON UTF-8 identificado y versionado, extensión `.powerchost`, límite de 64 MiB. Lectura y validación antes de modificar la base; escritura de exportación mediante archivo temporal y reemplazo atómico. No se abren archivos propietarios de otras aplicaciones ni se habilita importación Excel en Principal. Exportar Excel continúa dentro del presupuesto.

Se asignan identidades nuevas a obra y revisiones; las identidades internas de cada revisión se conservan en su nuevo ámbito para mantener referencias de fórmulas y programación. Los códigos de grupo/APU se asignan por el almacén existente. Se reutilizan insumos y registros de catálogo compatibles por código; conflictos de datos o códigos ambiguos abortan sin modificar la base. Los precios de las revisiones importadas se conservan. Se mantiene el estado borrador/cerrado de cada revisión y se validan sus datos. El vínculo activo con un documento externo de Project no se transfiere; las fechas guardadas sí, vinculadas al nuevo presupuesto.

## Comprobación
- [x] AC1: Archivo de obra válido conserva decimales, orden, jerarquía, APU, ficha y revisiones; no exporta obras ni catálogos ajenos.
- [x] AC2: Importación repetida crea identidades y nombres disponibles; conserva las obras, revisiones cerradas y recursos anteriores. Conflictos, formato inválido y versión desactualizada son atómicos.
- [x] AC3: Fórmulas y programación guardadas mantienen su ámbito al importar; datos de módulos inválidos se rechazan y los vínculos externos de Project se reinician.
- [x] AC4: Archivos truncados, excesivos, de versión desconocida y fallos de escritura no alteran datos ni archivos anteriores. Cancelación y cambios sin guardar respetan el trabajo actual.
- [x] AC5: Botones solo en Principal, selección/carpeta correcta, importación/exportación real y reapertura en bases aisladas; tipos/build, Rust y revisión independiente.
- [x] AC6: Actualizar y abrir la aplicación tras cierre seguro, preservando la base del usuario.

## Evidencia
Clarify, 2026-12-14: se revisaron AC1/AC3 ante el aviso de evidencia repetida. No hay una decisión de producto pendiente ni se reduce el criterio. La demostración anterior omitía variantes de los mismos requisitos: referencias internas y externas presentes/ausentes, y coherencia de base y cronograma incluso cuando están obsoletos. Se amplían los ejemplos negativos y controles válidos. Se conserva la referencia externa si obra/APU existen en destino; la interna se reasigna. Jornada de programación positiva y hasta 24 horas, cantidades no negativas y rendimiento positivo para metrado mayor que cero, como exige la exportación Project existente. Un metrado cero sin APU y su hito son válidos.

Base `18cfa45`. Ya existe el reporte Excel y la importación de insumos, pero no intercambio de obras. SQLite guarda fórmulas/programación como extensiones por revisión. Sus identidades internas usan ámbitos de revisión; pueden preservarse bajo una revisión nueva, evitando cambios en referencias internas. Riesgo prospectivo de las rutas involucradas: tier1, un revisor, sin aprobación humana adicional. No se modifica el esquema SQLite ni la protección de presupuestos cerrados.

Rojo observado: dos pruebas de intercambio fallaron con «Intercambio pendiente». Verde: cinco pruebas específicas de almacenamiento pasan, incluidas importación repetida, conflictos de catálogos, reapertura y fallo SQL forzado después de insertar recursos/catálogos/códigos; el fallo revierte también la revisión y extensiones. La batería Rust completa pasó con una prueba de Office omitida por abrir Microsoft Project. Tipos y compilación UI pasan; 225 archivos cumplen 250 líneas. `npm audit --omit=dev --audit-level=moderate`: 0 vulnerabilidades. `cargo audit` no ejecutado: herramienta no instalada.

Revisión: tres rondas ordinarias de riesgo tier1. R1 dos hallazgos, R2 tres y R3 uno, seis únicos confirmados por verificadores independientes. Se resolvieron las referencias de APU internas y externas presentes, los cronogramas vacíos y la validación temporal y numérica. Pruebas rojas específicas observadas para referencias, cronogramas y pérdida de precisión. El último should-fix L25 se cerró con una sustitución focal por Decimal::from_str_exact, pruebas de límites exactos y verificación independiente de su rama Underflow; no se abrió otra revisión ordinaria general. Sin hallazgos pendientes ni requisitos debilitados.

Estado final comprobado: batería Rust completa verde antes de la corrección decimal focal; después, las 14 pruebas de la aplicación pasan con el parser exacto. Almacenamiento tiene 32 pruebas verdes. Compilación debug, formato Rust y 228 archivos bajo 250 líneas pasan. El guion `node scripts/project-exchange-smoke.cjs` usa selectores simulados, archivos y SQLite reales: exportación seleccionada, cancelación, archivos inválidos y conflictos sin cambios, importación repetida en carpeta seleccionada, fórmulas, revisiones cerradas, selección, bloqueo por cambios pendientes y reapertura. Última ejecución verde: `.rsc/qa/project-exchange-lENc8i`. Regresiones de Principal y transferencias también verdes: `.rsc/qa/principal-distribucion-iVDjMm` y `.rsc/qa/project-transfers-FCHIZy`.

Entrega de producción, 2026-12-14: el usuario confirmó que guardó y cerró y se comprobó que no quedaba proceso PowerChost. Respaldo consistente de SQLite y copia del ejecutable anterior en `.rsc/qa/principal-intercambio-entrega-20261214-130814`, comprobado con quick_check=ok (2 obras, 3 revisiones y 11 insumos). `npm run build:app` terminó correctamente, incluidos tipos y compilación UI. Se abrió producción maximizada, PID 16240, título PowerChost, ventana y Responding=true. SHA256 del ejecutable actualizado: `57F4AD3361DAE32FA654AF1F5C6D96F9DF2BB5A5C5EB53EA0206B6BF44E9C6D1`. Tras abrir, quick_check=ok y el resumen criptográfico de todo el volcado SQL coincide con el respaldo: datos guardados intactos. No se abrió debug sobre la base real.

## Siguiente
Entrega local completada sobre el commit de código `2e3501e`. El usuario puede utilizar Importar y Exportar desde Principal. Sin push solicitado. Los cambios preexistentes de `.rsc.json` y `AGENTS.md` siguen fuera de esta entrega.
