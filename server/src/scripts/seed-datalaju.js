import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { connectDb, disconnectDb } from '../db.js';
import { datalajuSnapshots } from '../models/Datalaju.js';
import { AS_OF, buildDatalaju, normalizeDatalaju } from '../services/datalaju.js';

const file = process.argv[2] || fileURLToPath(new URL('../../../datasets/datalaju/dataset.json', import.meta.url));
try {
  const source = JSON.parse((await fs.readFile(file, 'utf8')).replace(/^\uFEFF/, ''));
  const data = normalizeDatalaju(source);
  const result = buildDatalaju(data);
  await connectDb();
  await datalajuSnapshots().replaceOne({ _id: 'datalaju' }, {
    _id: 'datalaju', data, asOf: AS_OF, importedAt: new Date(),
  }, { upsert: true });
  console.log('Datalaju tersimpan:', JSON.stringify(Object.fromEntries(
    Object.entries(data).map(([table, rows]) => [table, rows.length]),
  )));
  console.log('MRR aktif:', result.pages.ringkasan.kpis[0].value);
} catch (err) {
  console.error('Impor Datalaju gagal (' + (err.code || err.name) + ').');
  if (err instanceof SyntaxError) console.error('Periksa format JSON.');
  process.exitCode = 1;
} finally {
  await disconnectDb();
}
