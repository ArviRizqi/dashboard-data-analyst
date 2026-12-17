import { useState } from 'react';
import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import { DashboardUpload, Examples } from './pages/DatasetExamples.jsx';
import Sidebar from './components/Sidebar.jsx';
import CompanyDashboard from './CompanyDashboard.jsx';
import DatalajuDashboard from './pages/DatalajuDashboard.jsx';
import AdyaraksaDashboard from './pages/AdyaraksaDashboard.jsx';

export default function App() {
  const [menu, setMenu] = useState(false);
  return (
    <div className="app">
      <button className="menu-btn" onClick={() => setMenu((v) => !v)} aria-expanded={menu} aria-label="Buka daftar perusahaan">
        <span aria-hidden="true">☰</span> Perusahaan
      </button>
      {menu && <div className="scrim" onClick={() => setMenu(false)} />}
      <Sidebar open={menu} onClose={() => setMenu(false)} />
      <div className="content">
        <Routes>
          <Route path="/" element={<Navigate to="/gayanara/ringkasan" replace />} />
          <Route path="/coba" element={<Navigate to="/" replace />} />
          <Route path="/admin" element={<DashboardUpload />} />
          <Route path="/contoh" element={<Examples />} />
          <Route path="/contoh/:id" element={<Examples />} />
          <Route path="/datalaju/:page" element={<DatalajuDashboard />} />
          <Route path="/adyaraksa-hr/:page" element={<AdyaraksaDashboard />} />
          <Route path="/:slug" element={<RedirectToSummary />} />
          <Route path="/:slug/:page" element={<CompanyDashboard />} />
        </Routes>
      </div>
    </div>
  );
}

function RedirectToSummary() {
  const { slug } = useParams();
  return <Navigate to={`/${slug}/ringkasan`} replace />;
}
