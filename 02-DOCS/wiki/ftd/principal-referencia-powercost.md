---
author: Ronald Jara
branch: main
status: done
---
# Pantalla principal según la referencia de PowerCost

## Intención
Acercar la disposición de la pantalla Principal a la captura proporcionada el 10 de diciembre, conservando el tema oscuro solicitado expresamente por el usuario.

## Alcance
Fondo oscuro, navegación de texto vertical, árbol de carpetas, proyectos arriba y subpresupuestos abajo. La franja izquierda conserva anchura, posición y orientación en Principal, Subpresupuesto, Fórmula polinómica, Programación, Insumos y Pie. Solo cambia el área de trabajo derecha. Barras locales para las acciones existentes, búsqueda de obras y resumen con importes del motor. Se conservan el guardado, los datos y las revisiones. No se añaden botones sin función ni se replica la marca de PowerCost.

## Dirección visual
Modo Operate. La referencia del usuario determina la composición; su corrección explícita determina el tema oscuro: grises oscuros, encabezados contrastados y selección azul. Se conserva Segoe UI de Windows. La pregunta principal es «¿qué obra y subpresupuesto voy a abrir?». El elemento propio es la relación entre obra, revisión y subpresupuestos reales. Se hereda la referencia explícita, sin sortear una dirección alternativa.

## Lista de comprobación
- [x] Implementar el formato y conservar las acciones existentes.
- [x] Comprobar navegación, búsqueda, edición, cálculo mostrado y datos al reabrir en SQLite aislado.
- [x] Revisar capturas en 1920, 1440 y 960 píxeles, con controles accesibles.
- [x] Compilar y ejecutar los controles del proyecto y una revisión independiente.

## Evidencia
- `scripts/principal-smoke.cjs`: PASS en `.rsc/qa/principal-5JC6ES`. Dos obras, importes PEN 130.00 y USD 260.00 calculados por el motor, búsqueda por nombre y código visible 0001, carpeta vacía, apertura, cancelación de edición/copia, revisión cerrada y reapertura sin modificar la base guardada.
- `scripts/layout-smoke.cjs`: PASS en `.rsc/qa/layout-0FadbM`. Cuatro vistas a 1920 y 960 píxeles, además de Insumos y Pie. Compara posición y tamaño de la franja entre vistas y exige texto vertical y ancho máximo de 50 píxeles. La prueba nueva observó primero RED en Subpresupuesto con la franja anterior de 108 píxeles; después observó GREEN con la franja compartida de 44 píxeles.
- `scripts/project-form-smoke.cjs`: PASS; creación y edición de ficha, primer APU, impuestos, numeración y reapertura.
- `cargo fmt --all --check`, `cargo test --offline --release --workspace --locked`, tipos TypeScript y límite de 250 líneas: PASS. La prueba de integración que exige Microsoft Project abierto permanece omitida por su condición existente.
- Lint de diseño: 0 FAIL y 0 WARN. Inspector del DOM y estilos capturados desde Tauri, a 1920, 1440 y 960 píxeles: 0 FAIL. Se conserva el aviso de panel vacío porque la referencia exige áreas de trabajo estables y la prueba contiene solo dos obras; no se inventan obras para rellenarlas. No se añade un formato móvil: el mínimo de la aplicación de escritorio es 960 píxeles.
- Revisión independiente: APPROVE / ship, sin hallazgos materiales pendientes. Se corrigieron dos defectos encontrados y reproducidos: búsqueda por código formateado y conservación de importes anteriores al cambiar de obra con un recálculo pendiente. En Tauri aislado se verificó PEN 130.00 anterior, cambio de obra conservando la advertencia y PEN 260.00 solo después de F5. La ampliación de la franja compartida también recibió APPROVE / ship tras revisar las ocho capturas de las cuatro vistas.
- Todas las pruebas de escritorio usaron el ejecutable de depuración y directorios SQLite con recibo de aislamiento. La compilación de producción no se usa para sembrar datos de prueba.
- `npm run build:app` con dependencias Rust locales: PASS. Ejecutable de producción compilado y abierto con la base local habitual. El servidor de desarrollo utilizado en las pruebas se detuvo después del arranque.

## Siguiente
Revisar la disposición en la aplicación abierta. El usuario puede cambiar entre Principal, Subpresupuesto, Fórmula polinómica y Programación conservando la misma franja izquierda.
