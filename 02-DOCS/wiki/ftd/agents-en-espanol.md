---
author: Ronald Jara
branch: main
status: done
---
# AGENTS.md en español

## Intent
El archivo `AGENTS.md`, que Cursor muestra e inyecta en cada sesión, está en inglés. La persona quiere leerlo en español.

## Scope
Traducir la prosa de `AGENTS.md`. Se conservan los marcadores `rsc-suggest`, las rutas, los comandos y los identificadores de skills. Quedan fuera los nombres de archivos de código y la copia del paquete en `.rsc/skills/suggest/SKILL.md`.

## Checklist
- [x] Traducir `AGENTS.md` y comprobar que la prosa quedó en español.
- [x] Enlazar esta nota desde `02-DOCS/wiki/index.md`.
- [x] Registrar el nivel de riesgo de rsc.

## Evidence
Una búsqueda de prosa inglesa en `AGENTS.md` solo dejó el marcador `<branch>` y el comando `rsc main unlock`. `npx @ericrisco/rsc risk` respondió `tier 0`, clase `docs`, sin revisor. Los controles de compilación y pruebas no se ejecutaron: el cambio es solo texto.

## Next
Si una actualización del arnés vuelve a escribir `AGENTS.md` en inglés, repetir esta traducción. La copia del paquete en `.rsc/skills/suggest/SKILL.md` sigue en inglés.
