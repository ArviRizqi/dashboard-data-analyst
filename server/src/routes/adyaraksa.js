import mongoose from 'mongoose';
import { buildHr } from '../services/adyaraksa.js';

export async function getAdyaraksa(req, res, next) {
  try {
    const snapshot = await mongoose.connection.collection('portfolio_hr_snapshots').findOne({ _id: 'adyaraksa' });
    if (!snapshot) return res.status(404).json({ error: 'Dataset Adyaraksa belum diimpor.' });
    return res.json(buildHr(snapshot.data, req.query));
  } catch (error) {
    if (error instanceof RangeError) return res.status(400).json({ error: error.message });
    return next(error);
  }
}
