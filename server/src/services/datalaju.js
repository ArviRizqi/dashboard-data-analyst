export const AS_OF = '2025-02-28';
const DAY = 86_400_000;
const days = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);
const shift = (date, days) => new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
const sum = (rows, key) => rows.reduce((total, row) => total + (row[key] ?? 0), 0);
const countDistinct = (rows, key) => new Set(rows.map((row) => row[key]).filter(Boolean)).size;
const ratio = (a, b) => b ? a / b : null;
const fields = (row, keys) => Object.fromEntries(keys.map((key) => [key, row[key] ?? null]));

export function normalizeDatalaju(input) {
  const companies = [], subscriptions = [], payments = [], users = [], events = [];
  function addUser(user, companyId) {
    users.push({ ...fields(user, ['user_id', 'role', 'status', 'is_admin', 'signup_date', 'last_login_date']), company_id: companyId });
    for (const event of user.events) {
      events.push({
        ...fields(event, ['event_id', 'event_type', 'event_date', 'event_time']),
        user_id: user.user_id, company_id: companyId, source_company_id: event.company_id,
      });
    }
  }
  for (const company of input.companies) {
    const company_id = company.company_id;
    companies.push(fields(company, ['company_id', 'name', 'industry', 'company_size', 'city', 'acquisition_source', 'signup_date', 'plan_type']));
    for (const sub of company.subscriptions) {
      subscriptions.push({ ...fields(sub, ['sub_id', 'plan_type', 'start_date', 'end_date', 'mrr_idr', 'status', 'churn_reason']), company_id });
      for (const payment of sub.payments) {
        payments.push({ ...fields(payment, ['payment_id', 'amount_idr', 'payment_date', 'status', 'payment_method']), company_id, sub_id: sub.sub_id });
      }
    }
    for (const user of company.users) addUser(user, company_id);
  }
  for (const user of input.unassigned.users) addUser(user, null);
  const data = { companies, subscriptions, payments, users, events };
  const ids = ['company_id', 'sub_id', 'payment_id', 'user_id', 'event_id'];
  for (const [index, [table, rows]] of Object.entries(data).entries()) {
    if (!rows.length || rows.some((row) => !row[ids[index]]) || countDistinct(rows, ids[index]) !== rows.length ||
      (input.meta?.row_counts?.[table] != null && input.meta.row_counts[table] !== rows.length)) {
      throw new Error('Jumlah baris atau ID tidak valid: ' + table);
    }
  }
  return data;
}

function group(rows, key) {
  const buckets = new Map();
  for (const row of rows) {
    const label = key(row) ?? 'Tidak diketahui';
    if (!buckets.has(label)) buckets.set(label, []);
    buckets.get(label).push(row);
  }
  return [...buckets];
}

const count = (rows) => rows.length;
const aggregate = (rows, key, value = count) => group(rows, key).map(([label, bucket]) => [label, value(bucket)]).sort((a, b) => b[1] - a[1]);
const timeline = (rows, key, value = count) => aggregate(rows, key, value).sort(([a], [b]) => a.localeCompare(b));
const monthly = (field) => (row) => row[field].slice(0, 7);
const by = (key) => (row) => row[key];
const kpi = (label, value, format) => ({ label, value, format });
const chart = (title, points, format, type = 'bar') => ({ title, points, format, type });
const table = (title, headers, rows, formats = {}) => ({ title, headers, rows, formats });
const page = (kpis, charts = [], tables = [], notes = []) => ({ kpis, charts, tables, notes });
const cash = (rows) => sum(rows, 'amount_idr');
const mrr = (rows) => sum(rows, 'mrr_idr');

export function buildDatalaju(data, query = {}) {
  const { companies, subscriptions, payments, users, events } = data;
  const validDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  const asOf = query.asOf || AS_OF;
  const from = query.from || '';
  const to = query.to || asOf;
  if (!validDate(asOf) || asOf > AS_OF || (from && !validDate(from)) || !validDate(to) || from > to) {
    throw new Error('Rentang tanggal tidak valid. Tanggal acuan maksimal ' + AS_OF + '.');
  }
  const matches = (value, filter) => !query[filter] || value === query[filter];
  const profile = companies.filter((c) => c.signup_date <= asOf && matches(c.industry, 'industry') &&
    matches(c.company_size, 'size') && matches(c.city, 'city') && matches(c.acquisition_source, 'source'));
  const profileIds = new Set(profile.map(by('company_id')));
  const statusAt = (s) => asOf === AS_OF ? s.status : s.end_date && s.end_date <= asOf ? s.status : 'active';
  const subs = subscriptions.filter((s) => profileIds.has(s.company_id) && s.start_date <= asOf &&
    matches(s.plan_type, 'plan') && matches(statusAt(s), 'status'));
  const subIds = new Set(subs.map(by('sub_id')));
  const scopedIds = query.plan || query.status ? new Set(subs.map(by('company_id'))) : profileIds;
  const scopedCompanies = profile.filter((c) => scopedIds.has(c.company_id));
  const companyNames = new Map(companies.map((c) => [c.company_id, c.name]));
  const companyProfiles = new Map(companies.map((c) => [c.company_id, c]));
  const companyName = (row) => companyNames.get(row.company_id) ?? 'Tidak terkait perusahaan';
  const active = subs.filter((s) => statusAt(s) === 'active');
  const churned = subs.filter((s) => statusAt(s) === 'churned');
  const paused = subs.filter((s) => statusAt(s) === 'paused');
  const activeMrr = mrr(active);
  const activeAccounts = countDistinct(active, 'company_id');
  const inPeriod = (date) => date && date >= from && date <= to && date <= asOf;
  const scopedPayments = payments.filter((p) => subIds.has(p.sub_id) && matches(p.payment_method, 'method'));
  const paid = scopedPayments.filter((p) => inPeriod(p.payment_date));
  const successful = paid.filter((p) => p.status === 'success');
  const outstanding = paid.filter((p) => ['failed', 'pending'].includes(p.status));
  const includeUnassigned = !['industry', 'size', 'city', 'source', 'plan', 'status'].some((key) => query[key]);
  const inScope = (row) => scopedIds.has(row.company_id) || (!row.company_id && includeUnassigned);
  const scopedUsers = users.filter((u) => inScope(u) && u.signup_date <= asOf);
  const scopedEvents = events.filter(inScope);
  const periodEvents = scopedEvents.filter((e) => inPeriod(e.event_date));
  const recent = scopedEvents.filter((e) => e.event_date >= shift(asOf, -29) && e.event_date <= asOf);
  const activeUsers = new Set(recent.map(by('user_id')));
  const recentByCompany = new Map(group(recent, by('company_id')));
  const totalMrrByAccount = aggregate(active, by('company_id'), mrr);
  const companyUsers = new Map(group(scopedUsers, by('company_id')));
  const overdueIds = new Set(scopedPayments.filter((p) => p.status !== 'success' && p.payment_date >= shift(asOf, -89) && p.payment_date <= asOf).map(by('company_id')));
  const pausedIds = new Set(paused.map(by('company_id')));
  const risks = totalMrrByAccount.map(([id, value]) => {
    const activity = recentByCompany.get(id) || [];
    const team = companyUsers.get(id) || [];
    const coverage = ratio(team.filter((u) => activeUsers.has(u.user_id)).length, team.length) ?? 0;
    const tickets = activity.filter((e) => e.event_type === 'support_ticket').length;
    const signal = (tickets >= 2 ? 8 : 0) + (pausedIds.has(id) ? 7 : 0);
    const score = Math.max(0, Math.min(100, Math.round((activity.length ? 30 + Math.min(10, (ratio(activity.length, team.length) ?? 0) * 5) : 0)
      + coverage * 20 + (overdueIds.has(id) ? 0 : 25) + 15 - signal)));
    return [companyNames.get(id), value, score, activity.length, overdueIds.has(id) ? 'Periksa tagihan' : activity.length ? 'Pantau adopsi' : 'Hubungi akun'];
  }).sort((a, b) => b[1] * (100 - b[2]) - a[1] * (100 - a[2]));
  const inactiveAccounts = risks.filter((r) => r[3] === 0);
  const segments = new Map(group(scopedCompanies, by('acquisition_source')));
  const acquisition = [...segments].map(([label, accounts]) => {
    const ids = new Set(accounts.map(by('company_id')));
    const sample = subs.filter((s) => ids.has(s.company_id));
    return [label, accounts.length, mrr(active.filter((s) => ids.has(s.company_id))), ratio(sample.filter((s) => statusAt(s) === 'churned').length, sample.length), sample.length];
  });
  const churnReasons = group(churned, by('churn_reason')).map(([label, rows]) => [label, rows.length, mrr(rows)]).sort((a, b) => b[1] - a[1]);
  const duration = aggregate(churned.filter((s) => s.end_date >= s.start_date), (s) => {
    const start = Math.floor(days(s.start_date, s.end_date) / 90) * 90;
    return start + '–' + (start + 89) + ' hari';
  }).sort(([a], [b]) => parseInt(a, 10) - parseInt(b, 10));
  const quality = [
    ['Paket profil berbeda dari langganan', subscriptions.filter((s) => companyProfiles.get(s.company_id)?.plan_type !== s.plan_type).length, 'Pakai paket dan MRR dari langganan.'],
    ['Langganan berakhir setelah snapshot', subscriptions.filter((s) => s.end_date > AS_OF).length, 'Status snapshot dan tanggal kontrak tidak selalu sama.'],
    ['Pengguna berstatus aktif dengan login terakhir >90 hari', users.filter((u) => u.status === 'active' && u.last_login_date && days(u.last_login_date, AS_OF) > 90).length, 'Pakai aktivitas dari event, bukan status.'],
    ['Peran admin berbeda dari flag is_admin', users.filter((u) => (u.role === 'admin') !== u.is_admin).length, 'Komposisi tim memakai kolom role.'],
    ['Pengguna tanpa perusahaan', users.filter((u) => !u.company_id).length, 'Tetap termasuk dalam keseluruhan pengguna.'],
    ['Event tanpa perusahaan di sumber', events.filter((e) => !e.source_company_id).length, 'Atribusikan melalui pemilik pengguna.'],
    ['Event tetap tanpa perusahaan setelah atribusi', events.filter((e) => !e.company_id).length, 'Tidak dipakai dalam skor akun.'],
    ['Langganan tanpa riwayat bayar', subscriptions.filter((s) => !payments.some((p) => p.sub_id === s.sub_id)).length, 'Bukan bukti tunggakan.'],
  ];
  const contractMrr = mrr(subs.filter((s) => !s.end_date || s.end_date > asOf));
  const filters = Object.fromEntries(Object.entries({
    plan: [subscriptions, 'plan_type'], industry: [companies, 'industry'], size: [companies, 'company_size'],
    city: [companies, 'city'], source: [companies, 'acquisition_source'], status: [subscriptions, 'status'], method: [payments, 'payment_method'],
  }).map(([key, [rows, field]]) => [key, [...new Set(rows.map(by(field)).filter(Boolean))].sort()]));
  const months = [];
  const firstMonth = subs.map(by('start_date')).sort()[0]?.slice(0, 7);
  if (firstMonth) {
    const cursor = new Date(firstMonth + '-01');
    while (cursor.toISOString().slice(0, 7) <= asOf.slice(0, 7)) {
      const month = cursor.toISOString().slice(0, 7);
      cursor.setUTCMonth(cursor.getUTCMonth() + 1);
      const cutoff = month === asOf.slice(0, 7) ? asOf : shift(cursor.toISOString().slice(0, 10), -1);
      if (month >= from.slice(0, 7) && month <= to.slice(0, 7)) {
        months.push([month, mrr(subs.filter((s) => s.start_date <= cutoff && (!s.end_date || s.end_date > cutoff)))]);
      }
    }
  }
  const movements = subs.filter((s) => inPeriod(s.start_date) || inPeriod(s.end_date));
  const movementMonths = [...new Set(movements.flatMap((s) => [s.start_date, s.end_date].filter(inPeriod).map((d) => d.slice(0, 7))))].sort();
  const movementRows = movementMonths.map((month) => [
    month,
    mrr(movements.filter((s) => inPeriod(s.start_date) && s.start_date.startsWith(month))),
    mrr(churned.filter((s) => inPeriod(s.end_date) && s.end_date.startsWith(month))),
    mrr(paused.filter((s) => inPeriod(s.end_date) && s.end_date.startsWith(month))),
  ]);
  const retention = group(subs, monthly('start_date')).sort(([a], [b]) => a.localeCompare(b)).map(([month, rows]) => {
    const start = new Date(month + '-01');
    const values = Array.from({ length: 13 }, (_, offset) => {
      const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + offset + 1, 0)).toISOString().slice(0, 10);
      return end > asOf ? null : ratio(rows.filter((s) => !s.end_date || s.end_date > end).length, rows.length);
    });
    return [month, rows.length, ...values];
  });
  const usageHours = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((day) => [day, ...Array(24).fill(0)]);
  for (const event of periodEvents) {
    const day = new Date(event.event_date).getUTCDay();
    const hour = Number(event.event_time?.slice(0, 2));
    if (usageHours[day] && Number.isInteger(hour) && hour >= 0 && hour < 24) usageHours[day][hour + 1]++;
  }
  return { asOf, maxAsOf: AS_OF, filters, pages: {
    ringkasan: page([
      kpi('MRR aktif', activeMrr, 'money'), kpi('ARR', activeMrr * 12, 'money'),
      kpi('Akun dengan langganan aktif', activeAccounts), kpi('ARPA', ratio(activeMrr, activeAccounts), 'money'),
      kpi('Proporsi langganan churned', ratio(churned.length, subs.length), 'percent'),
      kpi('Pembayaran sukses', ratio(successful.length, paid.length), 'percent'),
    ], [chart('MRR kontrak per akhir bulan', months, 'money', 'line'), chart('MRR aktif per paket', aggregate(active, by('plan_type'), mrr), 'money'),
      { ...chart('Pergerakan MRR kontrak', movementRows, 'money', 'stacked'), series: ['Baru', 'Churn', 'Paused'] }], [],
    [inactiveAccounts.length + ' akun berlangganan aktif belum mencatat event dalam 30 hari.', outstanding.length + ' pembayaran gagal atau tertunda pada periode terpilih.', 'MRR kontrak historis memakai tanggal mulai/akhir; KPI snapshot memakai status pada tanggal data.']),
    penagihan: page([
      kpi('Kas masuk', cash(successful), 'money'), kpi('Nominal gagal / tertunda', cash(outstanding), 'money'),
      kpi('Pembayaran sukses', ratio(successful.length, paid.length), 'percent'),
    ], [chart('Kas masuk per bulan', timeline(successful, monthly('payment_date'), cash), 'money', 'line'), chart('Status pembayaran', aggregate(paid, by('status')))],
    [table('Tingkat gagal per metode', ['Metode', 'Percobaan (n)', 'Gagal', 'Tingkat gagal'], group(paid, by('payment_method')).map(([label, rows]) => [label, rows.length, rows.filter((p) => p.status === 'failed').length, ratio(rows.filter((p) => p.status === 'failed').length, rows.length)]), { 3: 'percent' }),
      table('Daftar penagihan', ['Akun', 'Tanggal', 'Metode', 'Status', 'Nominal'], outstanding.sort((a, b) => b.payment_date.localeCompare(a.payment_date)).map((p) => [companyName(p), p.payment_date, p.payment_method, p.status, p.amount_idr]), { 4: 'money' })],
    ['Kas masuk dihitung dari pembayaran sukses; tidak diproyeksikan dari MRR. Data 2025 hanya Januari–Februari.']),
    pelanggan: page([kpi('Perusahaan dalam cakupan', scopedCompanies.length), kpi('Porsi MRR 10 akun terbesar',
      ratio(totalMrrByAccount.slice(0, 10).reduce((total, [, value]) => total + value, 0), activeMrr), 'percent')],
    [['industry', 'Industri'], ['company_size', 'Ukuran'], ['city', 'Kota']].flatMap(([field, label]) => [
      chart('MRR aktif · ' + label, aggregate(active, (s) => companyProfiles.get(s.company_id)?.[field], mrr).slice(0, 10), 'money'),
      chart('Jumlah akun · ' + label, aggregate(scopedCompanies, by(field)).slice(0, 10)),
    ]), [table('Kanal akuisisi', ['Kanal', 'Akun', 'MRR aktif', 'Churn', 'Langganan (n)'], acquisition, { 2: 'money', 3: 'percent' }),
      table('10 akun teratas', ['Akun', 'MRR aktif'], totalMrrByAccount.slice(0, 10).map(([id, value]) => [companyNames.get(id), value]), { 1: 'money' })],
    ['Persentase churn per kanal bersifat indikatif; perhatikan jumlah langganan (n).']),
    langganan: page([
      kpi('Aktif', active.length), kpi('Churned', churned.length), kpi('Paused', paused.length),
      kpi('MRR churn', mrr(churned), 'money'), kpi('MRR paused', mrr(paused), 'money'),
    ], [chart('Alasan churn', churnReasons.map(([label, n]) => [label, n])), chart('Durasi langganan churned', duration),
      chart('Churn menurut bulan akhir', timeline(churned.filter((s) => inPeriod(s.end_date)), monthly('end_date')), undefined, 'line')],
    [table('Alasan churn dan MRR', ['Alasan', 'Jumlah', 'MRR hilang'], churnReasons, { 2: 'money' }),
      table('Churn per paket', ['Paket', 'Langganan (n)', 'Churn'], group(subs, by('plan_type')).map(([label, rows]) => [label, rows.length, ratio(rows.filter((s) => statusAt(s) === 'churned').length, rows.length)]), { 2: 'percent' }),
      table('Churn per kanal', ['Kanal', 'Langganan (n)', 'Churn'], acquisition.map(([label, , , churn, n]) => [label, n, churn]), { 2: 'percent' }),
      table('Retensi kontrak per kohort', ['Kohort', 'Langganan', ...Array.from({ length: 13 }, (_, i) => 'B' + i)], retention,
        Object.fromEntries(Array.from({ length: 13 }, (_, i) => [i + 2, 'percent']))),
      table('Langganan paused', ['Akun', 'Paket', 'MRR'], paused.map((s) => [companyName(s), s.plan_type, s.mrr_idr]), { 2: 'money' })],
    ['Churn snapshot adalah proporsi sepanjang dataset, bukan churn bulanan. Kohort menggunakan tanggal kontrak; bulan belum teramati ditampilkan kosong.']),
    penggunaan: page([kpi('Event pada periode', periodEvents.length), kpi('Akun aktif 30 hari', countDistinct(recent, 'company_id')),
      kpi('Akun aktif tanpa event 30 hari', inactiveAccounts.length),
      kpi('Event pemakaian fitur per pengguna aktif 30 hari', ratio(recent.filter((e) => e.event_type === 'feature_used').length, activeUsers.size))],
    [chart('Event per bulan', timeline(periodEvents, monthly('event_date')), undefined, 'line'), chart('Jenis event · 30 hari', aggregate(recent, by('event_type')))],
    [table('Jam penggunaan', ['Hari', ...Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))], usageHours),
      table('Akun tanpa aktivitas 30 hari', ['Akun', 'MRR', 'Skor', 'Event', 'Tindakan'], inactiveAccounts, { 1: 'money' })],
    ['Event terkonsentrasi di Nov 2024–Feb 2025. Tren historis tidak membuktikan pertumbuhan pemakaian.']),
    pengguna: page([kpi('Pengguna', scopedUsers.length), kpi('Aktif dari event 30 hari', activeUsers.size),
      kpi('Berstatus active', scopedUsers.filter((u) => u.status === 'active').length)],
    [chart('Komposisi peran', aggregate(scopedUsers, by('role'))), chart('Hari sejak login terakhir', aggregate(scopedUsers, (u) => {
      const elapsed = days(u.last_login_date, asOf);
      return !Number.isFinite(elapsed) || elapsed < 0 ? 'Tidak diketahui' : elapsed <= 30 ? '0–30 hari' : elapsed <= 90 ? '31–90 hari' : '>90 hari';
    }))], [table('Pengguna per akun', ['Akun', 'Jumlah pengguna'], aggregate(scopedUsers, companyName))],
    ['Peran memakai role. Status pengguna tidak dipakai sebagai definisi aktif.']),
    tindakan: page([kpi('Akun aktif tanpa event 30 hari', inactiveAccounts.length), kpi('MRR kontrak berdasarkan tanggal', contractMrr, 'money'),
      kpi('Selisih terhadap MRR aktif', contractMrr - activeMrr, 'money')], [],
    [table('Akun yang perlu ditangani', ['Akun', 'MRR', 'Skor', 'Event 30 hari', 'Tindakan'], risks.slice(0, 25), { 1: 'money' }),
      table('Kualitas data · seluruh snapshot', ['Temuan', 'Jumlah', 'Penanganan'], quality)],
    ['Prioritas = MRR × (100 − skor). Skor: aktivitas 40, keluasan 20, pembayaran 25, dan 15 dikurangi sinyal negatif. Ini heuristik, bukan prediksi.',
      'Tidak tersedia CAC, riwayat perubahan paket, atau nama fitur; LTV:CAC, ROI kanal, dan NRR akurat tidak dihitung.']),
  } };
}
