---
author: Ronald Jara
branch: main
status: done
---
# Cablear el harness también para Cursor

## Intención
El usuario trabaja en Cursor. El harness estaba instalado solo para Codex. Se añadió Cursor como segundo asistente, sin quitar Codex.

## Alcance
Añadir el destino `cursor` con rsc 4.2.8: reglas en `.cursor/`, hooks de Cursor y declaración en `.rsc.json`. Conservar la instalación de Codex. No cambiar el código de PowerChost. No migrar de Codex a Cursor. La precarga de Git para hooks de Codex queda fuera: Cursor usa comandos relativos y no la necesita.

## Checklist
- [x] Ver en seco qué escribiría `sync --target cursor`, sin tocar Codex.
- [x] Ejecutar `npx @ericrisco/rsc@4.2.8 sync --target cursor`.
- [x] Comprobar `.rsc.json` con `codex` y `cursor`, reglas de Cursor, hooks de Cursor, y que `.codex` sigue instalado.
- [x] Ejecutar `doctor --target cursor` y `doctor --target codex`.
- [x] Medir riesgo del cambio y revisar si el nivel lo pide.

## Evidencia
`npx @ericrisco/rsc@4.2.8 sync --target cursor --dry-run` listó 33 skills y rutas bajo `.cursor/`. No listó `.codex/`.

`npx @ericrisco/rsc@4.2.8 sync --target cursor` terminó con código 0. `.rsc.json` declara `targets`: `codex`, `cursor`. `.cursor/` contiene `hooks.json`, `rules/`, `agents/` y `commands/`. `.cursor/rules/rsc-suggest.mdc` tiene `alwaysApply: true`. `.codex/hooks.json` conserva las 7 precargas `rsc-git-runtime.cjs`.

`doctor --target cursor`: Harness health healthy, hookWired true, 33 skills, missing vacío. `doctor --target codex`: healthy, hookWired true.

`node .rsc/session-memory-adapter.mjs cursor start` terminó con código 0 y devolvió `additional_context`.

`npx @ericrisco/rsc@4.2.8 risk`: tier 1, classes default y docs. Revisión independiente r1: 0 findings, APPROVE. Consolidate: reported 0, unique 0. Ledger: nothing to record. Informe: `.rsc/qa/harness-cursor-review-r1.md`.

No se ejecutó la compilación ni la suite de PowerChost: no cambió código, motor ni dependencias.

## Next
Recargar Cursor para que lea las reglas y los hooks nuevos. El commit de este cableado queda en `chore/harness-cursor`.
