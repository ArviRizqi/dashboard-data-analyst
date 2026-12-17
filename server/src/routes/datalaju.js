import { datalajuSnapshots } from '../models/Datalaju.js';
import { buildDatalaju } from '../services/datalaju.js';

export async function getDatalaju(req, res, next) {
  let snapshot;
  try {
    snapshot = await datalajuSnapshots().findOne({ _id: 'datalaju' });
  } catch (err) {
    return next(err);
  }
  if (!snapshot) return res.status(404).json({ error: 'Dataset Datalaju belum diimpor.' });
  try {
    return res.json(buildDatalaju(snapshot.data, req.query));
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
}
