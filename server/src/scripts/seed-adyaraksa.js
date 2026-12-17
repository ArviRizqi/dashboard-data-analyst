import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { connectDb, disconnectDb } from '../db.js';
import { HR_AS_OF, normalizeHr, buildHr } from '../services/adyaraksa.js';

const file = process.argv[2] || fileURLToPath(new URL('../../../datasets/adyaraksa-hr/hr_dataset.json', import.meta.url));
try {
  const source = JSON.parse((await fs.readFile(file, 'utf8')).replace(/^\uFEFF/, ''));
  const data = normalizeHr(source);
  const view = buildHr(data);
  const db = await connectDb();
  await db.collection('portfolio_hr_snapshots').replaceOne({ _id: 'adyaraksa' }, {
    _id: 'adyaraksa', data, asOf: HR_AS_OF, importedAt: new Date(),
  }, { upsert: true });
  console.log('Adyaraksa tersimpan:', JSON.stringify(Object.fromEntries(Object.entries(data).map(([key, rows]) => [key, rows.length]))));
  console.log('Payroll bulanan:', view.pages.kompensasi.kpis[0].value);
} catch (error) {
  console.error('Impor Adyaraksa gagal (' + (error.code || error.name) + ').');
  process.exitCode = 1;
} finally {
  await disconnectDb();
}
