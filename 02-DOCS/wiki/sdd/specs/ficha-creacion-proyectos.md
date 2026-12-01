---
title: Ficha de creación y edición de proyectos
status: approved
timestamp: 2026-12-01
branch: main
---

# Ficha de creación y edición de proyectos

## Problema y por qué

La ficha actual pide nombre, cliente, ubicación y carpeta. Parte de la configuración de costos se define después en la revisión. El usuario quiere ingresar los datos del proyecto en un solo paso y reutilizar sus clientes y ubicaciones registrados.

## Objetivos

Crear y editar una obra con los campos de la ficha de PowerCost 4.00, dos buscadores de catálogo y un calendario para la fecha de costos. La revisión inicial recibe los valores elegidos que afectan el presupuesto.

## Usuarios y contexto

Quien crea una obra nueva o actualiza sus datos desde **Obras**. Los catálogos se pueden consultar y mantener mientras se completa la ficha.

## Qué podrá hacer el usuario

Abrir **Nueva obra** o **Editar obra**, completar la ficha, elegir un cliente y una ubicación o registrarlos desde sus respectivos buscadores, y confirmar o cancelar. Se conserva el selector de carpeta que PowerChost ya ofrece.

## Qué resultado obtiene

La ficha confirma los datos elegidos y permite consultarlos tras guardar y reabrir la obra. Las cuatro capturas de PowerCost 4.00 compartidas por el usuario son la referencia funcional.

| Opción de la ficha | Resultado visible |
| --- | --- |
| Código | Muestra **(Auto)** durante el alta y un código único al guardar. En edición muestra el código asignado. |
| Nombre del proyecto | Campo obligatorio con espacio para nombres largos y botón para convertir el texto a mayúsculas. |
| Cliente | Abre **Clientes registrados** para elegir o administrar un cliente. |
| Ubicación | Abre el buscador de ubicaciones. Permite seleccionar la opción sin ubicación. |
| Localidad | Texto opcional para indicar el lugar específico dentro de la ubicación elegida. |
| Costo a | Fecha local de costos. Abre un calendario con navegación por mes y acceso a **Hoy**. |
| Jornada laboral | Horas de trabajo que recibe la revisión inicial. Propone 8 horas. |
| Grupo para análisis | Campo para identificar el grupo de análisis de la obra. Un valor en blanco usa el nombre automático vigente. |
| Moneda | Selector de moneda. Propone soles. El botón contiguo abre el catálogo para seleccionar, agregar, editar o eliminar monedas. |
| Presupuesto por administración directa | Aplica el IGV de la revisión a los precios base de los insumos. El pie muestra el impuesto incluido en los insumos. |
| Membrete | Dos textos opcionales, izquierdo y derecho, para el encabezado. |
| Ítems correlativos | Marcada al crear, como en la captura. Continúa la secuencia de los códigos de nivel raíz entre subpresupuestos. Cada título mantiene su propia secuencia de subítems. |
| Carpeta | Conserva la ubicación de la obra en el árbol de PowerChost. |

## Comportamiento

- **Clientes registrados.** Lista con columnas **Código** y **Nombre**, filtros separados y opción **Utilizar búsqueda avanzada**. Permite **Nuevo**, **Editar datos**, **Eliminar**, **Aceptar** y **Cancelar**. Aceptar devuelve el cliente elegido a la ficha.
- **Ubicaciones.** Lista con columnas **Código**, **Distrito**, **Provincia** y **Departamento**. Cada columna tiene su filtro. Permite **Nueva ubicación**, **Editar datos**, **Eliminar**, **Aceptar** y **Cancelar**. La lista inicial usa el UBIGEO oficial, el código que identifica departamentos, provincias y distritos del Perú. [Catálogo del INEI](https://www.datosabiertos.gob.pe/dataset/ubigeos-c%C3%B3digos-de-ubicaci%C3%B3n-geogr%C3%A1fica-instituto-nacional-de-estad%C3%ADstica-e-inform%C3%A1tica-inei)
- **Monedas.** Lista con filtros de **Símbolo** y **Descripción**. Las monedas nuevas se muestran en la ficha y en las revisiones. Las monedas referenciadas conservan su identificador y símbolo.
- **Fecha de costos.** Abre el calendario en la fecha seleccionada. **Hoy** vuelve a la fecha local actual. La fecha se conserva como día de calendario al guardar y reabrir.
- **Guardado.** La ficha muestra errores de nombre o jornada antes de aceptar. Las altas o ediciones que se cancelen dentro de un buscador dejan el formulario principal listo para continuar. Si una entrada de catálogo se usa en una obra, se protege su eliminación y se indica el motivo.

## Qué debe respetar

- Los presupuestos guardados se pueden seguir abriendo con sus datos de cliente y ubicación anteriores. Las revisiones cerradas conservan sus importes, códigos de partida y vínculos.
- La ficha conserva las reglas de carpeta y copia de obra de PowerChost. Una copia recibe su propio código automático.
- La moneda elegida identifica los importes del presupuesto. Se aplican las reglas de cálculo y redondeo del proyecto.
- La ficha y sus buscadores son operables con teclado. Aceptar aplica la selección y cancelar devuelve el foco a la ficha.

## Cómo lo demuestra

Crear una obra de prueba con los dos catálogos, una fecha distinta de hoy, jornada de 7.5 horas, dólares y dos membretes. Guardar y reabrir. Consultar los valores de la ficha y la revisión inicial. Probar aparte la edición de una obra anterior, los dos modos de numeración y la regla de administración directa indicada por el usuario.

## Criterios de aceptación

| Caso | Resultado verificable |
| --- | --- |
| Alta y reapertura | Se asigna un código único. Reabrir recupera cliente, ubicación, localidad, fecha, grupo, moneda, jornada, los dos membretes y las casillas. |
| Clientes | Buscar por código o nombre, crear y editar un cliente, elegirlo y volver a la ficha. Cancelar conserva la selección previa. Una entrada libre de referencias puede eliminarse. |
| Nombre y monedas | El botón convierte el nombre a mayúsculas. Agregar una moneda por símbolo y descripción, seleccionarla y reabrir la obra recupera la moneda registrada. |
| Ubicaciones | Filtrar por código, distrito, provincia y departamento. Elegir un distrito entre homónimos. Probar alta, edición y eliminación de una ubicación local. |
| Fecha | Seleccionar un día del mes siguiente, guardar y reabrir. **Hoy** selecciona el día actual sin desplazarlo por zona horaria. |
| Valores de presupuesto | La revisión inicial usa la moneda y la jornada elegidas. Las dos opciones de numeración se comprueban con dos subpresupuestos y una revisión cerrada de control. |
| Administración directa | Con precio base S/ 100.00 y tasa de 18 %, el precio calculado es S/ 118.00. El pie conserva ese importe con un solo cargo de IGV. |
| Compatibilidad | Abrir y editar una obra creada con la versión anterior. Guardar, reabrir y verificar su identificación, clientes y ubicaciones anteriores, precios, APU y revisiones. |

## Qué pasa si no lo construimos

La creación de obras exige volver a escribir clientes y ubicaciones y completar la configuración en otra pantalla. La fecha de costos y las opciones del proyecto quedan fuera de la ficha.

## La alternativa más barata

Agregar campos de texto a **Nueva obra**. Permite registrar datos individuales, pero no ofrece catálogos reutilizables ni las preferencias del presupuesto visibles en PowerCost.

## Fuera de alcance

- Los campos propios de la ficha **Editar subpresupuesto**, que forman un flujo distinto.
- La actualización en línea del catálogo geográfico.

## Puntos a clarificar

- **suposición tomada** — Las obras nuevas proponen la fecha local del día, 8 horas, soles y la numeración correlativa marcada. La captura muestra esos valores en la ficha de alta.
- **suposición tomada** — El grupo escrito funciona como nombre visible del grupo de la obra. La identidad del grupo permanece estable para preservar los vínculos existentes.
- **suposición tomada** — Los catálogos empiezan con ubicaciones oficiales y se pueden mantener localmente. Una ficha en uso conserva su referencia. Las obras anteriores conservan su texto de cliente y ubicación.
- **suposición tomada** — Los símbolos de monedas nuevas son únicos para identificar los presupuestos con los que se puede intercambiar precios.
- **suposición tomada** — Administración directa propone 18 % en una revisión nueva. El pie permite cambiar la tasa de la revisión y el costo de los insumos se calcula con esa tasa. Se conserva el precio base para edición e importación. [Tasa general publicada por SUNAT](https://orientacion.sunat.gob.pe/3053-concepto-tasa-y-operaciones-gravadas-igv-empresas)
- **suposición tomada** — La numeración correlativa asigna los nuevos códigos raíz a continuación del mayor código numérico de la revisión. Conserva los códigos de partidas previamente guardadas.

## Aprobación

El usuario aprobó el alcance y el modo automático para implementar y probar la ficha. Confirmó las reglas de administración directa e ítems correlativos. También confirmó las acciones de mayúsculas y catálogo de monedas, con `modeda.JPG` como referencia para el catálogo.
