---
type: verification
title: Verificación de las cuatro pantallas de PowerChost
timestamp: 2026-12-06
topic: sdd
slug: disposicion-pantallas-powercost
status: pass
---

# Verificación de la disposición

PASS para la distribución autorizada mediante «implementalo asi». Se siguieron la [especificación](../specs/disposicion-pantallas-powercost.md) y el [plan](../plans/disposicion-pantallas-powercost.md). Se trabajó en main sin incorporar los cambios previos de AGENTS.md, .rsc.json o el registro de arranque local.

## Resultado observable

| Criterio | Evidencia |
| --- | --- |
| AC1 | Cuatro opciones con nombres visibles/accesibles Principal, Subpresupuesto, Fórmula polinómica y Programación. Alineación vertical, columna a la izquierda y una opción activa comprobadas. |
| AC2 | Carpetas a la izquierda, obras arriba y subpresupuestos debajo. Filtrado vacío, selección y administración de revisiones comprobados. |
| AC3, AC4 | Partidas arriba y detalle asociado abajo; divisor por teclado, herramientas a ambos lados, Insumos/Pie con retorno y pestañas inferiores comprobados. |
| AC5 | Tres bloques verticales de fórmula; crear/guardar y cancelar salida con cambios pendientes comprobados. Los cálculos existentes de fórmula conservan los resultados de regresión. |
| AC6 | Herramientas de programación a la izquierda, tabla principal y alternancia con calendario comprobadas. Al volver se conservan sus opciones/estado. |
| AC7, AC8 | Advertencias, recálculo, protección de revisión cerrada y comparación de workspace antes/después de navegar/reabrir. Regresiones conservan importes y persistencia. |
| AC9 | Cada vista se recorrió a 1920 × 1080 y 960 × 620. Se comprobaron posiciones, herramientas visibles/alcanzables y ausencia de desbordamiento global, además de tomar capturas. |

El último recorrido corresponde a `.rsc/qa/layout-Bh2fsf`. Las capturas son evidencia local con datos de prueba. El recorrido anterior con recibo está en `.rsc/qa/layout-3pAtds`; los mensajes de regresión se guardaron en `.rsc/qa/final-desktop-verification.log`.

## Comandos ejecutados

| Control | Resultado |
| --- | --- |
| `cargo fmt --all --check`, formato de Rust | PASS |
| `cargo test --release --workspace --locked`, pruebas de motor, persistencia, reportes y soporte de prueba | PASS; una prueba opcional de Microsoft Project de escritorio figura ignorada según su configuración existente |
| `npm --prefix ui run check`, tipos de interfaz | PASS |
| `npm run check:lines`, límite de longitud | PASS; 162 archivos dentro de 250 líneas |
| `npm run build:app`, compilación de producción sin instalador | PASS |
| `npm audit --omit=dev --audit-level=high`, auditoría de producción | PASS; cero vulnerabilidades |
| `node scripts/desktop-safety-unit.cjs`, rutas y recibos | PASS; sin lanzar aplicaciones |
| `node scripts/layout-smoke.cjs`, disposición y navegación con SQLite/Tauri | PASS |
| Smoke desktop, APU/copia/unidades, ficha, importación, reemplazo, catálogo y cierre | PASS con ejecutable de depuración y bases aisladas |
| `git diff --check`, espacios y formato del diff | PASS |

Los controles negativos rechazaron el modo inexistente, la combinación de mutación con un modo parcial y las herramientas ocultas a 960. El test de lectura bloqueada primero falló por seguir pendiente y después rechazó por plazo. Las pruebas Rust primero reprodujeron el uso del directorio incorrecto y el recibo ausente, y después pasaron.

## Incidencia y recuperación

Una prueba sobre un release anterior ignoró el directorio de datos de prueba y añadió una obra y cuatro insumos a la base habitual. Se detuvo esa ejecución. Tras copiar la base, se retiraron solo esos identificadores, sus reservas de numeración y el recibo interno. Se verificó que no estaban compartidos con presupuestos anteriores. La comparación de las 16 tablas restantes con la copia filtrada confirmó los datos y numeración previos; integridad y claves externas válidas. Solo avanzó el contador interno de guardado, que queda en 4.

La copia está en `.rsc/qa/database-before-test-cleanup.sqlite3`. Los informes privados locales están junto a ella en `database-cleanup-inspection.json` y `database-cleanup-verification.json`. No forman parte del código versionado.

Ahora producción rechaza un directorio de prueba antes de abrir datos y depuración emite un recibo único. El probador requiere dicho recibo antes de ejecutar fixtures. Sus pruebas negativas no lanzan producción.

## Entrega y límites

Ejecutable local: `target/release/powerchost.exe`. SHA-256: `B02E04ACE1AA3B1AA6B6F207E46E44847C72CB5B3A4B9C14B26DA5D568BF8C78`.

No se repitió el intercambio real con Microsoft Project, ni se creó instalador. La API de Project y las reglas de cálculo permanecen iguales; se probaron la nueva distribución y los controles disponibles. No se añade ninguna de las funciones ausentes de PowerCost.

Para volver al diseño previo, recuperar únicamente los archivos de esta función desde el commit base `df97d9f6228153956880f5f026ea590ad7c0ff91` y recompilar. No recuperar ni sustituir bases de datos, AGENTS.md o configuración local como parte de ese cambio de diseño.
