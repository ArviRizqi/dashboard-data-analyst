export const HR_AS_OF = '2024-12-31';
const MIN_GROUP = 5;
const present = (row) => ['active', 'on_leave'].includes(row.status);
const exited = (row) => ['resigned', 'terminated'].includes(row.status);
const select = (row, keys) => Object.fromEntries(keys.map((key) => [key, row[key] ?? null]));

export function normalizeHr(source) {
  const departments = [], employees = [], attendance = [], performance = [], salary_history = [];
  function addEmployee(employee, dept_id) {
    const emp_id = employee.emp_id;
    employees.push({
      ...select(employee, ['emp_id', 'hire_date', 'gender', 'education', 'city', 'status', 'manager_id']),
      dept_id,
      hiredUnder18: employee.birth_date
        ? ageAt(employee.birth_date, employee.hire_date) < 18 : false,
      ageBand: employee.birth_date ? bandAge(ageAt(employee.birth_date, HR_AS_OF)) : 'Tidak diketahui',
    });
    for (const record of employee.attendance) attendance.push({
      ...select(record, ['record_id', 'date', 'check_in', 'check_out', 'work_hours', 'status']), emp_id,
    });
    for (const review of employee.performance_reviews) performance.push({
      ...select(review, ['review_id', 'review_period', 'review_date', 'overall_score', 'kpi_score', 'attitude_score', 'reviewer_id']),
      emp_id, pip: /\bPIP\b/i.test(review.notes || ''),
    });
    for (const salary of employee.salary_history) {
      const raw = salary.effective_date_raw || salary.effective_date;
      const match = /^(\d{2})[/-](\d{2})[/-](\d{4})$/.exec(raw);
      const effective_date = match ? match[3] + '-' + match[2] + '-' + match[1] : raw;
      if (!validDate(effective_date)) throw new Error('Tanggal efektif gaji tidak valid.');
      salary_history.push({
        ...select(salary, ['record_id', 'base_salary_idr', 'total_idr', 'change_reason']),
        effective_date, emp_id,
      });
    }
  }
  for (const department of source.departments) {
    departments.push(select(department, ['dept_id', 'dept_name', 'division', 'annual_budget_idr']));
    for (const employee of department.employees) addEmployee(employee, department.dept_id);
  }
  for (const employee of source.unassigned.employees) addEmployee(employee, null);
  const data = { departments, employees, attendance, performance, salary_history };
  const id = ['dept_id', 'emp_id', 'record_id', 'review_id', 'record_id'];
  for (const [i, [key, rows]] of Object.entries(data).entries()) {
    if (!rows.length || rows.some((row) => !row[id[i]]) || new Set(rows.map((row) => row[id[i]])).size !== rows.length ||
        (source.meta?.row_counts?.[key] != null && source.meta.row_counts[key] !== rows.length)) {
      throw new Error('Jumlah baris atau ID tidak valid: ' + key);
    }
  }
  return data;
}

function validDate(date) {
  return typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date;
}
function ageAt(start, end) {
  return Number(end.slice(0, 4)) - Number(start.slice(0, 4)) - Number(end.slice(5) < start.slice(5));
}
const bandAge = (age) => age < 25 ? '<25' : age < 35 ? '25–34' : age < 45 ? '35–44' : age < 55 ? '45–54' : '55+';
const tenure = (employee) => {
  const years = ageAt(employee.hire_date, HR_AS_OF);
  return years < 2 ? '0–1 tahun' : years < 5 ? '2–4 tahun' : '5+ tahun';
};
const by = (key) => (row) => row[key];
const total = (rows, field) => rows.reduce((sum, row) => sum + (row[field] ?? 0), 0);
const rate = (n, d) => d ? n / d : null;
const average = (rows, field) => {
  const valid = rows.filter((row) => Number.isFinite(row[field]));
  return rate(total(valid, field), valid.length);
};
const median = (values) => {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return !sorted.length ? null : (sorted[middle] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2;
};
function group(rows, key) {
  const buckets = new Map();
  for (const row of rows) {
    const name = key(row) || 'Tidak diketahui';
    if (!buckets.has(name)) buckets.set(name, []);
    buckets.get(name).push(row);
  }
  return [...buckets];
}
const distinct = (rows) => new Set(rows.map(by('emp_id'))).size;
const publicGroups = (rows, key) => group(rows, key).filter(([, bucket]) => distinct(bucket) >= MIN_GROUP);
const counts = (rows, key) => publicGroups(rows, key).map(([label, bucket]) => [label, bucket.length]).sort((a, b) => b[1] - a[1]);
const kpi = (label, value, format) => ({ label, value, format });
const chart = (title, points, format, type = 'bar') => ({ title, points, format, type });
const table = (title, headers, rows, formats = {}) => ({ title, headers, rows, formats });
const page = (kpis, charts = [], tables = [], notes = []) => ({ kpis, charts, tables, notes });
const compactCount = (value) => value > 0 && value < MIN_GROUP ? '<5' : value;
const scoreBand = (score) => score < 2.5 ? '<2,5' : score > 3.5 ? '>3,5' : '2,5–3,5';

export function buildHr(data, query = {}) {
  const { departments, employees, attendance, performance, salary_history: salaries } = data;
  const { from = '', to = '', period = '' } = query;
  if ((from && !validDate(from)) || (to && !validDate(to)) || (from && to && from > to)) {
    throw new RangeError('Rentang tanggal kehadiran tidak valid.');
  }
  const deptLookup = new Map(departments.map((row) => [row.dept_id, row]));
  const employeeLookup = new Map(employees.map((row) => [row.emp_id, row]));
  const department = (row) => deptLookup.get(row.dept_id)?.dept_name ?? 'Tanpa departemen';
  const division = (row) => deptLookup.get(row.dept_id)?.division ?? 'Tanpa divisi';
  const dimensions = {
    division, dept: department, city: by('city'), status: by('status'), gender: by('gender'),
    education: by('education'), tenure,
  };
  const filters = Object.fromEntries(Object.entries(dimensions).map(([key, func]) =>
    [key, publicGroups(employees, func).map(([label]) => label).sort()]));
  filters.period = publicGroups(performance, by('review_period')).map(([label]) => label).sort();
  const scoped = employees.filter((row) => Object.entries(dimensions).every(([key, func]) => !query[key] || (func(row) || 'Tidak diketahui') === query[key]));
  if (scoped.length < MIN_GROUP) return { asOf: HR_AS_OF, filters, privateGroup: true, pages: {} };
  const ids = new Set(scoped.map(by('emp_id')));
  const active = scoped.filter(present);
  const activeIds = new Set(active.map(by('emp_id')));
  const activeOnly = scoped.filter((row) => row.status === 'active');
  const exits = scoped.filter(exited);
  const timeRows = attendance.filter((row) => ids.has(row.emp_id) && (!from || row.date >= from) && (!to || row.date <= to));
  const reviewRows = performance.filter((row) => ids.has(row.emp_id) && (!period || row.review_period === period));
  const reviewIds = new Set(reviewRows.map(by('emp_id')));
  const latest = new Map();
  const changes = [];
  const histories = group(salaries.filter((row) => ids.has(row.emp_id)), by('emp_id'));
  for (const [id, rows] of histories) {
    rows.sort((a, b) => a.effective_date.localeCompare(b.effective_date) || a.record_id.localeCompare(b.record_id));
    const current = rows.filter((row) => row.effective_date <= HR_AS_OF).at(-1);
    if (current) latest.set(id, current);
    for (let i = 1; i < rows.length; i++) {
      const previous = rows[i - 1].base_salary_idr;
      if (Number.isFinite(previous) && previous > 0 && Number.isFinite(rows[i].base_salary_idr)) {
        changes.push({ ...rows[i], change: rows[i].base_salary_idr / previous - 1 });
      }
    }
  }
  const raises = changes.filter((row) => row.effective_date <= HR_AS_OF);
  const payrollRows = [...latest.values()].filter((row) => activeIds.has(row.emp_id) && Number.isFinite(row.total_idr));
  const payroll = payrollRows.length >= MIN_GROUP ? total(payrollRows, 'total_idr') : null;
  const salaryMedian = payrollRows.length >= MIN_GROUP ? median(payrollRows.map(by('total_idr'))) : null;
  const reviewVisible = distinct(reviewRows) >= MIN_GROUP;
  const timeVisible = distinct(timeRows) >= MIN_GROUP;
  const lateRate = timeVisible ? rate(timeRows.filter((row) => row.status === 'late').length, timeRows.length) : null;
  const score = reviewVisible ? average(reviewRows, 'overall_score') : null;
  const uncovered = activeOnly.filter((employee) => !reviewIds.has(employee.emp_id)).length;
  const groupDept = (row) => department(employeeLookup.get(row.emp_id));
  const cohorts = [['Departemen', department], ['Divisi', division], ['Kota', by('city')], ['Pendidikan', by('education')]];
  const absence = (rows) => rate(rows.filter((row) => row.status === 'absent').length, rows.length);
  const span = group(scoped.filter((row) => row.manager_id), by('manager_id')).map(([, rows]) => rows.length);
  const salaryGroups = (key) => publicGroups(payrollRows, (row) => key(employeeLookup.get(row.emp_id))).map(([label, rows]) =>
    [label, rows.length, median(rows.map(by('total_idr'))), total(rows, 'total_idr')]);
  const genderPay = salaryGroups(by('gender'));
  const rawGap = rate(genderPay.find(([label]) => label === 'Female')?.[2], genderPay.find(([label]) => label === 'Male')?.[2]);
  const gap = Number.isFinite(rawGap) ? rawGap - 1 : null;
  const future = salaries.filter((row) => ids.has(row.emp_id) && row.effective_date > HR_AS_OF);
  const mismatchedPip = reviewRows.filter((r) => r.pip && r.overall_score >= 3.5).length;
  const inactiveManager = activeOnly.filter((e) => {
    const manager = employeeLookup.get(e.manager_id);
    return manager && exited(manager);
  }).length;
  const days = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  const shiftWeekly = (date) => {
    const day = new Date(date);
    day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
    return day.toISOString().slice(0, 10);
  };
  const attendanceRates = (key) => publicGroups(timeRows, key).map(([label, rows]) => [
    label, rows.length, rate(rows.filter((r) => r.status === 'late').length, rows.length), absence(rows),
  ]);
  const quality = [
    ['Karyawan aktif tanpa penilaian pada periode terpilih', uncovered, 'Periksa cakupan penilaian.'],
    ['Catatan PIP dengan skor ≥3,5', mismatchedPip, 'Tinjau bersama penilai; jangan otomatis memasukkan ke PIP.'],
    ['Gaji efektif setelah tanggal acuan', future.length, 'Tidak ikut payroll snapshot.'],
    ['Karyawan aktif dengan atasan sudah keluar', inactiveManager, 'Perbarui struktur pelaporan.'],
    ['Karyawan tanpa departemen', scoped.filter((e) => !e.dept_id).length, 'Tandai sebagai data belum lengkap.'],
    ['Usia masuk di bawah 18', scoped.filter((e) => e.hiredUnder18).length, 'Verifikasi kelengkapan data sumber.'],
    ['Karyawan tanpa manager_id', scoped.filter((e) => !e.manager_id).length, 'Periksa pemetaan atasan.'],
    ['Penilaian sebelum tanggal masuk', reviewRows.filter((r) => r.review_date < employeeLookup.get(r.emp_id).hire_date).length, 'Pisahkan sebelum keputusan individu.'],
    ['Penilaian oleh diri sendiri', reviewRows.filter((r) => r.emp_id === r.reviewer_id).length, 'Verifikasi penilai.'],
    ['Penilaian bukan oleh atasan langsung', reviewRows.filter((r) => r.reviewer_id && r.reviewer_id !== employeeLookup.get(r.emp_id).manager_id).length, 'Periksa aturan penilaian.'],
    ['Jam kerja di atas 12 jam', timeRows.filter((r) => r.work_hours > 12).length, 'Periksa catatan waktu.'],
    ['Present/late di bawah 8 jam', timeRows.filter((r) => ['present', 'late'].includes(r.status) && r.work_hours != null && r.work_hours < 8).length, 'Periksa jadwal dan pencatatan.'],
    ['Present/late tanpa jam keluar', timeRows.filter((r) => ['present', 'late'].includes(r.status) && !r.check_out).length, 'Periksa kelengkapan absen.'],
    ['Jam kerja kosong pada present/late/WFH', timeRows.filter((r) => ['present', 'late', 'wfh'].includes(r.status) && r.work_hours == null).length, 'Jangan diperlakukan sebagai nol.'],
    ['Karyawan dengan lebih dari satu catatan gaji initial', histories.filter(([, rows]) => rows.filter((r) => r.change_reason === 'initial').length > 1).length, 'Tinjau histori gaji.'],
    ['Gaji pokok turun · seluruh histori', changes.filter((r) => r.change < 0).length, 'Termasuk catatan efektif setelah acuan; verifikasi perubahan dan alasannya.'],
  ].map(([label, count, action]) => [label, compactCount(count), action]);
  return { asOf: HR_AS_OF, filters, pages: {
    ringkasan: page([
      kpi('Headcount', compactCount(active.length)), kpi('Proporsi keluar', rate(exits.length, scoped.length), 'percent'),
      kpi('Skor keseluruhan rata-rata', score, 'decimal'), kpi('Terlambat dari sampel', lateRate, 'percent'),
      kpi('Median gaji terkini', salaryMedian, 'money'),
    ], [chart('Karyawan masuk per tahun', counts(scoped, (e) => e.hire_date?.slice(0, 4)).sort(([a], [b]) => a.localeCompare(b))),
      chart('Status karyawan', counts(scoped, by('status')))], [],
    ['Headcount mencakup active dan on_leave. Skor keseluruhan memakai penilaian pada periode terpilih, termasuk data Januari 2025 untuk penilaian 2024.']),
    organisasi: page([
      kpi('Headcount', compactCount(active.length)), kpi('Rata-rata bawahan langsung', span.length >= MIN_GROUP ? span.reduce((a, b) => a + b, 0) / span.length : null, 'decimal'),
    ], [...cohorts.slice(0, 3).map(([title, key]) => chart('Headcount per ' + title, counts(active, key))),
      ...[['Gender', by('gender')], ['Pendidikan', by('education')], ['Usia', by('ageBand')]].map(([title, key]) => chart('Komposisi ' + title, counts(active, key)))],
    [table('Struktur & anggaran', ['Departemen', 'Headcount', 'Anggaran tahunan'], publicGroups(active, department).map(([name, rows]) =>
      [name, rows.length, deptLookup.get(rows[0].dept_id)?.annual_budget_idr ?? null]), { 2: 'money' })],
    ['Anggaran nominal adalah cakupan departemen, bukan anggaran yang dibagi menurut filter karyawan.']),
    atrisi: page([
      kpi('Karyawan keluar', compactCount(exits.length)), kpi('Proporsi keluar', rate(exits.length, scoped.length), 'percent'),
      kpi('Karyawan tercatat', scoped.length),
    ], [chart('Status keluar', counts(exits, by('status')))],
    cohorts.map(([title, key]) => table('Proporsi keluar per ' + title, [title, 'Karyawan (n)', 'Proporsi keluar'],
      publicGroups(scoped, key).map(([label, rows]) => [label, rows.length, rate(rows.filter(exited).length, rows.length)]), { 2: 'percent' })),
    ['Tidak tersedia exit_date; tidak dihitung tingkat tahunan, tren, atau masa kerja saat keluar.']),
    kehadiran: page([
      kpi('Baris sampel', timeVisible ? timeRows.length : null), kpi('Terlambat', lateRate, 'percent'),
      kpi('Absen', timeVisible ? absence(timeRows) : null, 'percent'),
      kpi('Rata-rata jam kerja terisi', timeVisible ? average(timeRows, 'work_hours') : null, 'decimal'),
    ], [chart('Komposisi status', counts(timeRows, by('status'))),
      chart('Baris kehadiran per minggu', counts(timeRows, (r) => shiftWeekly(r.date)).sort(([a], [b]) => a.localeCompare(b)), undefined, 'line'),
      chart('Jam masuk', counts(timeRows.filter((r) => r.check_in), (r) => r.check_in.slice(0, 2) + ':00').sort(([a], [b]) => a.localeCompare(b))),
      chart('Distribusi jam kerja', counts(timeRows.filter((r) => Number.isFinite(r.work_hours)), (r) => r.work_hours < 8 ? '<8 jam' : r.work_hours <= 12 ? '8–12 jam' : '>12 jam'))],
    [table('Kehadiran per departemen', ['Departemen', 'Baris (n)', 'Terlambat', 'Absen'], attendanceRates(groupDept), { 2: 'percent', 3: 'percent' }),
      table('Kehadiran menurut hari', ['Hari', 'Baris (n)', 'Terlambat', 'Absen'], attendanceRates((r) => days[new Date(r.date).getUTCDay()]), { 2: 'percent', 3: 'percent' })],
    ['Kehadiran hanya sampel, bukan persentase kehadiran per orang. Toleransi keterlambatan sampai sebelum 09.15.']),
    kinerja: page([
      kpi('Skor keseluruhan rata-rata', score, 'decimal'), kpi('Penilaian', reviewVisible ? reviewRows.length : null),
      kpi('Cakupan karyawan aktif', activeOnly.length >= MIN_GROUP ? rate(activeOnly.length - uncovered, activeOnly.length) : null, 'percent'),
    ], [['Keseluruhan', 'overall_score'], ['KPI', 'kpi_score'], ['Sikap', 'attitude_score']].map(([label, field]) =>
      chart('Distribusi skor ' + label, counts(reviewRows.filter((r) => Number.isFinite(r[field])), (r) => scoreBand(r[field])))),
    [table('Skor per departemen', ['Departemen', 'Review (n)', 'Keseluruhan', 'KPI', 'Sikap'],
      publicGroups(reviewRows, groupDept).map(([label, rows]) => [label, rows.length,
        average(rows, 'overall_score'), average(rows, 'kpi_score'), average(rows, 'attitude_score')]), { 2: 'decimal', 3: 'decimal', 4: 'decimal' }),
      table('Penilaian per periode', ['Periode', 'Review (n)', 'Keseluruhan'],
        publicGroups(reviewRows, by('review_period')).map(([label, rows]) => [label, rows.length, average(rows, 'overall_score')]), { 2: 'decimal' })],
    ['Overall, KPI, dan sikap adalah tiga skor terpisah. Hasil penilaian individu tidak disajikan.']),
    kompensasi: page([
      kpi('Payroll bulanan (asumsi)', payroll, 'money'), kpi('Median gaji terkini', salaryMedian, 'money'),
      kpi('Median kenaikan gaji pokok', distinct(raises) >= MIN_GROUP ? median(raises.map(by('change'))) : null, 'percent'),
      kpi('Payroll tahunan (asumsi)', payroll == null ? null : payroll * 12, 'money'),
      kpi('Selisih median perempuan terhadap laki-laki', gap, 'percent'),
    ], [chart('Distribusi gaji terkini', counts(payrollRows, (r) => r.total_idr < 10e6 ? '<Rp10 juta' :
      r.total_idr < 20e6 ? 'Rp10–<20 juta' : r.total_idr < 40e6 ? 'Rp20–<40 juta' : '≥Rp40 juta')),
      chart('Alasan perubahan gaji', counts(histories.flatMap(([, rows]) => rows), by('change_reason')))],
    [table('Gaji per departemen', ['Departemen', 'Karyawan (n)', 'Median', 'Total bulanan'], salaryGroups(department), { 2: 'money', 3: 'money' }),
      table('Gaji per gender', ['Gender', 'Karyawan (n)', 'Median', 'Total bulanan'], genderPay, { 2: 'money', 3: 'money' }),
      table('Kenaikan gaji per alasan', ['Alasan', 'Perubahan (n)', 'Median kenaikan'], publicGroups(raises, by('change_reason')).map(([label, rows]) =>
        [label, rows.length, median(rows.map(by('change')))]), { 2: 'percent' })],
    ['Gaji terkini mengambil catatan terbaru yang sudah efektif per 31 Desember 2024. Payroll hanya active + on_leave. Satuan bulanan diasumsikan.']),
    tindakan: page([
      kpi('Karyawan aktif tanpa review', compactCount(uncovered)),
      kpi('PIP dengan skor ≥3,5', compactCount(mismatchedPip)), kpi('Catatan gaji efektif setelah acuan', compactCount(future.length)),
    ], [], [table('Temuan untuk ditindaklanjuti', ['Temuan', 'Jumlah', 'Tindakan'], quality)],
    ['Dataset sintetis. Kelompok dengan kurang dari lima orang tidak ditampilkan sebagai rincian. Data ini tidak mendukung evaluasi efektivitas anggaran atau keputusan per individu.']),
  } };
}
