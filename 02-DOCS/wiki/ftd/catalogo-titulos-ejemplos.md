---
author: Ronald Jara
branch: main
status: done
---
# Títulos y subtítulos de ejemplo

## Intent
El usuario solicita datos de ejemplo porque el catálogo nuevo está vacío. Crear descripciones habituales de construcción para reutilizarlas como títulos y subtítulos.

## Scope
Agregar 18 entradas al catálogo común: seis títulos generales y doce descripciones de subtítulos. Se usa el guardado propio del catálogo, sin modificar presupuestos ni sus cambios pendientes. No cambiar el código de la aplicación ni importar bases comerciales.

## Checklist
- [x] Comprobar la base y el catálogo de la aplicación abierta.
- [x] Crear ejemplos con códigos únicos y conservar entradas que ya existan.
- [x] Comprobar que el buscador los muestra y que quedaron guardados.

## Evidence
Aplicación release observada abierta, PID 7784, título PowerChost. El comando del catálogo guarda solamente sus entradas y la revisión; las obras son copias independientes.

La ventana mostraba Base local SQLite y Guardar deshabilitado. Se cerró normalmente, se comprobó su salida y se respaldó SQLite antes de cargar los ejemplos. Base activa: %LOCALAPPDATA%/pe.powerchost.presupuestos/powerchost.sqlite3. Había una entrada existente: OBRAS PRELIMINARES, código 00001; se conserva.

Se añadieron 18 descripciones con identificadores nuevos y códigos 00002–00019, en una transacción que modifica solo project_catalogs y workspace_version. Comparación de las otras 14 tablas y del resto de los catálogos: idénticas antes y después. Revisión 8→9. Respaldo y resultado local: .rsc/qa/titulos-ejemplo-20261212-224715/.

Títulos generales: OBRAS PROVISIONALES Y TRABAJOS PRELIMINARES; MOVIMIENTO DE TIERRAS; OBRAS DE CONCRETO SIMPLE; OBRAS DE CONCRETO ARMADO; ARQUITECTURA Y ACABADOS; INSTALACIONES SANITARIAS.

Subtítulos de ejemplo: OBRAS PROVISIONALES; TRABAJOS PRELIMINARES; EXCAVACIONES; RELLENOS Y COMPACTACION; CIMIENTOS CORRIDOS; SOBRECIMIENTOS; COLUMNAS; VIGAS Y LOSAS; MUROS Y TABIQUERIA; REVOQUES Y ENLUCIDOS; SISTEMA DE AGUA FRIA; SISTEMA DE DESAGUE.

Aplicación reabierta. Buscador de títulos observado con las 19 entradas, incluido el registro previo; se deja abierto para revisión. Son descripciones del catálogo común, disponibles tanto al insertar título como subtítulo. No se insertaron nodos en las obras ni se cambió el código del producto.

## Next
Entrega completa: elegir un ejemplo en el buscador abierto o cerrar la ventana para continuar trabajando.
