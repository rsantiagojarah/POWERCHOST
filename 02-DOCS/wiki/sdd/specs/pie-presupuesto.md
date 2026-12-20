---
type: spec
title: Pie de presupuesto con líneas, fórmulas, asistente y desagregado
description: El usuario arma el pie de presupuesto con las funciones de las capturas de PowerCost y el formato visual de PowerChost.
tags: [sdd, spec, pie, presupuesto]
timestamp: 2026-12-20T19:30:00Z
topic: sdd
slug: pie-presupuesto
branch: main
status: implemented
---

# Pie de presupuesto con líneas, fórmulas, asistente y desagregado

Hereda las [reglas del proyecto](../constitution.md), la [paridad funcional](paridad-funcional-powercost.md) y el [contrato de cálculo](../primera-entrega.md).

## Problema y por qué

Quien elabora un presupuesto necesita un pie editable: líneas propias, porcentajes, fórmulas, alcance por subpresupuesto y desagregado de gastos generales o utilidad. Hoy PowerChost solo muestra seis conceptos fijos y deja cambiar tres porcentajes. Eso obliga a aceptar un pie rígido, distinto del trabajo habitual en PowerCost.

## Qué pasa si no lo construimos

El pie sigue limitado a costo directo, gastos generales, utilidad, subtotal, impuesto y total. No se pueden añadir líneas, cambiar fórmulas, desagregar un concepto ni elegir el alcance del pie. La paridad con PowerCost queda incompleta en un paso que define el total de la obra.

## La alternativa más barata

Seguir con los tres porcentajes actuales y añadir solo el asistente de contratación o administración directa. Eso cubre el pie típico, pero no cubre líneas libres, fórmulas, desagregado, importación ni el alcance por subpresupuesto que muestran las capturas.

## Objetivos

- Armar el pie con líneas, porcentajes y fórmulas, como en las capturas de referencia.
- Elegir el alcance del pie: solo resumen, el mismo diseño en resumen y subpresupuestos, o un diseño distinto por subpresupuesto.
- Cargar un pie de contratación o de administración directa con el asistente.
- Desagregar una línea en un detalle de títulos e insumos, cuyo total alimenta esa línea.
- Conservar el estilo visual de PowerChost.

## Fuera de alcance

- Copiar la ventana verde, los iconos o la marca de PowerCost.
- Importar el pie desde Excel o desde un archivo de PowerCost.
- Cambiar las reglas de metrados, APU o precios de insumos, salvo el efecto del pie sobre totales, fórmula, reportes y calendario.
- Un editor de fórmula polinómica nuevo. Solo se respeta la marca **Ignorar en Polinom.** de una línea del pie.
- Acelerar el recálculo del presupuesto.

## Usuarios y contexto

Una persona prepara una revisión en borrador en Windows. Abre **Pie de presupuesto** desde el presupuesto. Trabaja con uno o varios subpresupuestos y necesita que el total, la fórmula polinómica, el Excel y el calendario usen el mismo pie.

## Qué podrá hacer el usuario

En una revisión en borrador, desde **Pie de presupuesto**, podrá:

- Ver y editar las líneas del pie: descripción, porcentaje y fórmula.
- Usar el asistente para cargar un pie de contratación o de administración directa.
- Insertar, eliminar, subir, bajar, poner en negrita o sangrar una línea.
- Insertar una línea simple o una línea gruesa de separación.
- Insertar un desagregado y editar su detalle de títulos e insumos.
- Importar el pie desde otra obra o revisión de PowerChost.
- Ver el total en letras.
- Marcar una línea para ignorarla en la fórmula polinómica.
- Elegir el subpresupuesto cuyo pie consulta y el alcance del diseño.

En una revisión cerrada podrá consultar el pie y sus importes. No podrá modificarlo.

## Qué resultado obtiene

Las capturas aprobadas por el usuario son la referencia de funciones:

- [Pie de presupuesto](../pie-presupuesto-referencia.png): alcance, tabla de líneas y acciones laterales.
- [Asistente](../pie-asistente-referencia.png): estilos de contratación y administración directa.
- [Asistente con desagregado](../pie-asistente-desagregado-referencia.png): al marcar **Desagregado**, el porcentaje pasa a automático y el importe a detalle.
- [Detalle del desagregado](../pie-desagregado-detalle-referencia.png): lista de insumos y acciones del detalle.

El formato visual es el de PowerChost: fondo oscuro, paneles actuales y controles en español. No se copia la apariencia de PowerCost.

Un pie de contratación de referencia, con costo directo `CD`, gastos generales `GG = CD*%/100`, utilidad `UT = CD*%/100`, subtotal `ST = CD+GG+UT`, IGV `IGV = ST*%/100` y total `PT = ST+IGV`, produce los mismos importes que el pie actual cuando los porcentajes coinciden.

## Qué debe respetar

- Conservar importes de revisiones cerradas y leer presupuestos anteriores.
- Redondear cada concepto del pie antes de usarlo en el siguiente, como en la primera entrega.
- Mantener la interfaz propia, en español, y el estilo visual ya acordado.
- El motor de cálculo sigue siendo la fuente de los importes del pie, de los reportes y de la fórmula.
- La fórmula polinómica actual toma gastos generales y utilidad del pie. Una línea marcada para ignorar no entra en esa fórmula. Si el pie no tiene utilidad, esa parte vale cero.
- Los presupuestos ya guardados, con solo tres porcentajes, siguen abriendo y mostrando un pie equivalente.

## Cómo lo demuestra

La comprobación abre una obra de prueba en PowerChost, con datos aislados. Recorre el pie, el asistente, el desagregado, la importación desde otra revisión, el total en letras y la marca de fórmula. Guarda, reabre y compara importes. Una revisión cerrada permanece de solo lectura. Quedan el registro de la prueba, las capturas de PowerChost y los importes observados.

## Comportamiento

### Pie y alcance

Al abrir **Pie de presupuesto**, se ve la tabla de líneas del alcance activo. El usuario elige el subpresupuesto a consultar. También elige uno de estos alcances:

- Pie solo en la hoja resumen; en los subpresupuestos, solo costo directo.
- El mismo diseño para la hoja resumen y los subpresupuestos.
- Un diseño distinto para cada subpresupuesto.

Si no hay líneas propias, el pie inicial equivale al actual: costo directo, gastos generales, utilidad, subtotal, impuesto y total.

Al pasar a un diseño común, se copia el pie de la hoja resumen a los subpresupuestos. Al pasar a un diseño por subpresupuesto, cada uno recibe una copia del pie vigente. Al pasar a pie solo en resumen, los subpresupuestos muestran solo el costo directo y conservan su pie por si se vuelve a otro alcance.

### Líneas y fórmulas

Cada línea tiene descripción, variable corta, porcentaje cuando aplica, fórmula e importe. La variable se puede editar. Una línea nueva recibe una variable libre. La fórmula usa las variables de otras líneas, con suma, resta, multiplicación, división y paréntesis, como en la captura: `GG = CD*10/100`, `ST = CD+GG+UT`, `PT = ST+IGV`. Si la línea tiene porcentaje y no está desagregada, la fórmula puede usar ese porcentaje.

**Insertar Fila** añade una línea editable. **Eliminar** quita la línea seleccionada, salvo que otra fórmula la necesite; en ese caso se informa el bloqueo. **Subir** y **Bajar** cambian el orden. **Negrita** y **Sangría** cambian solo la presentación. **Ins. Línea** e **Insert. Línea** insertan una separación simple o gruesa, sin importe.

Una fórmula vacía, una variable inexistente o un ciclo entre líneas deja el pie en error visible. No se muestra un total inventado.

### Asistente

**Asistente** abre la elección de tipo:

- Contratación muestra costo directo, gastos generales, utilidad, una fila adicional, subtotal, IGV y presupuesto total. La primera casilla desagrega gastos generales. La segunda activa la fila adicional bajo utilidad y la suma al subtotal. Utilidad conserva su porcentaje.
- Administración directa: costo directo, gastos generales, una línea adicional y presupuesto total. No añade utilidad ni IGV como líneas aparte. La línea adicional empieza vacía, sin importe. El usuario puede nombrarla, desagregarla o dejarla vacía.

**Aceptar** reemplaza el pie del alcance activo por el tipo elegido. **Cancelar** no cambia el pie. Si el pie actual tiene líneas propias, se pide confirmación antes de reemplazarlo.

### Desagregado

**Ins. Desagregado** inserta una línea independiente debajo de la seleccionada, como en la segunda captura. Conserva la fórmula y el porcentaje anteriores. La nueva variable solo contribuye al total cuando una fórmula la referencia. En el asistente de ambos diseños se pueden desagregar gastos generales y la línea adicional.

La selección de subpresupuesto queda arriba a la izquierda y el alcance a la derecha. A la izquierda de la tabla van el asistente, la importación, las inserciones, eliminar, total en letras e ignorar en polinómica. A la derecha quedan orden, formato y separadores. En detalle, las herramientas pasan a la izquierda de la tabla inferior. Se conserva el tema de POWERCHOST.

El selector de títulos identifica el subpresupuesto o el catálogo de títulos de origen. Los insumos proceden de los precios y análisis de la revisión activa. Buscar Precio permite elegir una referencia con precio de esa revisión. Sobre un insumo ya seleccionado sustituye su vínculo y conserva los datos de cantidad. No cambia el precio de la base. Los análisis se seleccionan entre los de la misma revisión.

El motor toma el precio efectivo del insumo o el precio unitario del análisis cada vez que calcula. Los títulos no aportan importe. Una referencia ausente queda pendiente. Las filas manuales anteriores conservan su precio.

El detalle muestra código, descripción, unidad, número de personas, tiempo, porcentaje de participación, cantidad, precio y parcial. Permite insertar título, insertar insumo, buscar precio, quitar de la lista, vincular con análisis, editar datos, subir y bajar.

Si hay número de personas, tiempo y porcentaje de participación, la cantidad sale de esos tres datos. Si no, la cantidad se escribe a mano. El parcial es cantidad por precio, con el mismo redondeo de aportes del presupuesto. Si falta una cantidad, se muestra `???` y el parcial queda pendiente. El total del detalle y la línea del pie quedan provisionales hasta completar el dato.

### Importar, total en letras e ignorar en polinómica

**Importar** pide otra obra o revisión de PowerChost, muestra el pie de origen y pide confirmación. Al aceptar, reemplaza el pie del alcance activo, incluido el desagregado. Cancelar no cambia el pie. No importa desde Excel ni desde PowerCost.

**Total (En Letras)** muestra el presupuesto total escrito en español, con la moneda de la revisión.

**Ignorar en Polinom.** marca o desmarca la línea seleccionada. Esa línea sigue en el pie y en el total. No entra en la fórmula polinómica.

### Cierre, guardado y consumidores

Guardar conserva líneas, fórmulas, alcance, desagregados y marcas. Al reabrir, el pie y los importes coinciden. El Excel, el calendario valorizado y la fórmula usan el pie vigente. Una revisión cerrada no admite edición.

## Criterios de aceptación

1. Dada una revisión en borrador, al abrir **Pie de presupuesto** se ven la tabla de líneas, el selector de subpresupuesto, las tres opciones de alcance y las acciones de las capturas.
2. Dado el pie inicial con gastos generales 10 %, utilidad 7 % e IGV 18 %, los importes coinciden con el cálculo actual de esos porcentajes sobre el mismo costo directo.
3. El asistente muestra ambos estilos con importes del alcance activo. Contratación genera seis líneas y añade una séptima cuando se activa el desagregado adicional. Administración directa genera costo directo, gastos generales, una línea adicional y el total, sin utilidad ni IGV aparte. Cancelar conserva el pie original.
4. Dada una línea nueva con fórmula válida, al confirmarla el importe se calcula y el total se actualiza. Una fórmula con variable inexistente muestra error y no inventa el total.
5. Dada una línea desagregada, al añadir un insumo con cantidad y precio el total del detalle pasa a esa línea y recalcula las líneas que dependen de ella. Si la cantidad falta, se ve `???`.
6. Dadas dos revisiones de PowerChost, al importar el pie de la primera a la segunda se pide confirmación y se copian líneas, fórmulas y desagregado. Cancelar deja el pie de destino intacto.
7. Dado un total conocido, **Total (En Letras)** muestra ese importe en español. **Ignorar en Polinom.** deja la línea en el pie y la excluye de la fórmula polinómica.
8. Dado un cambio de alcance a diseño por subpresupuesto, cada subpresupuesto recibe una copia del pie vigente y luego puede editarse por separado. El alcance de solo resumen deja en los subpresupuestos únicamente el costo directo. Al volver a un diseño común, se copia el pie de la hoja resumen.
9. Tras guardar y reabrir, persisten líneas, orden, formato, fórmulas, alcance, desagregado y marcas. Una revisión cerrada muestra el pie y no permite editarlo.
10. El Excel y el calendario usan el total del pie vigente. Un presupuesto anterior, con solo tres porcentajes, abre con un pie equivalente y conserva sus importes si está cerrado.

## Puntos a clarificar

- **suposición tomada** — **Importar** copia el pie de otra obra o revisión de PowerChost, incluido el desagregado. *Base:* el usuario eligió ese origen. *Riesgo:* si también debía copiar solo algunas líneas, cambia el criterio 6.
- **suposición tomada** — El pie inicial de un presupuesto nuevo o anterior equivale a las seis líneas actuales. *Base:* la constitución pide leer presupuestos anteriores. *Riesgo:* si un presupuesto antiguo debe verse vacío, cambia el criterio 10.
- **suposición tomada** — **Total (En Letras)** escribe el total en español, con enteros y céntimos, y la moneda de la revisión. *Base:* es el uso habitual en presupuestos de obra en Perú. *Riesgo:* si el usuario espera otro texto, cambia el criterio 7.
- **suposición tomada** — Una línea de desagregado puede existir además de gastos generales y utilidad, como en la captura del detalle. *Base:* la captura muestra una línea `<<Detalle>>` entre IGV y el total. *Riesgo:* si el desagregado solo vale para gastos generales y utilidad, cambia el criterio 5.
- **suposición tomada** — La fórmula admite suma, resta, multiplicación, división y paréntesis. *Base:* las fórmulas visibles en la captura. *Riesgo:* si PowerCost admite otras funciones, cambia el criterio 4.
- **suposición tomada** — Importar reemplaza todo el pie del alcance activo, tras confirmación. *Base:* el usuario pidió traer el pie de otra revisión. *Riesgo:* si debía fusionar líneas, cambia el criterio 6.
- **suposición tomada** — En el desagregado, la cantidad sale de personas, tiempo y participación cuando esos datos existen; si no, se escribe. *Base:* las columnas de la captura del detalle. *Riesgo:* si PowerCost calcula la cantidad de otro modo, cambia el criterio 5.
- **suposición tomada** — Al cambiar de alcance se copia o se oculta el pie, sin borrar el diseño anterior. *Base:* evita perder un pie ya armado. *Riesgo:* si PowerCost descarta el pie al cambiar de alcance, cambia el criterio 8.
- **decisión diferida** — Importar el pie desde Excel o desde PowerCost.
- **área no formulable** — El efecto exacto de una línea ignorada cuando la fórmula usa un índice propio para gastos generales y utilidad; se observará al contrastar con PowerCost.
- **suposición tomada** — «Hoja resumen» es la vista **Pie de presupuesto** de la revisión. *Base:* PowerChost no tiene una hoja Excel interna con ese nombre. *Riesgo:* si el usuario esperaba otro resumen, cambia el criterio 8.
- **suposición tomada** — Se puede importar el pie desde una revisión cerrada, solo como origen de lectura. *Base:* importar no modifica el origen. *Riesgo:* si solo deben servir borradores, cambia el criterio 6.
- **suposición tomada** — Si la revisión ya es de administración directa, el asistente abre con ese estilo marcado. *Base:* la ficha de la obra ya distingue ese modo. *Riesgo:* si el asistente debe ignorar esa marca, cambia el criterio 3.
- **suposición tomada** — Las variables del pie activo no se repiten. *Base:* una fórmula necesita un nombre único. *Riesgo:* si se permiten duplicados, cambia el criterio 4.
- **suposición tomada** — **Vinc. c/Analisis** del desagregado reutiliza el buscador de análisis ya existente. *Base:* el detalle se parece al APU. *Riesgo:* si el vínculo del pie es distinto, cambia el criterio 5.

## Clarificaciones

- 2026-12-20 — El usuario aprobó la especificación y pidió trabajar solo en `main`. Las suposiciones de importación, pie inicial, total en letras, desagregado, fórmulas, reemplazo al importar, cantidad del detalle y cambio de alcance quedan validadas. Importar desde Excel o PowerCost sigue diferido. El efecto fino de **Ignorar en Polinom.** con índice propio de fórmula sigue como área no formulable.

## Aprobación

El usuario aprobó la especificación el 20 de diciembre de 2026 y pidió continuar en `main`, sin otras ramas.
