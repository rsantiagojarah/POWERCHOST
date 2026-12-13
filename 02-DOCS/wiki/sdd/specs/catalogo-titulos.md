---
type: spec
title: Catálogo común de títulos y subtítulos
description: Biblioteca reutilizable con inserción independiente y creación manual.
timestamp: 2026-12-12
branch: main
status: draft
---

# Catálogo común de títulos y subtítulos

## Problema y por qué
Los títulos se guardan dentro de cada presupuesto y solo se pueden reutilizar desde el mismo subpresupuesto. El usuario quiere reutilizar nombres entre obras, como en el buscador de títulos de su captura, conservando la edición manual y la rapidez de selección.

## Usuarios y contexto
- Actor: quien elabora presupuestos de obra en PowerChost.
- Solución actual: escribir los títulos o reutilizar uno del subpresupuesto abierto.
- Progreso deseado: encontrar un título habitual e insertarlo en otra obra sin volver a escribirlo.
- Restricciones: datos locales, revisiones cerradas protegidas, tema oscuro, navegación ya aprobada y selección inmediata.
- Conocido: el usuario aprobó un catálogo común más edición libre y copias independientes. Las decisiones de detalle pendientes de aprobación se identifican como suposiciones.

## Qué pasa si no lo construimos
La aplicación sigue funcionando y los títulos actuales se conservan. Se continúa repitiendo la escritura entre obras; no se ha medido cuánto tiempo consume.

## La alternativa más barata
Mantener la creación manual y el selector de títulos del subpresupuesto. No permite reutilización directa entre obras. Un catálogo por obra reduciría algunas repeticiones, pero mantendría bibliotecas duplicadas. Se propone un único catálogo compartido conservando el acceso manual.

## Objetivos
- Reutilizar títulos entre obras con búsquedas por código y descripción.
- Conservar la independencia de las descripciones, códigos y niveles de cada presupuesto.
- Mantener una creación manual accesible y una respuesta rápida de la interfaz.

## Qué podrá hacer el usuario
En una revisión en borrador, Título abre el buscador para insertar en el nivel principal. Subtítulo lo abre con el título superior seleccionado, o el superior de la partida seleccionada. Ambos usan el mismo catálogo. La opción Subtítulo mantiene la exigencia de un superior válido.

Desde el buscador podrá buscar, seleccionar, crear, duplicar, editar y eliminar entradas del catálogo. También podrá elegir Escribir para usar el formulario manual actual sin registrar una entrada en el catálogo.

## Qué resultado obtiene
Referencia visual: captura del usuario `codex-clipboard-12bC2F.png`, con acciones a la izquierda, filtros sobre Código y Descripción, listado a la derecha y controles de aceptación debajo. Se mantiene el tema oscuro propio de PowerChost, los márgenes y la selección al presionar el ratón.

La recomendación aceptada mediante «si» es un catálogo compartido con edición libre: un mismo nombre puede insertarse como título 02 en una obra y como subtítulo 01.03 en otra. El código del catálogo identifica la plantilla; el código de ítem pertenece al presupuesto.

| Área | Resultado visible |
| --- | --- |
| Filtros | Código y Descripción sobre sus columnas. La descripción permite varias palabras, sin distinguir mayúsculas ni acentos. |
| Lista | Código interno único y descripción; fila seleccionable con ratón y teclado. Las descripciones largas se consultan completas. |
| Lateral | Duplicar, Nuevo, Editar datos y Eliminar. Las operaciones que requieren una entrada se deshabilitan cuando no hay selección. |
| Inferior | Escribir, Aceptar y Cancelar. Doble clic o Aceptar insertan una copia de la descripción elegida. |
| Catálogo vacío | Mensaje claro; Nuevo y Escribir disponibles, Aceptar deshabilitado. |
| Sin coincidencias | Mensaje que identifica el resultado vacío y permite cambiar los filtros. |

## Comportamiento
1. Al abrir el buscador se conserva el contexto de inserción: obra, revisión, subpresupuesto, modo Título o Subtítulo y superior correspondiente.
2. Aceptar crea un título independiente con la descripción elegida. Su código de ítem se obtiene con las reglas actuales, sin renumerar filas existentes. Se selecciona y revela la nueva fila aunque haya ancestros contraídos.
3. Escribir abre el formulario manual actual. Confirmarlo inserta en el presupuesto y cierra el buscador; cancelarlo vuelve al buscador sin insertar ni registrar una plantilla.
4. Nuevo registra una descripción no vacía con un código interno automático. Duplicar propone la descripción seleccionada y genera otra identidad y otro código. El código se mantiene al editar la descripción.
5. Crear o editar una entrada la deja visible y seleccionada. Estas operaciones afectan al catálogo; no insertan por sí solas una fila en el presupuesto.
6. Eliminar pide confirmación y retira solo la entrada del catálogo. Los títulos ya insertados se conservan íntegros.
7. Las modificaciones confirmadas del catálogo se guardan independientemente de los cambios pendientes del presupuesto. Cancelar una ficha de alta o edición no guarda esa ficha. Cerrar después el buscador no deshace las operaciones del catálogo que el usuario ya confirmó.
8. Buscar, seleccionar o cancelar el buscador sin modificar el catálogo no guarda datos ni recalcula importes. Insertar y editar títulos del presupuesto mantienen el comportamiento de guardado y cálculo vigente.
9. Un error de guardado o un conflicto con otra instancia conserva los cambios pendientes del presupuesto y muestra el problema; no reemplaza datos silenciosamente. Una operación fallida no se presenta como guardada.
10. El catálogo comienza vacío en instalaciones anteriores. Se conservan todos sus títulos y subtítulos existentes; no se copian ni cambian automáticamente.

## Qué debe respetar
- [Reglas del proyecto](../constitution.md): datos locales, operaciones consistentes, compatibilidad y módulos de código de hasta 250 líneas.
- [Subtítulos actuales](../../ftd/insertar-subtitulos.md): jerarquía, numeración, revelado y necesidad de superior válido.
- [Selección inmediata](../../ftd/seleccion-presupuesto-inmediata.md): el resaltado no espera a soltar el ratón; preserva edición, foco y teclado.
- [Disposición de pantallas](disposicion-pantallas-powercost.md): barras verticales, tema oscuro y controles operables a 960 × 620.
- Los importes, nombres, códigos, padres y vínculos de revisiones cerradas permanecen idénticos. Renombrar o borrar una plantilla no modifica ninguna copia ya insertada, abierta o cerrada.
- El catálogo de títulos no altera otros catálogos, recursos, APU, moneda, configuración ni el botón Recalcular todo.
- Se siguen abriendo los datos anteriores y guardando juntos los cambios que constituyen una operación. Una operación exclusiva del catálogo no pierde ni guarda por sorpresa un borrador de presupuesto pendiente.

## Cómo lo demuestra
Las pruebas de escritorio usarán exclusivamente una base aislada con recibo de sesión verificado. Se conservarán capturas, resultados de pruebas y mediciones de latencia, sin sembrar datos en la base real.

La prueba funcional creará y duplicará una entrada, la insertará como título en una obra y como subtítulo en otra, modificará una copia local, renombrará y eliminará la entrada del catálogo y comprobará las copias y una revisión cerrada. Guardar y reabrir recuperará los resultados. Se verificará también el flujo manual, cancelaciones, errores y un presupuesto con cambios pendientes durante una modificación del catálogo.

Para velocidad se usará la interfaz de producción en el mismo equipo: 24 muestras después del calentamiento, catálogo de 10.000 entradas y presupuesto de 4.000 partidas. Se medirá desde entrada hasta cambio del resultado o selección visible en el estado de interfaz, registrando aparte la siguiente oportunidad de pintado. Se exige percentil 95 de hasta 50 ms para filtrar y seleccionar, sin cálculos ni guardados por tecla o selección. Se demostrará que el control de rendimiento puede fallar y pasar.

## Criterios de aceptación
| Criterio | Comprobación |
| --- | --- |
| AC1 Acceso | Título y Subtítulo abren el mismo catálogo y conservan su modo y superior. Una revisión cerrada no permite insertar. |
| AC2 Búsqueda | Con entradas de prueba, ambos filtros combinados encuentran código y palabras de descripción, incluyendo acentos y mayúsculas. Vacío y sin coincidencias se distinguen. |
| AC3 Mantenimiento | Crear, duplicar, editar y eliminar confirmado persisten al reabrir; cancelar una ficha no la aplica. Códigos únicos y estables al editar. |
| AC4 Copias | Insertar en dos obras produce copias independientes. Cambiar una copia, renombrar la plantilla o eliminarla deja las otras copias y revisiones cerradas idénticas. |
| AC5 Jerarquía | Se generan título raíz y subtítulo con los códigos y padres correctos. Insertar bajo un ancestro contraído revela la nueva fila. |
| AC6 Manual y cancelación | Escribir permite completar el flujo anterior sin crear una plantilla; cancelar conserva presupuesto, selección y filtros del buscador. |
| AC7 Borrador pendiente | Con un metrado modificado sin guardar, confirmar un cambio del catálogo y cancelar el buscador conserva ese metrado pendiente; guardar después persiste ambas cosas sin pérdida. |
| AC8 Fallo y concurrencia | Un fallo o revisión de guardado desactualizada no confirma la operación ni cambia el borrador. El usuario puede cerrar y conservar su trabajo pendiente. |
| AC9 Compatibilidad | Una base anterior abre con catálogo vacío y presupuestos idénticos. Se conservan los demás catálogos y los presupuestos cerrados al guardar y reabrir. |
| AC10 Velocidad y teclado | Se cumple la medición de 50 ms con 10.000 títulos y 4.000 partidas, selección antes de soltar, flechas, Enter, Escape y foco correcto. No hay escritura ni recálculo al buscar o seleccionar. |

## Fuera de alcance
Importar o copiar bases comerciales de S10 o PowerCost, nube, colaboración entre equipos, carpetas o especialidades de títulos, plantillas con partidas o APU completos, sincronizar cambios de una plantilla con presupuestos existentes, importación automática de los títulos guardados, inserción múltiple e inserción antes de otra fila.

## Puntos a clarificar
- **suposición tomada** — Un solo catálogo por base local, disponible para todas sus obras. Base: recomendación aceptada de catálogo común.
- **suposición tomada** — El código interno es automático y no se edita en esta entrega; se permiten descripciones iguales con códigos diferentes. Base: búsqueda por código y duplicación del registro de la referencia, evitando confundir ese código con el del presupuesto.
- **suposición tomada** — Los cambios confirmados del catálogo se guardan al aplicar su ficha. Base: comportamiento del catálogo de APU ya implementado; las cancelaciones de sus fichas no guardan.
- **suposición tomada** — Se ofrece Escribir como acceso al formulario manual, separado de Nuevo en el catálogo. Base: el usuario aprobó conservar creación manual y copias independientes.
- **suposición tomada** — No se precarga una lista comercial ni se recolectan títulos existentes automáticamente. Base: no se recibió una base para importar y se deben conservar las obras tal como están.
- **pregunta abierta** — Aprobación de esta especificación y modo de ejecución: automático hasta pruebas y aplicación actualizada, o revisión por etapas.

## Clarificaciones
Se revisaron acceso, contextos de inserción, vacío, duplicación, alcance de edición y eliminación, borradores pendientes, errores y rendimiento. Los puntos ya resueltos por el usuario se incorporaron al comportamiento. Las decisiones restantes se presentan juntas como suposiciones explícitas para su aprobación. No se identificó una decisión de negocio bloqueante adicional.

## Aprobación
El «si» del usuario autoriza avanzar con el catálogo común más edición manual. Esta especificación escrita está pendiente de aprobación; no se ha modificado código de la función.

La comprobación automática de la especificación pasó: seis puntos a clarificar, todos tipados. La revisión independiente devolvió Approved, sin brechas serias para planificar. Se revisaron las suposiciones y los casos de vacío, cancelación, error, borrador pendiente y compatibilidad antes de presentar la aprobación.
