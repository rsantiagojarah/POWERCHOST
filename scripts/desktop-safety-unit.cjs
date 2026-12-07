const assert = require('node:assert/strict');
const { mkdir, mkdtemp, writeFile } = require('node:fs/promises');
const { join, resolve } = require('node:path');
const { randomUUID } = require('node:crypto');
const { readFile } = require('node:fs/promises');
const { runInNewContext } = require('node:vm');
const { setTimeout: delay } = require('node:timers/promises');
const { testExecutable, verifyTestSession, waitForTestSession } = require('./desktop-session.cjs');

async function main() {
  for (const executable of ['target/release/powerchost.exe', 'powerchost.exe']) {
    assert.throws(() => testExecutable(executable), /ejecutable de depuración/);
  }
  assert.equal(testExecutable('target/debug/powerchost.exe'), resolve('target/debug/powerchost.exe'));
  if (process.platform === 'win32') assert.equal(testExecutable('TARGET/DEBUG/POWERCHOST.EXE'), resolve('TARGET/DEBUG/POWERCHOST.EXE'));
  const root = resolve('.rsc/qa');
  await mkdir(root, { recursive: true });
  const directory = await mkdtemp(join(root, 'session-safety-'));
  const session = randomUUID();
  await assert.rejects(verifyTestSession(directory, session), /No se acreditó/);
  await writeFile(join(directory, '.powerchost-test-session'), randomUUID());
  await assert.rejects(verifyTestSession(directory, session), /no corresponde/);
  await writeFile(join(directory, '.powerchost-test-session'), session);
  await verifyTestSession(directory, session);
  const next = randomUUID();
  const startup = delay(35).then(() => writeFile(join(directory, '.powerchost-test-session'), next));
  await waitForTestSession(directory, next, () => true);
  await startup;
  let observations = 0;
  await assert.rejects(waitForTestSession(directory, next, () => ++observations === 1), /terminó antes/);
  await assert.rejects(waitForTestSession(directory, next, () => {
    const until = performance.now() + 4;
    while (performance.now() < until) { /* Simula una observación que tarda más que el plazo. */ }
    return true;
  }, 1), /plazo/);
  const moduleDouble = { exports: {} };
  runInNewContext(await readFile(resolve('scripts/desktop-session.cjs'), 'utf8'), {
    module: moduleDouble, process, performance, setTimeout, clearTimeout,
    require: id => id === 'node:fs/promises' ? { readFile: () => new Promise(() => {}) } : require(id),
  });
  const blocked = moduleDouble.exports.waitForTestSession(directory, next, () => true, 20);
  const bounded = await Promise.race([
    blocked.then(() => 'aceptado', error => /plazo/.test(error.message) ? 'rechazado' : 'otro error'),
    delay(100).then(() => 'pendiente'),
  ]);
  assert.equal(bounded, 'rechazado', 'Una lectura bloqueada debe rechazar por plazo sin esperar al disco');
  await assert.rejects(waitForTestSession(directory, randomUUID(), () => true, 0), /plazo/);
  await assert.rejects(waitForTestSession(directory, next, () => false), /terminó antes/);
  console.log('Funciones del probador: rutas permitidas/prohibidas y recibos ausentes/antiguos/válidos comprobados sin lanzar aplicaciones.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
