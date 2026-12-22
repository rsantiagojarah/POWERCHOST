import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const modes = ['start', 'request', 'edit', 'boundary', 'compact', 'end', 'turn'];
const legacy = mode => `node "$((git rev-parse --show-toplevel).Trim())/.rsc/session-memory-adapter.mjs" codex ${mode}`;
const optimized = mode => '$rscHookRoot=(git rev-parse --show-toplevel).Trim(); ' +
  'if (Test-Path -LiteralPath "$rscHookRoot/scripts/rsc-git-runtime.cjs") { ' +
  `node --require "$rscHookRoot/scripts/rsc-git-runtime.cjs" "$rscHookRoot/.rsc/session-memory-adapter.mjs" codex ${mode} ` +
  `} else { node "$rscHookRoot/.rsc/session-memory-adapter.mjs" codex ${mode} }`;

export function optimizeHooks(original) {
  const config = structuredClone(original);
  let changed = 0;
  for (const groups of Object.values(config.hooks || {})) for (const group of groups) for (const hook of group.hooks || []) {
    const command = hook.commandWindows;
    if (!command?.includes('/.rsc/session-memory-adapter.mjs')) continue;
    const mode = modes.find(value => command === legacy(value) || command === optimized(value));
    if (!mode) throw Error('Comando de memoria personalizado; no se modifica automáticamente.');
    // Con compilaciones simultáneas, el inicio de PowerShell y Git puede superar
    // los 5 s originales incluso con la precarga. Respetar límites personalizados.
    const extend = mode !== 'end' && hook.timeout === 5;
    if (command === optimized(mode) && !extend) continue;
    hook.commandWindows = optimized(mode);
    if (extend) hook.timeout = 15;
    changed++;
  }
  return { config, changed };
}

async function main() {
  const file = resolve('.codex/hooks.json');
  const before = await readFile(file, 'utf8');
  const { config, changed } = optimizeHooks(JSON.parse(before));
  if (!process.argv.includes('--apply')) { console.log(JSON.stringify({ compatible: true, hooksToOptimize: changed })); return; }
  if (!changed) { console.log('Los hooks de memoria ya están optimizados.'); return; }
  const directory = resolve('.rsc/backups/git-runtime');
  await mkdir(directory, { recursive: true });
  const backup = join(directory, `${createHash('sha256').update(before).digest('hex')}.json`);
  await copyFile(file, backup);
  await writeFile(file, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify({ changed, backup, file }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}
