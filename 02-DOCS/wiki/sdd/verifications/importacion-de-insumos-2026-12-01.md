# Verificación de las importaciones de PowerChost

La compilación para Windows integra la importación de precios desde otra revisión y la importación de insumos y precios desde Excel.

| Comprobación | Resultado |
| --- | --- |
| Lógica de los tres modos | Seis pruebas verifican selección, cero registrado, altas, coincidencias ambiguas, filas repetidas y aplicación sin cambios parciales. |
| Motor y almacenamiento | 76 pruebas pasaron en los módulos Rust. La prueba opcional con Microsoft Project quedó omitida. |
| Lectura de Excel | Se verificaron libros reales `.xls` y `.xlsx`. En cada uno se leyeron tres filas y se reportó la fila 5 como inválida. La regresión de `.xlsx` verifica una celda fuera de las columnas A a E. |
| Recorrido de escritorio | `scripts/resource-import-smoke.cjs` comprobó los tres modos desde otro presupuesto, la diferenciación de revisiones con el mismo nombre, cancelación, recálculo, guardado y reapertura en SQLite temporal. |
| Selector de Windows | El mismo recorrido pasó con `POWERCHOST_NATIVE_IMPORT=1` al abrir `insumos.xlsx` e `insumos.xls` por el selector real, en dos bases temporales. En modo **Todos**, cada libro actualizó Arena de prueba a S/ 55.00, agregó Peón nuevo con S/ 0.00 y agregó Equipo nuevo con precio pendiente. La vista previa reportó el tipo inválido de la fila 5 y la prueba comprobó la reapertura con los datos guardados. |

La revisión detectó y corrigió tres casos. Las filas sin Índice Unificado ahora se rechazan cuando pueden apuntar a un insumo existente y a un alta del mismo archivo. El lector de `.xlsx` deja fuera las columnas posteriores a la E al preparar cada fila. El selector distingue revisiones con el mismo nombre mediante su posición en la obra.
