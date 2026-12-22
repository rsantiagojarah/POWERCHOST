import assert from 'node:assert/strict';
import { optimizeHooks } from './install-rsc-git-runtime.mjs';
const events = [['SessionStart', 'start'], ['UserPromptSubmit', 'request'], ['PostToolUse', 'edit'],
  ['Boundary', 'boundary'], ['PreCompact', 'compact'], ['SessionEnd', 'end'], ['Stop', 'turn']];
const source = { hooks: Object.fromEntries(events.map(([event, mode]) => [event, [{ matcher: 'fixture', hooks: [{
  type: 'command', command: `node "$(git rev-parse --show-toplevel)/.rsc/session-memory-adapter.mjs" codex ${mode}`,
  commandWindows: `node "$((git rev-parse --show-toplevel).Trim())/.rsc/session-memory-adapter.mjs" codex ${mode}`,
  timeout: mode === 'end' ? 3 : 5, additionalContextLimit: 1400,
}] }]])) };
source.hooks.SessionStart[0].hooks.push({ type: 'command', command: 'node otro-control.mjs', timeout: 10 });
const before = structuredClone(source);
const { config, changed } = optimizeHooks(source);
assert.equal(changed, 7, 'Todas las ejecuciones ejercitan la instalación, independientemente de la configuración local');
assert.deepEqual(source, before, 'No mutar la configuración de entrada');
assert.equal(optimizeHooks(config).changed, 0, 'Instalación idempotente');
for (const event of Object.keys(source.hooks)) {
  for (let group = 0; group < source.hooks[event].length; group++) {
    const original = source.hooks[event][group];
    const optimized = config.hooks[event][group];
    for (let hook = 0; hook < original.hooks.length; hook++) {
      const old = original.hooks[hook];
      const next = optimized.hooks[hook];
      const memory = old.commandWindows?.includes('/.rsc/session-memory-adapter.mjs');
      assert.equal(next.timeout, memory && old.timeout === 5 ? 15 : old.timeout,
        'Ampliar solo los eventos de memoria de 5 segundos');
      assert.equal(next.command, old.command, 'Conservar el comando de otros sistemas');
      if (!old.commandWindows?.includes('/.rsc/session-memory-adapter.mjs')) assert.deepEqual(next, old);
      else {
        assert(next.commandWindows.includes('/scripts/rsc-git-runtime.cjs'));
        assert(next.commandWindows.includes('else { node'), 'Otra rama sin precarga sigue funcionando');
        assert(next.commandWindows.includes(`codex ${old.commandWindows.match(/codex ([a-z]+)/)[1]}`), 'Conservar el evento');
      }
    }
  }
}
assert.throws(() => optimizeHooks({ hooks: { Stop: [{ hooks: [{ commandWindows: 'node /custom/.rsc/session-memory-adapter.mjs codex turn' }] }] } }), /personalizado/);
assert.throws(() => optimizeHooks({ hooks: { Stop: [{ hooks: [{ commandWindows:
  "Write-Output '{}'; # /scripts/rsc-git-runtime.cjs /.rsc/session-memory-adapter.mjs codex turn else { node" }] }] } }), /personalizado/,
  'Una mención en un comentario no demuestra que el comando ejecute la precarga');
const previous = structuredClone(config);
previous.hooks.PostToolUse[0].hooks[0].timeout = 5;
previous.hooks.Stop[0].hooks[0].timeout = 27;
const upgraded = optimizeHooks(previous);
assert.equal(upgraded.changed, 1, 'Una instalación con precarga también migra el límite antiguo');
assert.equal(upgraded.config.hooks.PostToolUse[0].hooks[0].timeout, 15);
assert.equal(upgraded.config.hooks.Stop[0].hooks[0].timeout, 27, 'Conservar tiempos personalizados');
console.log(JSON.stringify({ checked: 'preservación de hooks, tiempos, eventos e idempotencia', changed }));
