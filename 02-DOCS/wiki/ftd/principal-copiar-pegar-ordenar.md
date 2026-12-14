---
author: Ronald Jara
branch: main
status: done
---
# Copiar, cortar, pegar y ordenar desde Principal

## Intención
Implementar los botones marcados en la captura: Copiar/Cortar/Pegar en Proyectos y Subir/Bajar/Copiar/Pegar en Subpresupuestos, manteniendo el diseño oscuro y los laterales derechos.

## Alcance
Portapapeles interno que conserva su contenido al navegar. Copiar no modifica datos; pegar crea una copia con nombre disponible e identidades nuevas. Cortar prepara una obra para moverla al pegar en la carpeta elegida, sin eliminarla al cortar. Pegar subpresupuestos copia jerarquía, metrados y APU independientes; conserva precios existentes del destino e incorpora solo los faltantes de la misma moneda. Se rechaza el pegado entre monedas diferentes. Subir/Bajar intercambia posiciones sin alterar partidas, cantidades o APU. Revisiones cerradas: copiar permitido; pegar y reordenar bloqueados. Operaciones inmediatas y reversibles; nombres editables con Editar datos. Guardado mediante el flujo existente.

## Comprobación
- [x] AC1: Copiar y cortar no ensucian ni guardan el espacio de trabajo. Pegar obra duplica datos con identidades nuevas; cortar/pegar conserva identidades y revisiones al mover de carpeta.
- [x] AC2: Copiar/pegar subpresupuesto conserva contenido y jerarquía, clona APU una vez por referencia y no altera el origen ni precios existentes. Maneja referencias ausentes y monedas incompatibles sin cambios parciales.
- [x] AC3: Subir/Bajar conserva selección e identidades y respeta extremos y revisiones cerradas. Pegados repetidos producen identidades y nombres disponibles.
- [x] AC4: Probar interfaz, navegación, guardado y reapertura en SQLite aislado; verificar barras derechas, tamaños y rendimiento de Copiar/Cortar.
- [x] AC5: Tipos, compilación, controles y revisión independiente; actualizar ejecutable tras cierre seguro del programa.

## Evidencia
Base `2b9540b`. Proyectos tenía Copiar obra como duplicación inmediata con formulario; no había portapapeles, cortar, pegar ni controles de orden/copia para subpresupuestos. Se reutilizó la clonación y numeración existentes. App está en el límite de 250 líneas; la interfaz y las operaciones nuevas van en módulos propios. Los cambios pendientes .rsc.json/AGENTS.md son anteriores y quedaron fuera de esta función. No se modificó la base real durante las pruebas.

Las pruebas unitarias observaron cuatro fallos de las operaciones antes de implementarlas y luego cinco casos correctos. Cubren identidades de obra, revisiones, nodos, metrados y componentes, nombres disponibles, independencia del origen, asociación de un APU compartido dentro de la copia, precios existentes/faltantes, cortes sin recrear revisiones cerradas, referencias y moneda inválidas, numeración consecutiva sin colisiones y movimientos protegidos. Un control adicional falló al alterar códigos personalizados del origen; se corrigió para renumerar solo cuando el destino usa numeración consecutiva.

Interfaz y persistencia pasaron en `.rsc/qa/project-transfers-WSrRy4/`: copiar/cortar sin marcar cambios, cero comandos al copiar, portapapeles al navegar, pegar obra en otra carpeta, moverla conservando IDs y revisiones, copiar/ordenar subpresupuesto, selección estable, protección de revisión cerrada y espacio de trabajo idéntico al reabrir. Principal y su distribución pasaron en `.rsc/qa/principal-bPIzl0/` y `.rsc/qa/principal-distribucion-7jYVX2/`. Se adaptaron dos helpers de regresión al flujo Copiar→Pegar→Editar datos, manteniendo sus comprobaciones de integridad.

La comprobación adicional de geometría detectó que la barra inferior necesitaba desplazamiento a 960×620. Se ajustó la altura mínima de su panel y la regla adaptable de Principal, además del espacio de sus controles. `.rsc/qa/project-transfers-xXqxCs/` pasó a 1920×1080 y 960×620: ninguna barra requiere desplazamiento interno y todos sus botones quedan dentro de la ventana. Tipos y compilación de interfaz: correctos; 215 archivos de código dentro de 250 líneas. Riesgo observado tier 1, un revisor. El usuario confirmó que guardó y cerró para actualizar.

La regresión completa del APU pasó en `%TEMP%/powerchost-apu-ji8x45/`, incluida copia de obra con varias revisiones, asignación de códigos nuevos, independencia de precios y edición de unidades al reabrir. Principal y distribución finales: `.rsc/qa/principal-427n9w/` y `.rsc/qa/principal-distribucion-YIUOgK/`. npm audit de producción: cero vulnerabilidades. No cambió Rust, almacenamiento ni dependencias; no se repitió la suite Rust.

Revisiónr1: dos should-fix, consolidados y CONFIRMED por dos verificadores independientes. Se rechazaban tarde las referencias de cliente/ubicación desaparecidas entre Copiar y Pegar; ahora se validan antes de mutar y no queda una copia imposible de guardar. La numeración correlativa rellenaba huecos previos; ahora reutiliza nextCode de la creación existente y continúa desde el máximo (05,06,07→08,09). Los dos casos fallaron en las unidades antes de la corrección y pasaron después. Se conservan códigos personalizados si el destino no usa numeración consecutiva.

Ronda final:7 unidades de transferencias,7 de numeración y4 de movimiento correctas. `.rsc/qa/project-transfers-d0UlQd/` pasó el recorrido de escritorio ampliado, incluidos cliente y ubicación retirados realmente del catálogo, rechazo antes de marcar cambios y datos guardados idénticos. Un intento inicial del fixture conservaba el catálogo por la compatibilidad de archivos antiguos; se corrigió solo el fixture usando su marca de catálogo moderno y una comprobación explícita de ausencia. Revisiónr2: cero hallazgos abiertos; el revisor repitió las reproducciones y el guardado de códigos/orden al reabrir. Informes `.rsc/qa/principal-transferencias-review-r1.md`, `principal-transferencias-review-r2.md` y `principal-transferencias-verificaciones.md`; rondas registradas en el ledger.

Entrega: cierre confirmado por el usuario y ausencia de proceso de producción comprobada antes de compilar. Respaldo consistente de SQLite y ejecutable anterior en `.rsc/qa/principal-transferencias-entrega-20261214-111822/`. Compilación final optimizada `npm run build:app`, CARGO_NET_OFFLINE=true, salida0; bundle index-DWRsQNw3.js. Se abrió el ejecutable final, PID12216, títuloPowerChost, ventana válida y Responding=True. Las pruebas usaron únicamente bases aisladas y la entrega no agregó ni modificó obras de la base real.

## Siguiente
Entrega completa en main, código registrado en `986c087`, y aplicación actualizada abierta. SHA256 del ejecutable: `FB5CD3FD7968751707EB0DBA08E9D486EA507D7B65DD5B1E504BFD3275401E62`. Comprobar las opciones nuevas a la derecha de Proyectos y Subpresupuestos.
