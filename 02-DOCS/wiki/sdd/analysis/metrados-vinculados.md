# Decisiones de integración

Se mantiene el motor de Metrados para el cálculo y la interfaz de detalle. La aplicación principal controla los presupuestos y su guardado. Las ventanas se comunican por canales privados de un proceso secundario. No necesitan abrir una segunda base de presupuestos ni intercambiar libros de Excel.

La clave de sesión delimita la obra y la revisión. Se valida la identidad de la partida y su unidad antes de aplicar un cambio. El código visible puede repetirse o cambiar. Cada partida guarda un desarrollo con niveles relativos para conservarlo si cambia de capítulo. Un desarrollo incompleto aporta una cantidad pendiente. La cantidad anterior se mantiene separada como respaldo.

El catálogo de acero se almacena por separado del catálogo de la aplicación independiente. La integración con AutoCAD utiliza el mecanismo del programa original. Las pruebas aisladas no se registran en el servicio de AutoCAD. Se mantiene la organización de los módulos heredados del programa de metrados, incluidos archivos de más de 250 líneas. Las comprobaciones de tamaño del repositorio cubren las carpetas preexistentes de PowerChost.
