const assert = require('node:assert/strict');
const { mkdir, mkdtemp } = require('node:fs/promises');
const { join, resolve } = require('node:path');
process.env.POWERCHOST_PLAYWRIGHT_MODULE ||= resolve('.rsc/test-deps/node_modules/playwright');
const { openDesktop } = require('./desktop-smoke.cjs');
const { seedLayout } = require('./layout-fixture.cjs');

const button = (scope, name) => scope.getByRole('button', { name, exact: true });
async function box(locator) { const value = await locator.boundingBox(); assert(value, 'El área debe ser visible'); return value; }
async function withinViewport(page) {
  const extent = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth }));
  assert(extent.scroll <= extent.width + 1, 'La aplicación no debe desbordarse horizontalmente');
}

async function verifyColumn(page) {
  const navigation = page.getByRole('navigation', { name: 'Vistas de trabajo' });
  assert.equal(await navigation.getByRole('button').count(), 4, 'La navegación global debe tener cuatro opciones');
  assert.equal(await navigation.locator('[aria-current="page"]').count(), 1, 'Una vista debe quedar identificada como activa');
  const column = await box(navigation);
  const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  assert(column.x < 2 && column.width <= 50 && column.height > column.width,
    'La navegación debe ser una columna estrecha en el extremo izquierdo');
  const boxes = await Promise.all((await navigation.getByRole('button').all()).map(box));
  for (let index = 1; index < boxes.length; index++) {
    assert(Math.abs(boxes[index].x - boxes[0].x) < 2 && boxes[index].y >= boxes[index - 1].y + boxes[index - 1].height - 1,
      'Las cuatro opciones deben estar apiladas y alineadas');
  }
  assert(await navigation.getByRole('button').evaluateAll(elements =>
    elements.every(element => getComputedStyle(element).writingMode === 'vertical-rl')),
  'Las cuatro pestañas conservan el texto vertical en todas las vistas');
}

async function verifyShell(page) {
  await verifyColumn(page);
  const folders = await box(page.getByRole('heading', { name: 'Carpetas', exact: true }));
  const projects = await box(page.getByRole('table', { name: 'Obras guardadas' }));
  const subs = await box(page.getByRole('table', { name: 'Subpresupuestos de la revisión' }));
  assert(folders.x < projects.x && projects.y < subs.y, 'Carpetas a la izquierda y subpresupuestos debajo de las obras');
  await button(page, 'Carpeta vacía').click();
  await page.getByText('No hay obras en esta carpeta.', { exact: true }).waitFor();
  await button(page, 'Todas las carpetas').click();
  await button(page, 'Obra de disposición').click();
  await page.getByRole('table', { name: 'Subpresupuestos de la revisión' }).getByText('01 Infraestructura', { exact: true }).waitFor();
}

async function verifyBudget(page) {
  await button(page, 'Subpresupuesto').click();
  await verifyColumn(page);
  const toolbar = page.getByRole('toolbar', { name: 'Herramientas del presupuesto' });
  assert(await toolbar.isVisible(), 'Debe existir la barra del presupuesto con Insumos y Pie');
  await button(toolbar, 'Insumos').click();
  await page.getByRole('table', { name: 'Catálogo de insumos y precios' }).waitFor();
  await verifyColumn(page);
  await button(page, 'Volver al presupuesto').click();
  const grid = page.getByRole('table', { name: 'Partidas del presupuesto' });
  await grid.getByText('Excavación B', { exact: true }).click();
  const detail = page.getByRole('region', { name: 'Detalle de partida' });
  await detail.getByText(/01.02 · Excavación B/).waitFor();
  const apu = page.getByRole('table', { name: 'Insumos del análisis de precios unitarios' });
  assert((await box(grid)).y < (await box(apu)).y, 'El análisis debe estar debajo del presupuesto');
  const divider = page.getByRole('separator', { name: 'Ajustar altura del presupuesto y el detalle' });
  await divider.press('End');
  assert.equal(await divider.getAttribute('aria-valuenow'), '72');
  await divider.press('Home');
  assert.equal(await divider.getAttribute('aria-valuenow'), '30');
  await divider.press('ArrowDown');
  assert.equal(await divider.getAttribute('aria-valuenow'), '35');
  const insertion = await box(page.getByRole('complementary', { name: 'Inserción de filas' }));
  const order = await box(page.getByRole('complementary', { name: 'Acciones con filas' }));
  const gridBox = await box(grid);
  assert(insertion.x < gridBox.x && order.x > gridBox.x, 'Herramientas de inserción a la izquierda y orden a la derecha');
  const tabs = page.getByRole('navigation', { name: 'Subpresupuestos' });
  await button(tabs, '02 Arquitectura').click();
  await grid.getByText('Partida de arquitectura', { exact: true }).waitFor();
  assert.equal(await grid.getByText('Excavación B', { exact: true }).count(), 0);
  await detail.getByText(/Partida de arquitectura/).waitFor();
  await button(tabs, '01 Infraestructura').click();
  await button(page, 'Pie de presupuesto').click();
  await page.getByRole('heading', { name: 'Pie de presupuesto', exact: true }).waitFor();
  await verifyColumn(page);
  await button(page, 'Cerrar').click();
  await button(page, 'Pie de presupuesto').waitFor();
}

async function verifyPlanning(page) {
  await button(page, 'Fórmula polinómica').click();
  await button(page, 'Nueva fórmula').click();
  const create = page.getByRole('dialog', { name: 'Nueva fórmula' });
  await create.getByLabel('Descripción').fill('Prueba de disposición');
  await button(create, 'Aplicar').click();
  const headings = [
    page.getByRole('heading', { name: /1\. Fórmulas polinómicas/ }),
    page.getByRole('heading', { name: /2\. Agrupamiento preliminar/ }),
    page.getByRole('heading', { name: /3\. Conformación de monomios/ }),
  ];
  const positions = await Promise.all(headings.map(box));
  assert(positions[0].y < positions[1].y && positions[1].y < positions[2].y, 'La fórmula debe tener tres bloques verticales');
  await button(page, 'Subpresupuesto').click();
  const warning = page.getByRole('dialog', { name: 'Cambios de fórmula sin guardar' });
  await warning.waitFor();
  await button(warning, 'Cancelar').click();
  assert(await button(page, 'Guardar fórmulas').isEnabled(), 'Cancelar la salida conserva las fórmulas editadas');
  await button(page, 'Guardar fórmulas').click();
  await page.getByText('Fórmulas guardadas.', { exact: true }).waitFor();
  await button(page, 'Programación').click();
  const dates = button(page, 'Tiempos y fechas');
  const calendar = button(page, 'Calendario valorizado');
  assert(await dates.isVisible() && await calendar.isVisible(), 'El calendario debe poder abrirse desde la barra lateral');
  const table = page.getByRole('table', { name: 'Fechas importadas de Microsoft Project' });
  await table.waitFor();
  const tableBox = await box(table);
  const toolsBox = await box(calendar);
  assert(toolsBox.x < tableBox.x, 'Las herramientas de programación deben quedar a la izquierda');
  await calendar.click();
  await page.getByRole('heading', { name: 'Calendario valorizado', exact: true }).waitFor();
  assert.equal(await table.count(), 0, 'El calendario sustituye la tabla, sin dividir permanentemente la pantalla');
  await dates.click();
  await table.waitFor();
}

async function reachable(page, control) {
  assert(await control.isVisible(), 'La herramienta debe permanecer visible');
  await control.scrollIntoViewIfNeeded();
  const rect = await box(control);
  const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  assert(rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= viewport.width + 1 && rect.y + rect.height <= viewport.height + 1,
    'La herramienta debe poder alcanzarse dentro de la ventana');
}

async function verifySize(page, name) {
  await verifyColumn(page);
  if (name === 'Principal') {
    const folders = await box(page.getByRole('heading', { name: 'Carpetas', exact: true }));
    const works = await box(page.getByRole('table', { name: 'Obras guardadas' }));
    const subs = await box(page.getByRole('table', { name: 'Subpresupuestos de la revisión' }));
    assert(folders.x < works.x && works.y < subs.y);
    await reachable(page, button(page, 'Todas las carpetas'));
    await reachable(page, page.getByRole('combobox', { name: 'Revisión', exact: true }));
  } else if (name === 'Subpresupuesto') {
    const insertion = page.getByRole('complementary', { name: 'Inserción de filas' });
    const order = page.getByRole('complementary', { name: 'Acciones con filas' });
    for (const label of ['＋ Título', '＋ Partida', 'Editar', 'Quitar']) await reachable(page, button(insertion, label));
    for (const label of ['↑ Subir', '↓ Bajar', 'Copiar', 'Pegar']) await reachable(page, button(order, label));
    for (const label of ['Insumos', 'Pie de presupuesto', 'Recalcular todo']) await reachable(page, button(page, label));
    const grid = await box(page.getByRole('table', { name: 'Partidas del presupuesto' }));
    assert((await box(insertion)).x < grid.x && (await box(order)).x > grid.x);
    const detail = await box(page.getByRole('region', { name: 'Detalle de partida' }));
    assert(detail.y > grid.y);
    const tabs = page.getByRole('navigation', { name: 'Subpresupuestos' });
    await reachable(page, button(tabs, '02 Arquitectura'));
  } else if (name === 'Fórmula polinómica') {
    const headings = await Promise.all([/1\. Fórmulas polinómicas/, /2\. Agrupamiento preliminar/, /3\. Conformación de monomios/]
      .map(label => box(page.getByRole('heading', { name: label }))));
    assert(headings[0].y < headings[1].y && headings[1].y < headings[2].y);
    for (const label of ['Nueva fórmula', 'Quitar fórmula', 'Calcular fórmula', 'Guardar fórmulas', 'Editar fórmula', 'Insertar SubPpto']) {
      await reachable(page, button(page, label));
    }
    for (const name of [/2\. Agrupamiento/, /3\. Conformación/]) {
      await reachable(page, button(page.getByRole('region', { name }), 'Agrupar'));
    }
  } else {
    for (const label of ['Exportar a Project', 'Obtener fechas', 'Tiempos y fechas', 'Calendario valorizado']) {
      await reachable(page, button(page, label));
    }
    const tools = await box(button(page, 'Calendario valorizado'));
    const dates = await box(page.getByRole('table', { name: 'Fechas importadas de Microsoft Project' }));
    assert(tools.x < dates.x);
    await button(page, 'Calendario valorizado').click();
    await reachable(page, button(page, 'Previsualizar'));
    await reachable(page, button(page, 'Exportar calendario'));
    await button(page, 'Tiempos y fechas').click();
  }
  await withinViewport(page);
}

async function main() {
  const screen = process.env.POWERCHOST_LAYOUT_SCREEN || 'all';
  assert(['all', 'shell', 'budget', 'planning'].includes(screen), `Pantalla de prueba desconocida: ${screen}`);
  const mutant = process.env.POWERCHOST_LAYOUT_MUTANT;
  assert(!mutant || mutant === 'hidden-tools', 'Mutación de prueba desconocida');
  assert(!mutant || screen === 'all', 'El control negativo requiere comprobar todas las resoluciones');
  const output = resolve('.rsc/qa');
  await mkdir(output, { recursive: true });
  const directory = await mkdtemp(join(output, 'layout-'));
  const desktop = await openDesktop(directory);
  try {
    const { page } = desktop;
    await seedLayout(page);
    if (screen === 'all' || screen === 'shell') await verifyShell(page);
    if (screen === 'all' || screen === 'budget') await verifyBudget(page);
    if (screen === 'all' || screen === 'planning') await verifyPlanning(page);
    if (screen === 'all') {
      const before = await page.evaluate(() => window.__TAURI__.core.invoke('load_workspace'));
      await button(page, 'Principal').click();
      await page.getByRole('combobox', { name: 'Revisión', exact: true }).selectOption('layout-closed');
      await button(page, 'Subpresupuesto').click();
      assert(await button(page, '＋ Título').isDisabled());
      assert(await button(page, '＋ Partida').isDisabled());
      await page.getByRole('table', { name: 'Partidas del presupuesto' }).getByText('Excavación A', { exact: true }).waitFor();
      await button(page, 'Principal').click();
      await page.getByRole('combobox', { name: 'Revisión', exact: true }).selectOption('layout-budget');
      await page.reload();
      await button(page, 'Subpresupuesto').click();
      await page.getByRole('table', { name: 'Partidas del presupuesto' }).getByText('Excavación A', { exact: true }).waitFor();
      const after = await page.evaluate(() => window.__TAURI__.core.invoke('load_workspace'));
      assert.deepEqual(after, before, 'Navegar y reabrir conserva los datos y la revisión guardada');
      for (const size of [{ width: 1920, height: 1080 }, { width: 960, height: 620 }]) {
        await page.setViewportSize(size);
        if (mutant === 'hidden-tools' && size.width === 960) {
          await page.addStyleTag({ content: '@media(max-width:960px){.insertion-bar{visibility:hidden!important}}' });
        }
        let navigationBox;
        for (const name of ['Subpresupuesto', 'Fórmula polinómica', 'Programación', 'Principal']) {
          await button(page, name).click();
          await verifySize(page, name);
          const current = await box(page.getByRole('navigation', { name: 'Vistas de trabajo' }));
          if (navigationBox) for (const key of ['x', 'y', 'width', 'height']) {
            assert(Math.abs(navigationBox[key] - current[key]) < 1, 'La franja izquierda conserva su posición y tamaño entre vistas');
          }
          navigationBox = current;
          await page.screenshot({ path: join(directory, `${name.replaceAll(' ', '-')}-${size.width}.png`) });
        }
      }
    }
    console.log(`Disposición ${screen} comprobada en Tauri/SQLite. Evidencia: ${directory}`);
  } finally { await desktop.close(); }
}

module.exports = { verifyShell, verifyBudget, verifyPlanning };
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
