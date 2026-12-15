---
type: spec
title: Subpartidas dentro del análisis de costos
description: Subpartidas reutilizables con análisis propio, cálculo y desagregado de insumos.
tags: [sdd, spec, apu, subpartidas]
timestamp: 2026-12-15T00:00:00Z
topic: sdd
slug: subpartidas-apu
branch: main
status: approved
---

# Subpartidas dentro del análisis de costos

## Problema y por qué

El usuario necesita incluir una partida con su propio análisis dentro del APU de otra partida. Actualmente el APU admite solo insumos directos, lo que obliga a repetir el desagregado o introducir un precio manual.

## Qué pasa si no lo construimos

Los cambios en el análisis de una subpartida deben trasladarse manualmente. El consolidado puede omitir sus insumos y los costos pueden quedar desactualizados.

## La alternativa más barata

Descomponer manualmente cada subpartida dentro del APU principal permite calcular un caso aislado. Exige repetir la edición y no cumple la reutilización ni la navegación solicitadas.

## Objetivos

Permitir crear, elegir, reutilizar y editar subpartidas, con costo calculado y desagregado de insumos. Permitir entrar a su APU con doble clic y regresar al análisis anterior.

## Fuera de alcance

Cambios generales al motor de fórmulas o programación que no sean necesarios para que consuman el desagregado correcto. Conexión a catálogos externos y actualización automática de precios de mercado.

## Usuarios y contexto

La persona que elabora presupuestos trabaja en una revisión en borrador y edita el APU de una partida. Algunas obras existentes y revisiones cerradas ya contienen análisis e insumos.

## Qué podrá hacer el usuario

- Insertar una subpartida en el APU, crearla o seleccionar un análisis disponible y especificar la cantidad necesaria por unidad de la partida principal.
- Identificar la subpartida como SP y ver su unidad, cantidad, precio unitario calculado y parcial.
- Abrir su APU con doble clic, editar sus recursos y regresar al APU principal. Reutilizarla y, cuando corresponda, incluir otras subpartidas dentro de ella.
- Quitar un vínculo sin borrar la definición que usan otras partidas. Mantener Ctrl+Z y Ctrl+Y para los cambios compatibles con el historial.

## Qué resultado obtiene

Una subpartida cuyo APU cuesta S/ 100 por m³ y que se utiliza en cantidad 0,5 por unidad aporta S/ 50 al APU principal. Si su costo cambia a S/ 120, el aporte pasa a S/ 60. El consolidado multiplica los insumos de su propio APU por la cantidad de 0,5 y el metrado de cada partida que la utiliza. El ejemplo de interacción aprobado por el usuario es entrar con doble clic al APU de la subpartida y volver al principal.

## Qué debe respetar

La constitución exige preservar las obras previas, las revisiones cerradas y las reglas de cálculo decimal. Los APU existentes, el consolidado, las fórmulas, reportes, importación y exportación de obras deben seguir siendo coherentes. Los precios de las subpartidas derivan de su desagregado. No deben contabilizarse dos veces como recursos directos. Mostrar las cantidades y costos pendientes sin presentarlos como completos.

## Cómo lo demuestra

Pruebas del cálculo con cifras conocidas, subpartidas compartidas y anidadas, cantidades cero, insumos pendientes y ciclos. Pruebas de conservación al guardar, reabrir, duplicar, importar y exportar. Un recorrido de escritorio en una base aislada muestra inserción, navegación por doble clic, cambio de un insumo, actualización del precio y consolidado, además de deshacer y rehacer. Comprobar reportes y fórmulas con los mismos datos y registrar los resultados.

## Comportamiento

La persona inserta una subpartida con una cantidad y navega a su análisis para modificar sus insumos. Al volver, el APU principal refleja el costo calculado. Si la referencia genera un ciclo o falta un dato, el programa lo indica y conserva la información anterior.

## Criterios de aceptación

1. Al seleccionar una subpartida y confirmar su cantidad, aparece como SP en el APU principal y su parcial es la cantidad por el precio unitario calculado de la subpartida.
2. Al abrir la fila con doble clic, se muestra su análisis propio; al regresar se muestra el APU anterior. Una subpartida puede usarse en varios APU y los cambios se reflejan en todos los usos de la misma revisión.
3. Una subpartida puede contener otra. El programa rechaza un enlace que produzca una referencia circular, sin alterar los datos.
4. El consolidado muestra los recursos reales de todas las subpartidas, multiplicados por sus factores y metrados. Se comprueban costos y cantidades en reportes y fórmulas, de acuerdo con las reglas de redondeo existentes.
5. Si falta un dato o precio en un análisis descendiente, el APU principal muestra que el cálculo está pendiente y conserva las restricciones habituales de cierre y exportación.
6. Guardar y reabrir conserva los vínculos y cálculos. Copiar una revisión o intercambiar una obra conserva las relaciones internas sin referencias rotas ni cambios en el original.
7. Las revisiones cerradas conservan sus importes e insumos. Los presupuestos anteriores siguen abriendo y calculando igual.
8. Eliminar una referencia, cancelar un diálogo y usar deshacer y rehacer no deja vínculos huérfanos. Se impide eliminar una definición que aún se utiliza o se informa cómo resolverlo.

## Points to clarify

- **suposición tomada** — La definición de una subpartida se comparte dentro de una revisión. Al copiar entre revisiones se crea una copia independiente. Base: protección existente de revisiones cerradas.
- **suposición tomada** — El factor de la subpartida expresa unidades de su APU por unidad del APU principal. Base: el ejemplo de cantidad y precio unitario.
- **suposición tomada** — Para un cálculo anidado, las reglas de rendimiento, porcentajes y redondeo son las que ya aplican a cada APU. El consolidado debe explicar cualquier diferencia por redondeo.
- **suposición tomada** — La gestión completa de la subpartida ocurre en revisiones en borrador. Base: reglas vigentes de edición y cierre.
- **decisión diferida** — Catálogos externos y automatización de precios, ajenos a la función pedida.

## Clarificaciones

2026-12-15: El usuario confirmó la navegación al APU de la subpartida con doble clic y el retorno al APU principal. El anidamiento y la reutilización figuran en la descripción acordada previamente.
2026-12-15: El usuario confirmó que una partida existente puede usarse como subpartida y pidió implementar la función de principio a fin.
