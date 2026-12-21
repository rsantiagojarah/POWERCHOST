---
title: Fórmula polinómica
status: alcance solicitado
---
# Fórmula polinómica

## Qué permite
En una obra guardada, crear, editar código y descripción, seleccionar y quitar fórmulas o subpresupuestos. Elegir el alcance en una lista con importes, selección masiva y restauración. Agrupar índices unificados (IU), conformar monomios, ordenarlos y editar símbolos. Guardar y reabrir. Imprimir los dos informes y exportar a Excel.

## Resultado esperado
- AC1. Árbol con fórmulas y alcance por revisión. Una selección vacía nueva no amplía el alcance. Preservar la interpretación histórica de listas vacías.
- AC2. Jerarquía de representante e hijos. El acumulado incluye la incidencia del representante y sus hijos. En los ejemplos comunicados de 0503, 16.393 + 0.369 + 0.089 + 0.008 + 0.032 da 16.891 y 4.539 + 0.160 + 1.331 + 1.004 + 0.325 da 7.359.
- AC3. Un IU único representa 100% del monomio. Comprobar los factores de 20.799%, 9.653% y 4.404% en una distribución de prueba. Para IU 39 único, factor 1.000 incluso en la vista previa sin símbolo.
- AC4. Encabezado de proyecto, fecha de costo, alcance, agrupamiento, detalle por IU y expresión K simbólica coherentes entre cálculo, vista previa y libro.
- AC5. En la copia 0522, Agrupar pone 34 bajo 29 si se selecciona 29 primero. Desagrupar devuelve 34 a raíz. Tomar valor de 29 y Sumar valor a 34 invierte la jerarquía. Acumulado 0.984%, factor 0.010. Subir mueve también el grupo preliminar. Combinar monomios 0.010 y 0.170 da 0.180 y participaciones de 5.56% y 94.44%.
- AC6. Un símbolo vacío se ve como `???` en la edición y en blanco en los informes. K omite términos sin símbolo y avisa si está incompleta. En el caso parcial solo queda `K = 0.180*(Gr/G0)`.

## Qué respeta
Mantener los tres bloques, revisiones, guardado con control de versión, catálogo y motor decimal. Trabajar en copia aislada sin cambiar el pie en curso. Sin commit ni despliegue.

## Cómo se comprueba
Pruebas reproducibles de importes, cobertura y redondeo, relectura de Excel, edición y reapertura. Revisar errores ante datos incompletos y operaciones canceladas.

## Fuera de alcance
Normas, umbrales de color, valores históricos de IU y equivalencia de operaciones cuya semántica no se observó. No calcular K numérico sin series. Los datos de 0503 son observaciones del usuario, no un archivo importado.
