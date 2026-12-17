import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChartCard, Grid, Kpi, Kpis } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { bar, line } from '../lib/charts.js';
import { readDashboardFile } from '../lib/dashboardFile.js';
import { nf } from '../lib/format.js';
import { useTheme } from '../lib/theme.jsx';
import { useCompanies } from '../lib/companies.jsx';

const models = { umum: 'Umum', saas: 'SaaS / Langganan', restoran: 'Restoran / F&B' };

function Result({ result }) {
  const { t: tokens } = useTheme();
  const countOnly = result.mapping && !result.mapping.value;
  const chart = (entries) => ({
    labels: entries.map(([label]) => label),
    sets: [{ label: result.labels.value, data: entries.map(([, value]) => value) }],
  });
  return <>
    {result.mapping && <p>
      Sheet: <strong>{result.sheet}</strong>
      {result.mapping.value ? ' · Nilai: ' + result.mapping.value : ' · Tidak ada kolom angka yang cocok; dashboard menghitung baris.'}
      {result.mapping.date && ' · Tanggal: ' + result.mapping.date}
      {result.mapping.category && ' · Kategori: ' + result.mapping.category}
    </p>}
    <Kpis>
      <Kpi label={'Jumlah ' + result.labels.value} value={nf(result.total, 2)} />
      {!countOnly && <Kpi label="Rata-rata per baris valid" value={nf(result.total / result.valid, 2)} />}
      {!countOnly && <Kpi label="Baris dengan nilai valid" value={nf(result.valid) + ' / ' + nf(result.count)} />}
    </Kpis>
    <Grid>
      {!!result.trend.length && <ChartCard title="Tren bulanan" chart={() => line(tokens, chart(result.trend))} />}
      {!!result.ranking.length && <ChartCard title={'Peringkat ' + result.labels.category} chart={() => bar(tokens, { ...chart(result.ranking), horiz: true })} />}
    </Grid>
  </>;
}

export function Examples() {
  const { id } = useParams();
  const { list } = useCompanies();
  const [state, setState] = useState({});
  useEffect(() => {
    let active = true;
    setState({});
    api.examples(id).then((data) => active && setState({ data })).catch((err) => active && setState({ error: err.message }));
    return () => { active = false; };
  }, [id]);
  const { data, error } = state;
  return <section className="wrap">
    <h1>{id ? data?.name || 'Dashboard' : 'Portofolio Dashboard'}</h1>
    {id && <Link to="/contoh">Semua dashboard</Link>}
    {!id && !!list?.some((company) => company.hasData) && <section>
      <h2>E-commerce</h2>
      <ul>{list.filter((company) => company.hasData).map((company) => (
        <li key={company.slug}><Link to={`/${company.slug}/ringkasan`}>{company.name}</Link></li>
      ))}</ul>
    </section>}
    {error && <p role="alert">{error}</p>}
    {!data && !error && <p>Memuat…</p>}
    {data && (id ? <>
      <p>{models[data.result.model]}</p>
      <Result result={data.result} />
    </> : Object.entries(models).map(([model, label]) => {
      const items = data.filter((item) => item.result.model === model);
      return !!items.length && <section key={model}>
        <h2>{label}</h2>
        <ul>{items.map((item) => (
          <li key={item._id}><Link to={'/contoh/' + item._id}>{item.name}</Link></li>
        ))}</ul>
      </section>;
    }))}
    {!id && data?.length === 0 && list && !list.some((company) => company.hasData) && <p>Belum ada dashboard yang diterbitkan.</p>}
  </section>;
}

export function DashboardUpload() {
  const navigate = useNavigate();
  const [model, setModel] = useState('');
  const [sheets, setSheets] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [authorized, setAuthorized] = useState(false);

  async function unlock(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.adminAccess(key);
      setAuthorized(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function preview(nextModel, getSheets) {
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const data = await getSheets();
      setSheets(data);
      setResult(await api.previewExample({ model: nextModel, sheets: data }, key));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function publish(event) {
    event.preventDefault();
    if (!result || busy) return;
    setBusy(true);
    setError('');
    try {
      const saved = await api.publishExample({ model, sheets, name }, key);
      navigate('/contoh/' + saved.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  if (!authorized) return <section className="wrap">
    <h1>Akses admin</h1>
    <form className="dataset-form" onSubmit={unlock}>
      <label>Kunci admin<input type="password" value={key} autoComplete="off" onChange={(e) => setKey(e.target.value)} /></label>
      <button className="chip" disabled={!key || busy}>Masuk</button>
    </form>
    {error && <p role="alert">{error}</p>}
  </section>;

  return <section className="wrap">
    <h1>Terbitkan dashboard</h1>
    <p>Data sumber disimpan privat. Pengunjung hanya melihat hasil yang diterbitkan.</p>
    <form className="dataset-form" onSubmit={publish}>
      <label>Model bisnis
        <select value={model} disabled={busy} onChange={(e) => {
          const next = e.target.value;
          setModel(next);
          setResult(null);
          if (next && sheets) preview(next, () => sheets);
        }}>
          <option value="">Pilih model</option>
          {Object.entries(models).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <label>File CSV atau JSON (maks. 6 MB)
        <input type="file" accept=".csv,.json" disabled={!model || busy} onChange={(e) => {
          const file = e.target.files[0];
          if (!file) return;
          e.target.value = '';
          setSheets(null);
          preview(model, () => readDashboardFile(file));
        }} />
      </label>
      <label>Judul dashboard<input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /></label>
      <button type="submit" className="chip" disabled={!result || !name.trim() || busy}>Terbitkan dashboard</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {busy && <p role="status">Memproses data…</p>}
    {result && <Result result={result} />}
  </section>;
}

