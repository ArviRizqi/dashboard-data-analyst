import test from 'node:test';
import assert from 'node:assert/strict';
import { AS_OF, buildDatalaju, normalizeDatalaju } from '../src/services/datalaju.js';

test('Datalaju separates snapshots, cash receipts and event attribution', () => {
  const source = {
    companies: [{ company_id: 'C1', name: 'Akun demo', signup_date: '2024-01-01', plan_type: 'starter',
      subscriptions: [
        { sub_id: 'S1', plan_type: 'pro', start_date: '2024-01-01', status: 'active', mrr_idr: 100,
          payments: [{ payment_id: 'P1', amount_idr: 40, status: 'success', payment_date: AS_OF }] },
        { sub_id: 'S2', plan_type: 'pro', start_date: '2024-01-01', end_date: '2025-03-01', status: 'churned', mrr_idr: 20,
          payments: [{ payment_id: 'P2', amount_idr: 20, status: 'failed', payment_date: AS_OF }] },
      ],
      users: [{ user_id: 'U1', signup_date: '2024-01-01', email: 'demo@example.com', events: [
        { event_id: 'E1', company_id: null, event_date: AS_OF, event_type: 'login', event_time: '09:00' },
      ] }],
    }],
    unassigned: { users: [] },
  };
  const normalized = normalizeDatalaju(source);
  assert.equal(normalized.events[0].company_id, 'C1');
  assert.equal(normalized.users[0].email, undefined);
  const result = buildDatalaju(normalized);
  assert.equal(result.pages.ringkasan.kpis[0].value, 100);
  assert.equal(result.pages.tindakan.kpis[1].value, 120);
  assert.equal(result.pages.penagihan.kpis[0].value, 40);
  assert.equal(result.pages.penggunaan.kpis[1].value, 1);
  assert.equal(buildDatalaju(normalized, { plan: 'starter' }).pages.ringkasan.kpis[0].value, 0);
  assert.throws(() => buildDatalaju(normalized, { asOf: '2025-02-30' }), /tanggal/);
});
