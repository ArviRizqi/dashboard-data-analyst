import { config } from './config.js';
import { connectDb } from './db.js';
import { createApp } from './app.js';
import mongoose from 'mongoose';

async function connectWithRetry() {
  try {
    await connectDb();
    console.log('MongoDB terhubung.');
  } catch {
    console.error('MongoDB belum terhubung. Koneksi akan dicoba ulang.');
    setTimeout(connectWithRetry, 10_000).unref();
  }
}

createApp({ databaseReady: () => mongoose.connection.readyState === 1 }).listen(config.port, () => {
  console.log(`API berjalan di http://localhost:${config.port}`);
  void connectWithRetry();
});
