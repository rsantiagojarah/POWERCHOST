import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawn, execFileSync } from 'node:child_process';
import { optimizeHooks } from './install-rsc-git-runtime.mjs';

const source = JSON.parse(readFileSync('.codex/hooks.json', 'utf8'));
const optimized = optimizeHooks(source).config;
const commands = {
  baseline: 'node "$((git rev-parse --show-toplevel).Trim())/.rsc/session-memory-adapter.mjs" codex turn',
  optimized: optimized.hooks.Stop.flatMap(group => group.hooks)
    .find(hook => hook.commandWindows?.includes('/.rsc/session-memory-adapter.mjs') && hook.commandWindows.includes('codex turn')).commandWindows,
};
const evidence = mkdtempSync(join(tmpdir(), 'powerchost-hook-latency-'));
const fixtures = [];
for (let index = 0; index < 3; index++) {
  const cwd = join(evidence, `repo-${index}`);
  mkdirSync(join(cwd, '.rsc'), { recursive: true });
  mkdirSync(join(cwd, 'scripts'));
  for (const file of ['session-memory-core.mjs', 'session-memory-adapter.mjs']) {
    copyFileSync(join('.rsc', file), join(cwd, '.rsc', file));
  }
  copyFileSync('scripts/rsc-git-runtime.cjs', join(cwd, 'scripts/rsc-git-runtime.cjs'));
  writeFileSync(join(cwd, '.gitignore'), '.rsc/\n');
  writeFileSync(join(cwd, '.rsc.json'), '{"version":1,"memory":{"compactionHint":false}}');
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', windowsHide: true, stdio: ['ignore','pipe','pipe'] }).trim();
  git('init', '-b', 'main');
  git('config', 'user.name', 'Prueba de hooks');
  git('config', 'user.email', 'fixture@example.invalid');
  git('add', '.');
  git('commit', '-m', 'Base aislada');
  const baseline = git('rev-parse', 'HEAD');
  const session = `latency-${index}`;
  const input = JSON.stringify({ session_id: session, cwd });
  execFileSync(process.execPath, ['.rsc/session-memory-adapter.mjs', 'codex', 'start'], { cwd, input, windowsHide: true });
  writeFileSync(join(cwd, 'trabajo.txt'), 'registrar este cambio');
  git('add', 'trabajo.txt');
  git('commit', '-m', 'Trabajo de sesión');
  fixtures.push({ cwd, session, input, baseline, head: git('rev-parse', 'HEAD') });
}

async function run(fixture, command, mode, round) {
  const start = performance.now();
  const marker = round * 2 + (mode === 'optimized' ? 2 : 1);
  const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], {
    cwd: fixture.cwd, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'],
  });
  let stdout = '', stderr = '';
  child.stdout.on('data', data => { stdout += data; });
  child.stderr.on('data', data => { stderr += data; });
  child.stdin.end(JSON.stringify({ ...JSON.parse(fixture.input), tool_calls: marker }));
  const code = await new Promise((done, fail) => { child.once('error', fail); child.once('close', done); });
  const ms = Math.round(performance.now() - start);
  assert.equal(code, 0, stderr);
  JSON.parse(stdout);
  const record = JSON.parse(readFileSync(join(fixture.cwd, '.rsc/memory/sessions', `codex--${fixture.session}.json`), 'utf8'));
  assert.equal(record.toolCalls, marker, 'El diario debe registrar la invocación medida, no una anterior');
  assert.equal(record.target, 'codex');
  assert.equal(record.head, fixture.head);
  assert.equal(record.baselineHead, fixture.baseline);
  assert.deepEqual(record.commits, [fixture.head]);
  assert.deepEqual(record.files, ['trabajo.txt']);
  return { mode, round, ms, cwd: fixture.cwd };
}

const records = [];
for (let round = 0; round < 3; round++) {
  for (const mode of round % 2 ? ['optimized', 'baseline'] : ['baseline', 'optimized']) {
    records.push(...await Promise.all(fixtures.map((fixture, index) => run(fixture,
      process.argv.includes('--mutate-noop') && mode === 'optimized' && index === 0 ? "Write-Output '{}'" : commands[mode], mode, round))));
  }
}
function summary(mode) {
  const values = records.filter(record => record.mode === mode).map(record => record.ms).sort((a,b) => a-b);
  return { samples: values.length, medianMs: values[Math.floor(values.length/2)], maxMs: values.at(-1) };
}
const report = { evidence, concurrentSessions: 3, baseline: summary('baseline'), optimized: summary('optimized') };
writeFileSync(join(evidence, 'latency.json'), JSON.stringify({ report, records }, null, 2));
console.log(JSON.stringify(report));
assert(report.optimized.maxMs < 5000, 'Cada hook optimizado debe escribir su registro antes de 5 s');
assert(report.optimized.medianMs < report.baseline.medianMs, 'La precarga debe mejorar la mediana frente al mismo hook sin ella');
