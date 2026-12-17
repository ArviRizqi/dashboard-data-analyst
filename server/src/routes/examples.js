import { timingSafeEqual, createHash } from 'node:crypto';
import { Router } from 'express';
import mongoose from 'mongoose';
import { inferSheet, monthOf, numeric } from '../services/exampleMapping.js';

const schema = new mongoose.Schema({
  name: { type: String, required: true },
  source: { type: String, required: true, select: false },
  result: mongoose.Schema.Types.Mixed,
}, { timestamps: true });

const Example = mongoose.model('DashboardExample', schema);
const digest = (text) => createHash('sha256').update(text).digest();

export function isAdmin(req, key) {
  const header = req.get('authorization') || '';
  return Boolean(key && header.startsWith('Bearer ') &&
    timingSafeEqual(digest(header.slice(7)), digest(key)));
}

const templates = {
  umum: { value: 'Nilai', category: 'Kategori' },
  saas: { value: 'MRR tercatat', category: 'Paket' },
  restoran: { value: 'Penjualan', category: 'Outlet' },
};

function calculate({ model, sheets } = {}) {
  const template = Object.hasOwn(templates, model) && templates[model];
  if (!template || !sheets || typeof sheets !== 'object' || Array.isArray(sheets)) {
    throw new Error('Pilih model bisnis dan unggah file data.');
  }
  const { sheet, rows, mapping } = inferSheet(model, sheets);
  const labels = {
    value: mapping.value || 'Baris',
    category: mapping.category || template.category,
  };
  const categories = new Map();
  const months = new Map();
  let total = 0;
  let valid = 0;
  for (const row of rows) {
    const value = mapping.value ? numeric(row[mapping.value]) : 1;
    if (value === null) continue;
    total += value;
    valid++;
    const category = mapping.category && row[mapping.category];
    if (typeof category === 'string' || typeof category === 'number') {
      categories.set(String(category), (categories.get(String(category)) || 0) + value);
    }
    const month = mapping.date && monthOf(row[mapping.date]);
    if (month) months.set(month, (months.get(month) || 0) + value);
  }
  if (!valid || !Number.isFinite(total)) throw new Error('Kolom nilai harus berisi angka yang dapat dijumlahkan.');
  return {
    model, labels, sheet, mapping, total, valid, count: rows.length,
    ranking: [...categories].sort((a, b) => b[1] - a[1]).slice(0, 10),
    trend: [...months].sort(([a], [b]) => a.localeCompare(b)),
  };
}

export function examplesRouter(adminKey, requireDatabase) {
  const router = Router();
  const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);
  const requireAdmin = (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!isAdmin(req, adminKey)) return res.status(403).json({ error: 'Kunci admin tidak valid atau belum dikonfigurasi.' });
    next();
  };

  router.get('/admin-access', requireAdmin, (_req, res) => res.json({ ok: true }));

  router.get('/', requireDatabase, wrap(async (_req, res) => {
    res.json(await Example.find().select('name result.model').sort({ createdAt: -1 }).lean());
  }));

  router.get('/:id', requireDatabase, wrap(async (req, res) => {
    const id = req.params.id;
    const example = mongoose.isObjectIdOrHexString(id) && await Example.findById(id).lean();
    if (!example) return res.status(404).json({ error: 'Contoh tidak ditemukan.' });
    res.json(example);
  }));

  router.post('/preview', requireAdmin, (req, res) => {
    try {
      res.json(calculate(req.body));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/', requireAdmin, requireDatabase, wrap(async (req, res) => {
    const { name, ...input } = req.body || {};
    if (typeof name !== 'string' || !name.trim() || name.length > 120) {
      return res.status(400).json({ error: 'Nama contoh wajib diisi (maksimal 120 karakter).' });
    }
    let result;
    try {
      result = calculate(input);
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
    const example = await Example.create({ name: name.trim(), result, source: JSON.stringify(input) });
    res.status(201).json({ id: example.id });
  }));

  return router;
}
