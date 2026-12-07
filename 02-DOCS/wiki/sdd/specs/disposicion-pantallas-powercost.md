---
type: spec
title: Disposición de pantallas según las cuatro capturas de PowerCost
description: Organización de la navegación y de las vistas Principal, Subpresupuesto, Fórmula polinómica y Programación.
tags: [sdd, spec, interfaz]
timestamp: 2026-12-06
topic: sdd
slug: disposicion-pantallas-powercost
branch: main
status: implemented
---

# Disposición de pantallas según las capturas

Hereda las [reglas del proyecto](../constitution.md) y la [paridad funcional](paridad-funcional-powercost.md).
El usuario aprobó la distribución mostrada como esquemas en la terminal con «implementalo asi». Autoriza su implementación completa y comprobación en esta sesión.

## Problema y por qué

El usuario quiere que las pantallas de PowerChost tengan la distribución de las cuatro capturas que proporcionó. La navegación horizontal actual y algunas agrupaciones de contenido no siguen esa referencia.

## Qué pasa si no lo construimos

La aplicación sigue operativa, pero el usuario debe adaptarse a una organización diferente de la que pidió. No se ha medido una pérdida de tiempo ni un perjuicio económico.

## La alternativa más barata

Mover solamente las pestañas actuales al lado izquierdo. Resuelve la navegación vertical, pero deja sin atender el árbol de carpetas, los subpresupuestos inferiores y los tres bloques de la fórmula. Mantener la interfaz actual tampoco satisface la disposición elegida.

## Objetivos

- Reconocer las cuatro vistas por su posición y sus áreas de trabajo, siguiendo las capturas.
- Cambiar entre vistas mediante una franja vertical permanente en el extremo izquierdo.
- Mantener visible la relación entre obra, revisión, subpresupuesto y datos mostrados.
- Conservar las operaciones que ya ofrece PowerChost y su estilo visual propio.

## Usuarios y contexto

El usuario elabora presupuestos de obra en Windows. Trabaja con carpetas, obras, revisiones, subpresupuestos, partidas, análisis de precios unitarios, insumos, fórmulas y programación.

## Qué podrá hacer el usuario

Abrir Principal, Subpresupuesto, Fórmula polinómica y Programación desde el lateral. Seleccionar una carpeta y una obra; elegir su revisión y subpresupuesto; editar las partidas y consultar el análisis o metrado asociado. Seguirá accediendo a Insumos y Pie de presupuesto desde las acciones del presupuesto.

## Qué resultado obtiene

Las capturas proporcionadas por el usuario son la referencia de distribución. Los identificadores siguientes corresponden a sus nombres de archivo, sin reproducir los datos de la obra mostrada.

| Vista y referencia | Disposición observable |
| --- | --- |
| Principal — 195146 | Franja de navegación en el extremo izquierdo; árbol de carpetas a su derecha; lista de obras en el área superior central; subpresupuestos de la obra y revisión elegidas debajo. Las revisiones conservan sus controles de selección, creación, edición, duplicación y cierre. |
| Subpresupuesto — 195215 | Cabecera con obra, revisión, subpresupuesto y costo directo; barra superior de acciones; herramientas de inserción y edición a la izquierda; presupuesto arriba y análisis de costos o metrados abajo; orden y portapapeles junto al borde derecho; acceso a los subpresupuestos en la parte inferior. |
| Fórmula polinómica — 195247 | Cabecera de obra; acciones de fórmula a la izquierda; tres bloques apilados a la derecha: fórmulas y subpresupuestos aplicables, agrupamiento preliminar y conformación de monomios. La edición y los resultados existentes quedan dentro de sus bloques correspondientes. |
| Programación — 195308 | Cabecera de obra; herramientas de programación y calendario a la izquierda; tabla de partidas y fechas ocupando el área principal derecha. El calendario valorizado existente es una vista accesible desde esas herramientas, sin reducir permanentemente la tabla a media pantalla. |

La franja izquierda presenta cuatro rótulos distribuidos verticalmente: Principal, Subpresupuesto, Fórmula polinómica y Programación. Cada vista distingue su navegación global de las herramientas locales situadas a su derecha.

Las barras, tablas y paneles permanecen compactos. La separación presupuesto/detalle sigue siendo ajustable. Los nombres largos y las tablas anchas disponen de desplazamiento dentro de su región, sin tapar las acciones ni desbordar toda la ventana.

## Qué debe respetar

- La [distribución ya acordada](../../ftd/distribucion-interfaz.md): presupuesto arriba, análisis o metrados abajo, con selección vinculada.
- El tema actual carbón azulado y turquesa, y los textos en español. La referencia elegida es de disposición, sin incorporar la marca ni los datos de PowerCost.
- El alcance por revisión; la protección de revisiones cerradas; los vínculos entre partidas, análisis e insumos; los cálculos y el redondeo existentes.
- Guardar, reabrir, exportar a Excel, recalcular e intercambiar programación con Project mediante las capacidades existentes.
- La confirmación antes de descartar fórmulas editadas y los avisos de cambios pendientes al cerrar.
- Los controles accesibles por teclado, su foco visible y las etiquetas de los botones.

## Comportamiento

- Al cambiar de vista, la cabecera identifica la obra y la revisión elegidas. La navegación marca la vista activa mediante texto y estado accesible.
- Seleccionar una carpeta filtra las obras. Seleccionar una obra actualiza sus revisiones y subpresupuestos. Abrir un subpresupuesto muestra sus propias partidas.
- Seleccionar una partida actualiza el detalle inferior. Los accesos a Insumos y Pie de presupuesto permiten regresar al presupuesto de origen.
- Cambiar de subpresupuesto actualiza la selección y el detalle; nunca deja visible un análisis perteneciente al anterior.
- Las operaciones que requieren datos guardados o importes recalculados mantienen sus restricciones y mensajes actuales.
- Las listas vacías muestran qué falta y la acción existente para continuar. La ausencia de una obra o revisión no permite operar sobre datos de otra selección.
- Durante una carga o un error se conserva el armazón de navegación y un mensaje legible. Un error no elimina los cambios del usuario.
- En una ventana de 960 × 620, las tablas pueden desplazarse dentro de sus regiones y todas las acciones siguen accesibles. En ventanas mayores se aprovecha la anchura adicional.

## Criterios de aceptación

- AC1. Dada cualquier vista, al observar el extremo izquierdo aparecen las cuatro opciones globales distribuidas verticalmente y la opción activa queda identificada.
- AC2. Dada Principal, al elegir carpeta, obra y revisión se muestran a la izquierda las carpetas, arriba las obras y debajo los subpresupuestos correspondientes. Las revisiones siguen siendo administrables.
- AC3. Dado un subpresupuesto abierto, al seleccionar una partida permanecen visibles la tabla superior y el detalle inferior de esa misma partida. La división se puede ajustar.
- AC4. Dado Subpresupuesto, las herramientas existentes de inserción están a la izquierda, las de orden y portapapeles a la derecha y los accesos a subpresupuestos abajo. Insumos y Pie siguen accesibles.
- AC5. Dada Fórmula polinómica, aparecen en orden vertical fórmulas y alcance, agrupamiento preliminar y monomios. Crear, seleccionar, editar, quitar, calcular y guardar conservan sus efectos y restricciones existentes.
- AC6. Dada Programación, su tabla ocupa el área principal derecha y las herramientas están a la izquierda. Es posible abrir el calendario valorizado y regresar a la tabla sin perder la selección de obra o revisión.
- AC7. Dadas fórmulas modificadas, cambios de presupuesto o importes pendientes, al navegar, guardar o exportar se aplican los mismos avisos y bloqueos que antes de reorganizar la interfaz.
- AC8. Dadas revisiones cerradas y borradores ya guardados, al abrirlos, navegar y reabrirlos se mantienen sus datos, importes y permisos de edición.
- AC9. Dadas ventanas de 1920 × 1080 y 960 × 620, las cuatro vistas mantienen navegación y herramientas accesibles; las tablas no provocan desplazamiento horizontal de toda la aplicación.

## Cómo lo demuestra

Se capturan las cuatro vistas con datos de prueba y se comparan sus áreas y posiciones con las cuatro referencias. Se registran dimensiones, pasos y resultado por criterio en la verificación de esta función. Se comprueban selección de carpeta/obra/revisión/subpresupuesto, detalle vinculado, teclado, estados vacíos y navegación con cambios pendientes. Se ejecutan la comprobación de tipos, compilación, longitud y las pruebas existentes de los flujos afectados. Las pruebas usan datos de trabajo separados de los presupuestos del usuario. Lo no comprobado queda indicado expresamente.

## Fuera de alcance

- Nuevos cálculos, cambios en datos guardados o nuevas reglas de revisión.
- Incorporar funciones que solo se ven en las capturas y que aún no existen en PowerChost, como nuevos asistentes de impresión, curvas, valorizaciones o tipos de calendario.
- Añadir botones sin funcionamiento para aparentar paridad con PowerCost.
- Copiar su logotipo, imágenes decorativas, datos de proyectos, iconografía o aspecto claro exacto.
- Rediseñar todos los formularios y buscadores que no intervienen en la distribución solicitada.

## Puntos a clarificar

- **suposición tomada** — Se conserva el tema oscuro actual. Base: la petición menciona disposición y configuración; la paridad aprobada conserva un estilo propio. Riesgo: si se desea también el tema claro de las capturas, cambia el alcance visual. Se hace visible al pedir aprobación.
- **suposición tomada** — Se trasladan las operaciones existentes, sin implementar todas las funciones mostradas en PowerCost. Base: el usuario pidió distribuir las pantallas. Riesgo: se podría confundir semejanza de disposición con paridad funcional completa. Delimitado en Fuera de alcance.
- **suposición tomada** — Las revisiones siguen presentes aunque la referencia muestre directamente proyectos y subpresupuestos. Base: las revisiones y su protección forman parte del contrato de PowerChost. No se elimina ese nivel.
- **decisión diferida** — Implementar las funciones de PowerCost que todavía faltan corresponde a sus especificaciones funcionales, no a esta reorganización.

## Clarifications

2026-12-06: Se contrastaron las cuatro capturas con la distribución anterior, la constitución, la especificación de paridad y las vistas actuales. Se delimitó la disposición frente a funciones nuevas y se conservaron las revisiones, el detalle vinculado y los avisos de cambios pendientes. Las suposiciones anteriores se presentan a aprobación; no constan como aceptadas.

Tras la aprobación y durante la revisión se volvió a contrastar la demostración de AC9. Se conserva íntegro el requisito: cada resolución debe comprobar herramientas visibles y alcanzables, además de la posición de paneles y el desbordamiento. Las capturas por sí solas no sustituyen esas comprobaciones. El control negativo oculta una herramienta únicamente a 960 píxeles y debe fallar; no se permite combinarlo con un modo parcial que omita esa resolución.

La demostración de AC8 se reforzó sin cambiar el requisito: además de comparar los datos al reabrir, las fixtures requieren un recibo nuevo que acredita su directorio aislado. Se comprueban un recibo ausente/antiguo, proceso terminado, vencimiento durante la lectura y una lectura que no termina. La espera tiene un temporizador independiente, reloj monotónico y limpieza del proceso ante fallo. Las pruebas negativas usan dobles de filesystem/proceso o funciones puras, no presupuestos reales.

## Resultado de implementación

La [verificación del 6 de diciembre](../verifications/disposicion-pantallas-powercost-2026-12-06.md) registra la implementación local y el ejecutable `target/release/powerchost.exe`, junto a pruebas, capturas, límites y recuperación de la incidencia del probador.

## Aprobación

2026-12-06: El usuario indicó «implementalo asi» después de revisar los cuatro esquemas de texto. Se aprueba la distribución y se ejecuta el resto del trabajo sin nuevas pausas entre fases. El tema oscuro, las revisiones y la delimitación a las funciones existentes forman parte de esa propuesta. El plan técnico desarrolla esta autorización; no se modifica la configuración general interactiva del proyecto.

## Revisión de la propuesta

2026-12-06: La revisión independiente de esta especificación y de la constitución devolvió Approved, sin huecos graves que impidan planificar. Esta revisión comprueba el documento; no equivale a la aprobación del usuario ni a una prueba de la aplicación.

El comprobador `rsc spec gate` terminó con PASS: una especificación completa y cuatro puntos tipificados. No comprueba la corrección visual de una aplicación todavía sin modificar.

## Referencias

- `C:\Users\rsant\Desktop\Captura de pantalla 2026-12-06 195146.png` — Principal.
- `C:\Users\rsant\Desktop\Captura de pantalla 2026-12-06 195215.png` — Subpresupuesto.
- `C:\Users\rsant\Desktop\Captura de pantalla 2026-12-06 195247.png` — Fórmula polinómica.
- `C:\Users\rsant\Desktop\Captura de pantalla 2026-12-06 195308.png` — Programación.
