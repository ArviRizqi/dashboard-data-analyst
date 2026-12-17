import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';

test('pratinjau tidak menulis; penerbitan memerlukan kunci admin meski API lama baca-saja', async (t) => {
  const example = mongoose.model('DashboardExample');
  const create = t.mock.method(example, 'create', async () => ({ id: 'example-id' }));
  let databaseOnline = false;
  const server = createApp({
    readOnly: true, adminKey: 'test-secret', databaseReady: () => databaseOnline,
  }).listen(0);
  t.after(() => server.close());
  const url = 'http://127.0.0.1:' + server.address().port + '/api/examples';
  const input = {
    model: 'restoran',
    sheets: {
      menu: [{ id: 100, harga: 900 }],
      pesanan: [{ total: '50', outlet: 'A', tanggal: '2026-12-01' }, { total: 25, outlet: 'A', tanggal: '2026-12-02' }, { total: '' }],
    },
  };
  const post = (path, body, key) => fetch(url + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(key && { Authorization: 'Bearer ' + key }) },
    body: JSON.stringify(body),
  });

  assert.equal(await post('/preview', input).then((res) => res.status), 403);
  assert.equal(await fetch(url + '/admin-access').then((res) => res.status), 403);
  assert.equal(await fetch(url + '/admin-access', {
    headers: { Authorization: 'Bearer test-secret' },
  }).then((res) => res.status), 200);
  const preview = await post('/preview', input, 'test-secret');
  assert.equal(preview.status, 200);
  assert.equal(preview.headers.get('cache-control'), 'no-store');
  const result = await preview.json();
  assert.equal(result.total, 75);
  assert.equal(result.valid, 2);
  assert.deepEqual(result.ranking, [['A', 75]]);
  assert.deepEqual(result.trend, [['2026-12', 75]]);
  assert.equal(result.sheet, 'pesanan');
  const counts = await post('/preview', {
    model: 'umum', sheets: { data: [{ order_id: 900, kategori: 'A' }, { order_id: 901, kategori: 'A' }] },
  }, 'test-secret').then((res) => res.json());
  assert.equal(counts.mapping.value, null);
  assert.deepEqual(counts.ranking, [['A', 2]]);
  assert.equal(await post('', { ...input, name: 'Contoh' }).then((res) => res.status), 403);
  assert.equal(await fetch(url).then((res) => res.status), 503);
  assert.equal(await post('', { ...input, name: 'Contoh' }, 'test-secret').then((res) => res.status), 503);
  assert.equal(create.mock.callCount(), 0);

  databaseOnline = true;
  const publish = await post('', { ...input, name: 'Contoh' }, 'test-secret');
  assert.equal(publish.status, 201);
  assert.equal(create.mock.callCount(), 1);
  const [document] = create.mock.calls[0].arguments;
  assert.deepEqual(document.result, result);
  assert.deepEqual(JSON.parse(document.source), input);
});

test('file CSV dan JSON dipetakan ke sheet tanpa kehilangan sel kosong', async () => {
  const { readDashboardFile } = await import('../../client/src/lib/dashboardFile.js');
  const csv = new File(['\uFEFFnama;nilai\r\n"A;B";10\r\nC;'], 'contoh.csv');
  assert.deepEqual(await readDashboardFile(csv), {
    contoh: [{ nama: 'A;B', nilai: '10' }, { nama: 'C', nilai: '' }],
  });
  const json = new File(['[{"nilai":2}]'], 'contoh.json');
  assert.deepEqual(await readDashboardFile(json), { contoh: [{ nilai: 2 }] });
});
