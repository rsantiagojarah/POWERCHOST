---
author: rj
branch: main
status: done
---

# Sugerencias de índice unificado en la ficha del insumo

## Intent

Al escribir en **Índice unificado**, la ficha debe ayudar a encontrar el código y mostrar qué elemento representa. La [captura del usuario](indice-unificado-sugerencias-referencia.png) muestra que hoy escribir `95` deja el campo sin nombre ni resultados.

## Scope

- Filtrar mientras se escribe por código o nombre, sin distinguir mayúsculas ni tildes.
- Mostrar código y nombre en una lista breve bajo el campo. Seleccionar una sugerencia coloca el código en el formulario.
- Si el código escrito coincide con una entrada, mostrar su nombre aunque el usuario no abra el buscador.
- Permitir selección con ratón y teclado. Conservar el botón **Buscar índice unificado** y las reglas de índices propios y heredados.
- El nombre escrito sin seleccionar una sugerencia no se guarda como código. La ficha explica cómo elegirlo.
- Fuera de alcance: cambios a la relación INEI, a la base de datos o al buscador completo.

## Checklist

- [x] Una prueba de escritorio falla con el formulario actual: `95` no revela el nombre y `pintura` no ofrece coincidencias.
- [x] El campo ofrece resultados por código y nombre y permite seleccionarlos con ratón y teclado; la prueba pasa.
- [x] El código exacto revela su nombre, y un nombre sin seleccionar muestra un error útil al intentar guardar.
- [x] El buscador completo, los índices antiguos y el guardado siguen funcionando; tipos, build y pruebas afectadas pasan.
- [x] `rsc risk` y la revisión correspondiente no dejan hallazgos abiertos.

## Evidence

- Prueba roja: con el ejecutable anterior, `95` no reveló el nombre; la prueba falló esperando el rótulo. El caso adicional de `0` con índice propio `00` seleccionó `01`, antes de corregir el orden.
- Prueba verde: `node scripts/unified-index-smoke.cjs` pasó con el ejecutable compilado. Verificó `95`, búsqueda por `pintura` y `petroleo`, selección con ratón y Enter, prioridad del código `00`, Tab/Escape, rechazo de un nombre sin seleccionar, buscador completo, guardado SQLite e índices heredados numéricos y `ANT`.
- `node scripts/insert-resource-actions-smoke.cjs` pasó en la ficha de insumo abierta desde el APU.
- `node --test scripts/unified-indices-unit.mjs`: seis pruebas pasaron. `npm --prefix ui run check`, `npm run check:lines`, `git diff --check` y `npx tauri build --debug --no-bundle` pasaron. No hay escáner de seguridad configurado en `package.json`.
- [Captura de la ficha con código y nombre](indice-unificado-sugerencias-implementado.png). La vista muestra `95 · Equipamiento permanente de obra`.
- `npx @ericrisco/rsc risk`: nivel 1. La revisión final de corrección terminó con cero hallazgos abiertos. Sus casos de índice antiguo, Tab/Escape y código `00` se agregaron a la prueba de escritorio.

## Next

Entregar el ejecutable actualizado y probarlo con un insumo de la obra que elija el usuario.
