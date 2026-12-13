function completeCatalogSample(record, view, now, frame) {
  if (!record || record.ms !== undefined) return;
  if (record.kind === 'select') {
    if (view.selectedCode !== record.value) return;
  } else {
    const expected = record.expected;
    if (view.count !== expected.count || view.codes.length === 0 ||
      view.codes.some((code, index) => code !== expected.codes[index])) return;
  }
  record.ms = now() - record.start;
  frame(() => { record.frameMs = now() - record.start; });
}
module.exports = { completeCatalogSample };
