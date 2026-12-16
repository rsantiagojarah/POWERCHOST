# Revisión final de subpartidas

Base: `38d9df1`. Alcance: cambios locales de subpartidas, migración SQLite y aplicación de escritorio. Riesgo 2 por modificación de esquema.

- Corrección: el revisor reprodujo errores de unidad, códigos propios y precio con metrado pendiente. Se corrigieron y se verificaron con pruebas de escritorio o unitarias. Continúa la limitación registrada de precisión por debajo de 10⁻²⁸ en el tipo decimal público usado por fórmulas.
- Seguridad e integridad: se corrigieron la posibilidad de cerrar o importar una revisión cuyo consolidado excede el rango, el selector y el registro masivo con trabajo cuadrático, y la unidad incorrecta mostrada al seleccionar una partida. La revisión final no dejó hallazgos abiertos.
- Pruebas: se reforzaron las aserciones del precio unitario, rechazo de revisión cerrada, factor y costos tras intercambio, pares de índice e importe y cantidad cero. Pruebas dirigidas y recorridos de escritorio pasaron.

La migración se probó además en una copia de la base real: 16 tablas existentes idénticas, integridad correcta y cero errores de claves. La base original no se modificó. La integración permanece pendiente de aprobación humana por la regla de riesgo 2 del proyecto.
