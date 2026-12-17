import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHr, normalizeHr } from '../src/services/adyaraksa.js';

test('Adyaraksa computes snapshot payroll and suppresses small public cohorts', () => {
  const employees = Array.from({ length: 5 }, (_, i) => ({
    emp_id: 'E' + i, email: 'private@example.test', birth_date: '1995-01-01', hire_date: '2020-01-01',
    city: i === 0 ? 'Kota kecil' : 'Jakarta', status: i < 4 ? 'active' : 'on_leave',
    salary_history: [
      { record_id: 'S' + i, effective_date_raw: '08-04-2023', total_idr: 100, base_salary_idr: 80 },
      { record_id: 'F' + i, effective_date: '2025-01-01', total_idr: 250, base_salary_idr: 200 },
    ],
    attendance: [{ record_id: 'A' + i, date: '2024-12-31', status: 'present' }],
    performance_reviews: [{ review_id: 'R' + i, review_period: '2024-annual', overall_score: 3, notes: 'Perlu PIP' }],
  }));
  const data = normalizeHr({
    departments: [{ dept_id: 'D', dept_name: 'Operasional', employees }],
    unassigned: { employees: [] },
  });
  assert.equal(data.salary_history[0].effective_date, '2023-04-08');
  assert.equal(data.employees[0].email, undefined);
  assert.equal(data.employees[0].birth_date, undefined);
  assert.equal(data.performance[0].notes, undefined);
  const view = buildHr(data);
  assert.equal(view.pages.ringkasan.kpis[0].value, 5);
  assert.equal(view.pages.kompensasi.kpis[0].value, 500);
  assert.deepEqual(view.filters.city, []);
  assert.equal(buildHr(data, { city: 'Kota kecil' }).privateGroup, true);
});
