const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const { join, resolve } = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');

function testExecutable(requested = process.env.POWERCHOST_TEST_EXECUTABLE) {
  const executable = resolve(requested || 'target/debug/powerchost.exe');
  const expected = resolve('target/debug/powerchost.exe');
  const normalized = value => process.platform === 'win32' ? value.toLowerCase() : value;
  assert.equal(normalized(executable), normalized(expected),
    'Las pruebas requieren el ejecutable de depuración: la versión de producción no admite directorios de prueba.');
  return executable;
}

async function verifyTestSession(directory, session) {
  assert(typeof session === 'string' && session.length > 0, 'Falta el identificador de la sesión de prueba');
  let receipt;
  try { receipt = await readFile(join(directory, '.powerchost-test-session'), 'utf8'); }
  catch (cause) { throw new Error('No se acreditó el directorio aislado de la aplicación de prueba.', { cause }); }
  assert.equal(receipt, session, 'El recibo no corresponde a esta sesión de prueba aislada.');
}

async function waitForTestSession(directory, session, isRunning, timeout = 8000) {
  assert(Number.isFinite(timeout) && timeout >= 0, 'El plazo de la sesión debe ser finito y no negativo.');
  const deadline = performance.now() + timeout;
  const expired = new Error('Se agotó el plazo para acreditar la sesión de prueba.');
  let timer;
  const expiration = new Promise((_, reject) => { timer = setTimeout(() => reject(expired), timeout); });
  const observation = (async () => {
    let lastError;
    while (true) {
      assert(isRunning(), 'La aplicación terminó antes de acreditar la sesión de prueba.');
      if (lastError && performance.now() >= deadline) throw expired;
      try { await verifyTestSession(directory, session); lastError = undefined; }
      catch (error) { lastError = error; }
      assert(isRunning(), 'La aplicación terminó antes de acreditar la sesión de prueba.');
      const remaining = deadline - performance.now();
      if (remaining <= 0) throw expired;
      if (!lastError) return;
      await delay(Math.min(25, remaining));
    }
  })();
  try { await Promise.race([observation, expiration]); }
  finally { clearTimeout(timer); }
}

module.exports = { testExecutable, verifyTestSession, waitForTestSession };
