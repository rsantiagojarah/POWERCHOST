const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { mkdtemp } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { openDesktop } = require('./desktop-smoke.cjs');

function requestClose(pid) {
  const command = `Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class WindowCloseTest { [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l); }'; $p = Get-Process -Id ${pid}; [WindowCloseTest]::PostMessage($p.MainWindowHandle, 16, [IntPtr]::Zero, [IntPtr]::Zero)`;
  assert.match(execFileSync('powershell.exe', ['-NoProfile', '-Command', command], { encoding: 'utf8' }), /True/);
}

async function main() {
  const directory = await mkdtemp(join(tmpdir(), 'powerchost-close-'));
  const desktop = await openDesktop(directory);
  const { page } = desktop;
  try {
    await page.getByRole('button', { name: 'Nueva obra', exact: true }).first().click();
    const form = page.getByRole('dialog', { name: 'Nueva obra', exact: true });
    await form.getByLabel('Nombre de la obra', { exact: true }).fill('Obra sin guardar');
    await form.getByRole('button', { name: 'Aplicar', exact: true }).click();
    await page.getByText('Cambios sin guardar', { exact: true }).waitFor();
    requestClose(desktop.pid);
    const warning = page.getByRole('dialog', { name: 'Cambios sin guardar', exact: true });
    await warning.waitFor();
    await warning.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await page.getByText('Cambios sin guardar', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await page.getByText('Cambios guardados en SQLite.', { exact: true }).waitFor();
    requestClose(desktop.pid);
    await page.waitForEvent('close');
    console.log('Cierre cancelado conserva el borrador; cierre tras guardar termina la aplicación.');
  } finally {
    await desktop.close();
  }
  const reopened = await openDesktop(directory);
  try {
    await reopened.page.getByRole('button', { name: 'Fórmula polinómica', exact: true }).click();
    const create = reopened.page.getByRole('button', { name: 'Nueva fórmula', exact: true });
    await create.waitFor({ state: 'visible' });
    await create.click();
    const editor = reopened.page.getByRole('dialog', { name: 'Nueva fórmula' });
    await editor.getByLabel('Descripción').fill('Prueba de cierre');
    await editor.getByRole('button', { name: 'Aplicar' }).click();
    await reopened.page.getByText('Cambios de fórmula sin guardar', { exact: true }).waitFor();
    requestClose(reopened.pid);
    const warning = reopened.page.getByRole('dialog', { name: 'Cambios sin guardar', exact: true });
    await warning.waitFor();
    const closing = reopened.page.waitForEvent('close');
    await warning.getByRole('button', { name: 'Cerrar sin guardar', exact: true }).click();
    await closing;
    console.log('Los cambios de fórmula muestran aviso y permiten cerrar sin guardarlos.');
  } finally {
    await reopened.close();
  }
}

module.exports = { requestClose };
if (require.main === module) main().catch((error) => { console.error(error); process.exitCode = 1; });
