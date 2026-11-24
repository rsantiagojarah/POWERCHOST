async function findUnit(page, form, code, query = code) {
  await form.getByRole('button', { name: 'Buscar unidad', exact: true }).click();
  const picker = page.getByRole('dialog', { name: 'Unidades', exact: true });
  await picker.getByLabel('Código', { exact: true }).fill(query);
  const entry = picker.getByRole('table', { name: 'Unidades disponibles', exact: true })
    .getByRole('cell', { name: code, exact: true });
  await entry.waitFor();
  return { picker, entry };
}

module.exports = { findUnit };
