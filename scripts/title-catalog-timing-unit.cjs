const assert = require('node:assert/strict');
const test = require('node:test');
const { completeCatalogSample } = require('./title-catalog-timing.cjs');

test('a loading mutation with obsolete results cannot complete a filtering sample', () => {
  const record = { kind: 'filter', start: 0, expected: { count: 2, codes: ['00002', '00011'] } };
  const frame = () => assert.fail('No solicitar pintado de resultados obsoletos');
  completeCatalogSample(record, { count: 10000, codes: ['00001', '00002'] }, () => 7, frame);
  assert.equal(record.ms, undefined);
  completeCatalogSample(record, { count: 2, codes: ['00002', '00099'] }, () => 8, frame);
  assert.equal(record.ms, undefined);
  let callback;
  let time = 151;
  completeCatalogSample(record, { count: 2, codes: ['00002', '00011'] }, () => time, fn => { callback = fn; });
  assert.equal(record.ms, 151);
  assert.equal(record.frameMs, undefined);
  time = 170;
  callback();
  assert.equal(record.frameMs, 170);
});

test('selection completion requires its code, records frame separately and keeps the first sample', () => {
  const record = { kind: 'select', start: 5, value: '00002' };
  let callback;
  let time = 9;
  completeCatalogSample(record, { selectedCode: '00001' }, () => time, fn => { callback = fn; });
  assert.equal(record.ms, undefined);
  completeCatalogSample(record, { selectedCode: '00002' }, () => time, fn => { callback = fn; });
  assert.equal(record.ms, 4);
  time = 25;
  callback();
  assert.equal(record.frameMs, 20);
  completeCatalogSample(record, { selectedCode: '00002' }, () => 200, () => assert.fail('Muestra duplicada'));
  assert.equal(record.ms, 4);
});
