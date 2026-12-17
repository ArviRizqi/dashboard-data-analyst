import { useEffect, useState } from 'react';
import { Navigate, NavLink, useParams } from 'react-router-dom';
import { ChartCard, Grid, Kpi, Kpis, Panel } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { bar, line } from '../lib/charts.js';
import { nf, pc, rp, rpf } from '../lib/format.js';
import { useTheme } from '../lib/theme.jsx';
import DecisionSummary from '../components/DecisionSummary.jsx';
import { datalajuDecisions } from '../lib/decisions.js';

const tabs = {
  ringkasan: 'Ringkasan', penagihan: 'Penagihan', pelanggan: 'Pelanggan',
  langganan: 'Langganan & Churn', penggunaan: 'Penggunaan Produk', pengguna: 'Pengguna & Tim',
  tindakan: 'Tindakan & Kualitas Data',
};
const filterLabels = {
  plan: 'Paket', industry: 'Industri', size: 'Ukuran', city: 'Kota', source: 'Akuisisi',
  status: 'Status langganan', method: 'Metode bayar',
};

function display(value, format) {
  if (value == null) return '–';
  if (format === 'money') return Math.abs(value) >= 1e6 ? rp(value) : rpf(value);
  if (format === 'percent') return pc(value, 1);
  if (format === 'decimal') return nf(value, 2);
  return typeof value === 'number' ? nf(value) : value;
}

function downloadCsv(title, headers, rows) {
  const cell = (value) => {
    const text = typeof value === 'string' && /^[=+@\-\t\r\n]/.test(value) ? "'" + value : String(value ?? '');
    return '"' + text.replaceAll('"', '""') + '"';
  };
  const blob = new Blob(['\uFEFF', [headers, ...rows].map((row) => row.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = title.replace(/[^\w]+/g, '-').toLowerCase() + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function DataTable({ table }) {
  const heatmap = table.title === 'Jam penggunaan';
  const peak = heatmap ? Math.max(1, ...table.rows.flatMap((row) => row.slice(1))) : 1;
  return <Panel title={table.title} w="w12" maxHeight={450}>
    <button className="chip" onClick={() => downloadCsv(table.title, table.headers, table.rows)}>Ekspor CSV</button>
    {table.rows.length ? <table>
      <thead><tr>{table.headers.map((header) => <th key={header} scope="col">{header}</th>)}</tr></thead>
      <tbody>{table.rows.map((row, index) => <tr key={index}>
        {row.map((cell, col) => <td key={col} style={heatmap && col && cell ? {
          background: 'color-mix(in srgb, var(--accent) ' + Math.round(cell / peak * 35) + '%, transparent)',
        } : undefined}>{display(cell, table.formats[col])}</td>)}
      </tr>)}</tbody>
    </table> : <p>Tidak ada data untuk filter ini.</p>}
  </Panel>;
}

function DatalajuChart({ spec }) {
  const { t } = useTheme();
  const series = spec.series || [spec.title];
  const build = () => (spec.type === 'line' ? line : bar)(t, {
    labels: spec.points.map(([label]) => label),
    sets: series.map((label, index) => ({
      label, data: spec.points.map((row) => (spec.type === 'stacked' && index ? -row[index + 1] : row[index + 1])), pr: 2,
    })),
    stacked: spec.type === 'stacked',
    horiz: spec.type === 'bar',
    skip: spec.type !== 'bar',
    fmt: (value) => display(value, spec.format),
    axisFmt: spec.format === 'money' ? (value) => display(value, 'money') : undefined,
  });
  if (!spec.points.length) return null;
  return <ChartCard title={spec.title} w="w6" chart={build}
    foot={<button className="chip" onClick={() => downloadCsv(spec.title, ['Kategori', ...series], spec.points)}>Ekspor CSV</button>} />;
}

function Decision({ definition, view }) {
  const [question, indices, concern, narrative] = definition;
  const facts = indices.map((index) => view.kpis[index]).filter((metric) => metric?.value != null);
  const answer = narrative && facts.length === indices.length && facts.every((metric) => typeof metric.value === 'number')
    ? narrative(facts.map((metric) => display(metric.value, metric.format)))
    : facts.map((metric) => metric.label + ': ' + display(metric.value, metric.format)).join(' · ') + '.';
  return <DecisionSummary question={question} concern={concern} scope="mengikuti filter"
    answer={facts.length ? answer : 'Data dalam cakupan ini belum cukup untuk menjawab pertanyaan.'} />;
}

export function AnalyticsDashboard({ title, subtitle, slug, load, tabs, filterLabels, decisions, dateFields }) {
  const { page = 'ringkasan' } = useParams();
  const [filters, setFilters] = useState({});
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const request = new AbortController();
    setError('');
    setLoading(true);
    load(filters, request.signal).then((result) => {
      if (!request.signal.aborted) setData(result);
    }).catch((err) => {
      if (!request.signal.aborted) setError(err.message);
    }).finally(() => {
      if (!request.signal.aborted) setLoading(false);
    });
    return () => request.abort();
  }, [filters, load]);

  if (!Object.hasOwn(tabs, page)) return <Navigate to={`/${slug}/ringkasan`} replace />;
  const view = data?.pages[page];
  const set = (key, value) => setFilters((previous) => ({ ...previous, [key]: value }));
  return <section className="wrap">
    <header className="head">
      <h1>{title}</h1>
      <p>{subtitle}{data && ' · Data sintetis · Acuan ' + data.asOf}</p>
    </header>
    <nav className="tabs" aria-label={'Halaman ' + title}>
      {Object.entries(tabs).map(([key, label]) => <NavLink key={key} aria-selected={page === key} to={`/${slug}/${key}`}>{label}</NavLink>)}
    </nav>
    {data && <div className="filters">
      {Object.entries(dateFields).map(([key, label]) => (
        <label className="fg" key={key}>{label}
          <input type="date" value={filters[key] ?? (key === 'asOf' ? data.asOf : '')}
            max={key === 'asOf' ? data.maxAsOf : (filters.asOf || data.asOf)}
            onChange={(e) => set(key, e.target.value)} />
        </label>
      ))}
      {Object.entries(filterLabels).map(([key, label]) => <label className="fg" key={key}>{label}
        <select value={filters[key] || ''} onChange={(e) => set(key, e.target.value)}>
          <option value="">Semua</option>
          {data.filters[key].map((value) => <option key={value}>{value}</option>)}
        </select>
      </label>)}
      <button className="chip" onClick={() => setFilters({})}>Atur ulang</button>
    </div>}
    {loading && <p role="status">Memuat metrik {title}…</p>}
    {error && <p role="alert">{error}</p>}
    {!loading && !error && data?.privateGroup && <DecisionSummary question={decisions[page][0]}
      answer="Ringkasan tidak ditampilkan karena kelompok ini berisi kurang dari lima karyawan."
      concern={decisions[page][2]} />}
    {view && !loading && !error && <>
      <Decision definition={decisions[page]} view={view} />
      <Kpis>{view.kpis.map((metric) => <Kpi key={metric.label} label={metric.label} value={display(metric.value, metric.format)} />)}</Kpis>
      <Grid>{view.charts.map((spec) => <DatalajuChart key={spec.title} spec={spec} />)}
        {view.tables.map((item) => <DataTable key={item.title} table={item} />)}
      </Grid>
      {view.notes.map((note) => <p className="note" key={note}>{note}</p>)}
    </>}
  </section>;
}

export default function DatalajuDashboard() {
  return <AnalyticsDashboard title="Datalaju" subtitle="Dashboard kinerja SaaS B2B" slug="datalaju"
    tabs={tabs} filterLabels={filterLabels} decisions={datalajuDecisions} load={api.datalaju}
    dateFields={{ asOf: 'Tanggal acuan', from: 'Mulai periode', to: 'Akhir periode' }} />;
}

