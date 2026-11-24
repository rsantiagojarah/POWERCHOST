---
type: spec
title: Códigos y grupos de análisis en PowerChost
slug: codigos-y-grupos-apu
status: approved
date: 2026-11-24
---

# Códigos y grupos de análisis en PowerChost

## Problema y objetivo

Quien prepara un presupuesto necesita distinguir el análisis de precios unitarios (APU) de una partida, volver a encontrarlo por su código y reutilizarlo en otras partidas. Los vínculos y duplicados actuales cubren el trabajo dentro de la revisión. Para reutilizar análisis de otra obra, el buscador debe hacer visible el origen y reconocer la copia que ya usa el presupuesto.

El flujo actual permite preparar el análisis manualmente. Repetir esa preparación para cada partida obliga a verificar y mantener varias composiciones. Incorporar solo los códigos facilitaría la búsqueda y dejaría ese trabajo manual al traer análisis de otra obra.

## Qué puede hacer

- Buscar análisis por grupo, código automático, código propio o descripción desde **Insertar partida** y **Vincular análisis**.
- Dar de alta un análisis en el grupo de la obra, editar su código propio opcional y buscarlo de nuevo aunque haya cancelado la inserción de la partida.
- Seleccionar un análisis de otra obra disponible en el buscador y traerlo al presupuesto. Puede usarlo para insertar una partida o vincular una que ya existe.
- Duplicar un análisis para hacer cambios independientes. Puede copiar una obra completa y trabajar con su propio grupo de análisis.

## Qué resultado obtiene

| Operación | Comportamiento requerido |
| --- | --- |
| **Nuevo** | La ficha muestra el grupo de destino y el código automático pendiente. Al aceptar, el nuevo análisis queda guardado, recibe un código numérico visible y aparece seleccionado. Cancelar el buscador conserva el alta y evita insertar una fila. |
| **Editar Datos** | El usuario puede cambiar el código propio. El código automático queda fijo y se puede usar para volver a encontrar el análisis. |
| **Insertar o vincular un análisis de la revisión activa** | La partida usa ese análisis. Otras partidas de la revisión pueden compartirlo. Al vincular, la partida conserva su descripción y metrado, y el recálculo sigue las reglas vigentes. |
| **Seleccionar un análisis externo por primera vez** | La revisión activa recibe una copia en el grupo de su obra. La copia conserva la unidad, el rendimiento y la composición. Una partida recién insertada toma la descripción del análisis y admite un metrado pendiente. |
| **Volver a seleccionar el mismo análisis externo** | La revisión activa reutiliza la copia local, también si cambia la partida o elige **Insertar** después de **Vincular**. Si editó esa copia o cambió el origen, la selección conserva los cambios de la copia local. |
| **Duplicar** | La ficha parte de la descripción y unidad seleccionadas. Al aceptar se guarda un análisis independiente, con un código automático propio, la misma composición y el mismo rendimiento inicial. |
| **Copiar una obra** | La nueva obra recibe su propio grupo y códigos de análisis. Si dos partidas compartían un APU en el origen, ambas apuntan a su equivalente dentro de la copia. |

## Qué debe respetar

- Cada obra muestra un grupo con el formato **Gr. Ppto N**. Sus revisiones comparten ese grupo. Cada revisión conserva su propia composición y sus precios. Una revisión cerrada queda disponible para consulta.
- El código numérico es estable y distingue análisis distintos dentro del espacio de trabajo. Un mismo análisis heredado por otra revisión puede conservar el código. El buscador identifica de qué revisión procede cada resultado cuando la coincidencia se muestra más de una vez.
- Al aceptar la ficha de **Nuevo** o **Duplicar**, se guarda esa operación. Si hay cambios de presupuesto pendientes, siguen pendientes hasta **Guardar**. Al cancelar la ficha, se descartan sus cambios.
- Al usar un APU de otra obra, el presupuesto aplica sus propios precios de insumos. El buscador puede mostrar una vista previa del origen. Una vez incorporado, los precios faltantes de destino mantienen el estado pendiente.
- La actualización de PowerChost asigna códigos y grupos a los datos existentes conservando vínculos, metrados, precios y revisiones. Reabrir un presupuesto conserva los códigos asignados. Si una operación falla, el usuario puede reintentar sin generar dos altas para la misma confirmación.
- Se conserva la interfaz propia con el presupuesto arriba y el APU abajo. [Paridad funcional acordada](paridad-funcional-powercost.md)

## Cómo se comprueba

1. Vincular un APU de otra obra en dos partidas y después insertarlo directamente. Las tres filas usan el mismo código local. Las dos partidas vinculadas conservan su descripción y metrado. Registrar código y grupo de origen y destino.
2. Duplicar el análisis externo. Verificar que la copia recibe otro código. Editar su descripción y código propio y comprobar que ambos análisis anteriores conservan sus datos.
3. Crear un APU, aceptar la ficha, cancelar el buscador y reabrirlo. El presupuesto conserva el número de filas. Cerrar y reabrir PowerChost y buscar el alta por código. Repetir cancelando la ficha y comprobar que esa segunda alta no existe.
4. Copiar una obra con un APU compartido y abrir una revisión nueva de la obra original. La copia tiene grupo distinto y conserva los vínculos compartidos. La revisión nueva comparte el grupo de su obra. Editar el APU en ella y comprobar que la revisión cerrada conserva composición, código y precios.
5. Abrir una base de una versión anterior y comparar códigos, vínculos e importes antes y después de cerrar y reabrir. Confirmar dos operaciones de alta simultáneas y verificar que los análisis aceptados tienen códigos distintos y que los conflictos informan cómo reintentar.

## Decisiones aprobadas y alcance

- El grupo identifica a la obra. La composición y los precios pertenecen a cada revisión para conservar los presupuestos cerrados. PowerCost se observó con una revisión activa de cada copia.
- PowerChost reutiliza una copia local por análisis de origen en cada revisión. La copia local conserva sus cambios. La prueba de PowerCost cubrió la repetición con el mismo origen y sin editarlo entre selecciones.
- Los códigos siguen la numeración de PowerChost. La secuencia de una instalación de PowerCost sirve como evidencia del flujo observado.
- **Decisión diferida.** La administración de catálogos generales propios como **Colegios**, las reglas para importar sus precios y la búsqueda avanzada tendrán pruebas y alcance propios. El flujo de esta entrega se comprueba con análisis de otras obras guardadas en PowerChost.

## Referencia

La prueba de la obra 0459 registró el código local reutilizado **44198**, el duplicado **44199** y el alta **44200**. [Códigos y grupos observados en PowerCost](../../powercost-codigos-grupos.md)

El usuario aprobó el diseño y su implementación con tres agentes el 24 de noviembre de 2026.
