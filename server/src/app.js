import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import compression from 'compression';
import { config } from './config.js';
import { companiesRouter, errorHandler } from './routes/companies.js';
import { examplesRouter, isAdmin } from './routes/examples.js';
import { getDatalaju } from './routes/datalaju.js';
import { getAdyaraksa } from './routes/adyaraksa.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(here, '../../client/dist');

export function createApp({
  readOnly = config.readOnly,
  adminKey = process.env.ADMIN_KEY,
  databaseReady = () => true,
} = {}) {
  const app = express();
  const requireDatabase = (_req, res, next) => {
    if (databaseReady()) return next();
    return res.status(503).json({ error: 'Dashboard belum tersedia karena MongoDB belum terhubung.' });
  };
  app.use(compression());
  app.use(cors(config.clientOrigin ? { origin: config.clientOrigin } : {}));
  app.use('/api/examples', express.json({ limit: '8mb' }), examplesRouter(adminKey, requireDatabase));
  app.use(express.json({ limit: '100mb' }));

  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.get('/api/config', (_req, res) => res.json({ readOnly: true }));
  app.get('/api/saas', requireDatabase, getDatalaju);
  app.get('/api/hr', requireDatabase, getAdyaraksa);

  // Mode baca-saja: tolak semua permintaan yang mengubah data.
  app.use('/api/companies', (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    if (!readOnly && isAdmin(req, adminKey)) return next();
    return res.status(403).json({ error: 'Portofolio hanya dapat dilihat.' });
  });
  app.use('/api/companies', requireDatabase, companiesRouter);
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint tidak ditemukan.' }));

  // Produksi: Express ikut menyajikan hasil build React.
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
