async function changeDecimal(page, label, value) {
  await page.getByRole('button', { name: label, exact: true }).dblclick();
  const field = page.getByRole('textbox', { name: label, exact: true });
  await field.fill(value);
  await field.press('Enter');
}

module.exports = { changeDecimal };
