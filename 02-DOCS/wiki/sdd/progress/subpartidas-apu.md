---
type: progress
title: Avance de subpartidas dentro del APU
slug: subpartidas-apu
status: in-progress
---

# Avance de subpartidas dentro del APU

La implementación permite elegir una partida de la revisión como subpartida, crear una nueva y abrir su análisis con doble clic. El motor calcula relaciones anidadas, valida ciclos y desagrega recursos. La base utiliza una migración transaccional de versión 4 a 5 y el intercambio de obras usa la versión 2 cuando existen subpartidas.

Las pruebas de escritorio en base aislada comprobaron selección de partida, navegación, edición, Ctrl+Z y Ctrl+Y, guardado, reapertura y consolidado. Se verificó duplicar un APU con una subpartida aún sin guardar. Las pruebas de dominio y almacenamiento cubren datos previos, ciclos, pendientes, grafos compartidos, rango decimal y rollback. Una prueba de Excel comprueba su fila SP y el redondeo de un caso cercano a medio centavo. Los cálculos de fórmulas usan el desagregado.

La ejecución `cargo test --release --workspace --locked` terminó correctamente. La compilación de escritorio de depuración y los recorridos `subanalysis-smoke`, `subanalysis-duplicate-draft-smoke` y `workspace-history-smoke` pasaron con los últimos ajustes. También pasaron el control de TypeScript, formato y el límite de 250 líneas. El ejecutable probado está en `target/debug/powerchost.exe`; la versión `target/standalone/PowerChost.exe` sigue siendo la anterior.

La revisión corrigió la expansión exponencial en grafos compartidos, un desbordamiento intermedio, la duplicación de análisis sin guardar, un reintento de registro y el acceso al costo de subpresupuestos con SP. El consolidado con SP utiliza precisión extendida y acota cada valor intermedio a 4096 dígitos para evitar consumo excesivo. Los importes que consumen las fórmulas siguen limitados a la precisión del tipo decimal público; diferencias inferiores a esa precisión pueden alterar un redondeo de frontera. Excel usa números binarios y sus celdas no pueden conservar centavos en importes extremadamente grandes.

## Decision queue

- [review-after] Precisión del consolidado para fórmulas limitada al tipo decimal público y valor intermedio máximo de 4096 dígitos. Base: compatibilidad actual y límite de recursos; revisar resultados con importes extremos.
- [blocking] Migración SQLite de riesgo 2 pendiente de revisión de seguridad final y aprobación humana antes de integrar la entrega. Se limitó el tamaño de los acumuladores y se optimizó su normalización para corregir riesgos de consumo, pero la siguiente revisión automática del agente de seguridad fue rechazada por el servicio.

## Siguiente

Cerrar la revisión de seguridad pendiente y obtener aprobación para integrar la migración de riesgo 2. Antes de abrir una versión que migre la base real, conservar una copia de seguridad de la base.
