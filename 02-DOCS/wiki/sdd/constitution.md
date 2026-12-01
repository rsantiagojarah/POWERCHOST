---
type: constitution
title: Reglas de desarrollo de PowerChost
description: Reglas consolidadas a partir de la arquitectura y la primera entrega aprobadas.
tags: [sdd, constitution]
timestamp: 2026-11-24T16:04:23Z
topic: sdd
status: provisional
version: 1.0.0
---

# Reglas de desarrollo de PowerChost

PowerChost elabora en Windows presupuestos de obra en español con partidas, metrados y análisis de precios unitarios. S10 y PowerCost son referencias funcionales. La versión 1.0.0 está registrada de forma provisional desde el 1 de diciembre de 2026.

1. Mantener la aplicación de escritorio modular con Tauri, React, Rust y SQLite local. El motor Rust comparte el cálculo con los reportes. [Arquitectura acordada](../plan-implementacion.md)
2. Conservar los importes de revisiones cerradas y la lectura de presupuestos anteriores. Aplicar las reglas decimales de la primera entrega y guardar juntas las escrituras que forman una operación. [Contrato de datos](primera-entrega.md)
3. Mantener los archivos de código escrito a mano en 250 líneas o registrar la excepción en la revisión. Comprobar la compilación, los tipos y las pruebas de los flujos afectados.
4. Mantener la interfaz propia y en español, con etiquetas para los controles y mensajes que permitan corregir una entrada. Verificar el recorrido afectado en la aplicación de escritorio.
5. Trabajar en la rama principal según la configuración del proyecto. Conservar la autoría humana de los cambios y registrar las decisiones significativas en la documentación del proyecto.

## Cierre de cambios

Comprobar la especificación aprobada, los datos al reabrir, el cálculo, las pruebas de los módulos afectados y el límite de longitud. Registrar el resultado junto al plan de la función.

## Historial

| Fecha | Versión | Cambio |
| --- | --- | --- |
| 2026-11-24 | Borrador | Perfil y arquitectura pendientes de consolidar. |
| 2026-12-01 | 1.0.0 provisional | Consolidación de las reglas ya documentadas durante la importación. |
