import mongoose from 'mongoose';

export function datalajuSnapshots() {
  return mongoose.connection.collection('portfolio_datalaju_snapshots');
}
