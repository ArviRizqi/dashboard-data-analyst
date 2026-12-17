const aliases = {
  umum: { value: ['nilai', 'value', 'amount', 'total', 'revenue', 'jumlah'], category: ['kategori', 'category', 'type', 'jenis', 'segmen'] },
  saas: { value: ['mrr', 'monthly_recurring_revenue', 'monthly_fee', 'subscription_amount', 'revenue', 'amount', 'total'], category: ['plan', 'plan_name', 'subscription_plan', 'paket', 'tier'] },
  restoran: { value: ['net_sales', 'total_sales', 'sales', 'penjualan', 'revenue', 'grand_total', 'order_total', 'total_amount', 'total', 'amount', 'subtotal'], category: ['outlet', 'outlet_name', 'cabang', 'branch', 'store', 'menu_item', 'category'] },
};

const normalize = (name) => name.toLowerCase().replace(/[^a-z0-9]/g, '');
const dateAliases = ['date', 'tanggal', 'orderdate', 'transactiondate', 'startdate', 'createdat', 'period', 'month'];
const identifier = (name) => /(^|[^a-z])(id|code|kode|sku)([^a-z]|$)|^(kode|nomor|postal|zip|phone|telepon)|^(year|tahun)$/i.test(name) ||
  /(?:Id|ID)$/.test(name);

export function numeric(raw) {
  return typeof raw === 'number' && Number.isFinite(raw) ? raw :
    typeof raw === 'string' && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw.trim()) &&
      Number.isFinite(Number(raw)) ? Number(raw) : null;
}

export function monthOf(value) {
  if (typeof value !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])(?:$|-\d{2}(?:$|T))/.test(value)) return null;
  if (value.length === 7) return value;
  const day = value.slice(0, 10);
  if (!Number.isFinite(Date.parse(value)) || new Date(day).toISOString().slice(0, 10) !== day) return null;
  return value.slice(0, 7);
}

export function inferSheet(model, sheets) {
  const hints = aliases[model];
  let best = null;
  for (const [sheet, rows] of Object.entries(sheets)) {
    if (!Array.isArray(rows) || rows.some((row) => !row || Array.isArray(row) || typeof row !== 'object')) {
      throw new Error('Setiap sheet harus berupa array objek.');
    }
    if (!rows.length) continue;
    const sample = Array.from({ length: Math.min(rows.length, 1000) }, (_, i) =>
      rows[Math.floor(i * rows.length / Math.min(rows.length, 1000))]);
    const profiles = new Map();
    for (const row of sample) {
      for (const [name, value] of Object.entries(row)) {
        if (!['number', 'string'].includes(typeof value) || !String(value).trim()) continue;
        if (!profiles.has(name)) profiles.set(name, { name, count: 0, numbers: 0, dates: 0, unique: new Set() });
        const p = profiles.get(name);
        p.count++;
        p.numbers += Number(numeric(value) !== null);
        p.dates += Number(monthOf(value) !== null);
        p.unique.add(String(value));
      }
    }
    const columns = [...profiles.values()];
    function choose(hintNames, eligible, fallback) {
      const candidates = columns.filter(eligible);
      for (const hint of hintNames) {
        const match = candidates.find((column) => normalize(column.name) === normalize(hint));
        if (match) return { name: match.name, score: 10 };
      }
      const match = candidates.filter(fallback).sort((a, b) => b.count - a.count)[0];
      return match ? { name: match.name, score: 1 } : { name: null, score: 0 };
    }
    const value = choose(hints.value, (p) => p.numbers / p.count >= 0.8 && !identifier(p.name), () => true);
    const date = choose(dateAliases, (p) => p.dates / p.count >= 0.8, () => true);
    const category = choose(hints.category,
      (p) => p.name !== value.name && p.name !== date.name && !identifier(p.name),
      (p) => p.numbers === 0 && p.unique.size < p.count && p.unique.size <= 50);
    const score = value.score * 5 + date.score + category.score;
    if (!best || score > best.score || (score === best.score && rows.length > best.rows.length)) {
      best = { sheet, rows, score, mapping: { value: value.name, date: date.name, category: category.name } };
    }
  }
  if (!best) throw new Error('File tidak berisi baris data yang bisa ditampilkan.');
  return best;
}
