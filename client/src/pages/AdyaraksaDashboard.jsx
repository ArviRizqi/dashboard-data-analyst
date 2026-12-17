import { AnalyticsDashboard } from './DatalajuDashboard.jsx';
import { api } from '../lib/api.js';
import { adyaraksaDecisions } from '../lib/decisions.js';

const tabs = {
  ringkasan: 'Ringkasan', organisasi: 'Struktur Organisasi', atrisi: 'Atrisi & Retensi',
  kehadiran: 'Kehadiran', kinerja: 'Kinerja', kompensasi: 'Kompensasi',
  tindakan: 'Tindakan & Kualitas Data',
};
const filters = {
  division: 'Divisi', dept: 'Departemen', city: 'Kota', status: 'Status karyawan',
  gender: 'Gender', education: 'Pendidikan', tenure: 'Masa kerja', period: 'Periode penilaian',
};

export default function AdyaraksaDashboard() {
  return <AnalyticsDashboard title="Adyaraksa HR" subtitle="People Analytics" slug="adyaraksa-hr"
    tabs={tabs} filterLabels={filters} decisions={adyaraksaDecisions} load={api.adyaraksa}
    dateFields={{ from: 'Kehadiran mulai', to: 'Kehadiran hingga' }} />;
}
