import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import PublicLayout from './components/public/PublicLayout';
import OperatorLayout from './components/operator/OperatorLayout';
import AdminLayout from './components/admin/AdminLayout';
import RouteErrorBoundary from './components/RouteErrorBoundary';
import { PENGAWAS_ZONE } from './constants/zones';
import NotFound from './pages/NotFound';

function PageFallback() {
  return (
    <div className="min-h-[40vh] flex items-center justify-center">
      <div className="text-[13px] font-bold text-faded animate-pulse">Memuat halaman...</div>
    </div>
  );
}

function Zone({ children }) {
  return (
    <RouteErrorBoundary>
      <Suspense fallback={<PageFallback />}>{children}</Suspense>
    </RouteErrorBoundary>
  );
}

// Zona Publik
const HomePage = lazy(() => import('./pages/public/HomePage'));
const Leaderboard = lazy(() => import('./pages/public/Leaderboard'));
const MadrasahDetail = lazy(() => import('./pages/public/MadrasahDetail'));
const Tentang = lazy(() => import('./pages/public/Tentang'));

// Zona Auth
const Login = lazy(() => import('./pages/auth/Login'));
const Daftar = lazy(() => import('./pages/auth/Daftar'));
const GantiPassword = lazy(() => import('./pages/auth/GantiPassword'));

// Zona Operator
const OperatorDashboard = lazy(() => import('./pages/operator/Dashboard'));
const InputCapaian = lazy(() => import('./pages/operator/InputCapaian'));
const ArsipPeriode = lazy(() => import('./pages/operator/ArsipPeriode'));
const ProfilMadrasah = lazy(() => import('./pages/operator/ProfilMadrasah'));
const OperatorNotifikasi = lazy(() => import('./pages/operator/Notifikasi'));
const Panduan = lazy(() => import('./pages/operator/Panduan'));
const AkunSaya = lazy(() => import('./pages/operator/AkunSaya'));

// Zona Admin
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'));
const AntreanValidasi = lazy(() => import('./pages/admin/AntreanValidasi'));
const ManajemenPeriode = lazy(() => import('./pages/admin/ManajemenPeriode'));
const KonfigurasiBobot = lazy(() => import('./pages/admin/KonfigurasiBobot'));
const ManajemenAkun = lazy(() => import('./pages/admin/ManajemenAkun'));
const ExportLaporan = lazy(() => import('./pages/admin/ExportLaporan'));
const AdminPengumuman = lazy(() => import('./pages/admin/Pengumuman'));
const DaftarPengumuman = lazy(() => import('./components/shared/DaftarPengumuman'));
const AuditLog = lazy(() => import('./pages/admin/AuditLog'));
const AdminNotifikasi = lazy(() => import('./pages/admin/Notifikasi'));
const MonitoringPengawas = lazy(() => import('./pages/admin/MonitoringPengawas'));

// Zona Pengawas — memakai ulang shell & halaman Admin dengan apiBase /api/pengawas
const PengawasDashboard = lazy(() => import('./pages/pengawas/Dashboard'));
const MadrasahBinaan = lazy(() => import('./pages/pengawas/MadrasahBinaan'));
const RiwayatValidasi = lazy(() => import('./pages/pengawas/RiwayatValidasi'));
const ProfilPengawas = lazy(() => import('./pages/pengawas/Profil'));
const PA = PENGAWAS_ZONE.api;

function AppRoutes() {
  return (
    <Routes>
      {/* Zona Publik — semua route dibungkus PublicLayout (Navbar + dot-pattern + Footer) */}
      <Route element={<PublicLayout activePeriod="2026/2027" />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/tentang" element={<Tentang />} />
        <Route path="/leaderboard" element={<Leaderboard />} />
        <Route path="/madrasah/:slug" element={<MadrasahDetail />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      {/* Auth — TANPA PublicLayout (split standalone) */}
      <Route path="/login" element={<Login />} />
      <Route path="/daftar" element={<Daftar />} />
      <Route path="/ganti-password" element={<Zone><GantiPassword /></Zone>} />

      {/* Zona Operator — layout terpisah, protected operator */}
      <Route path="/operator" element={<ProtectedRoute role="operator"><OperatorLayout /></ProtectedRoute>}>
        <Route index element={<Zone><OperatorDashboard /></Zone>} />
        <Route path="input" element={<Zone><InputCapaian /></Zone>} />
        <Route path="arsip" element={<Zone><ArsipPeriode /></Zone>} />
        <Route path="riwayat" element={<Navigate to="/operator/input" replace />} />
        <Route path="hapus-data" element={<Navigate to="/operator/input" replace />} />
        <Route path="profil" element={<Zone><ProfilMadrasah /></Zone>} />
        <Route path="akun" element={<Zone><AkunSaya /></Zone>} />
        <Route path="notifikasi" element={<Zone><OperatorNotifikasi /></Zone>} />
        <Route path="panduan" element={<Zone><Panduan /></Zone>} />
        <Route path="*" element={<NotFound />} />
      </Route>

      {/* Zona Admin — protected admin */}
      <Route path="/admin" element={<ProtectedRoute role="admin"><AdminLayout /></ProtectedRoute>}>
        <Route index element={<Zone><AdminDashboard /></Zone>} />
        <Route path="validasi" element={<Zone><AntreanValidasi /></Zone>} />
        <Route path="validasi/:id" element={<Zone><AntreanValidasi /></Zone>} />
        <Route path="hapus-data" element={<Zone><AntreanValidasi key="hapus" initialTab="hapus" /></Zone>} />
        <Route path="periode" element={<Zone><ManajemenPeriode /></Zone>} />
        <Route path="bobot" element={<Zone><KonfigurasiBobot /></Zone>} />
        <Route path="akun" element={<Zone><ManajemenAkun /></Zone>} />
        <Route path="laporan" element={<Zone><ExportLaporan /></Zone>} />
        <Route path="audit-log" element={<Zone><AuditLog /></Zone>} />
        <Route path="notifikasi" element={<Zone><AdminNotifikasi /></Zone>} />
        <Route path="pengawas" element={<Zone><MonitoringPengawas /></Zone>} />
        <Route path="pengumuman" element={<Zone><AdminPengumuman /></Zone>} />
        <Route path="*" element={<NotFound />} />
      </Route>

      {/* Zona Pengawas — protected pengawas; data dibatasi madrasah binaan di backend */}
      <Route path="/pengawas" element={<ProtectedRoute role="pengawas"><AdminLayout zone={PENGAWAS_ZONE} /></ProtectedRoute>}>
        <Route index element={<Zone><PengawasDashboard /></Zone>} />
        <Route path="validasi" element={<Zone><AntreanValidasi key="validasi" apiBase={PA} /></Zone>} />
        <Route path="hapus-data" element={<Zone><AntreanValidasi key="hapus" apiBase={PA} initialTab="hapus" /></Zone>} />
        <Route path="riwayat" element={<Zone><RiwayatValidasi /></Zone>} />
        <Route path="binaan" element={<Zone><MadrasahBinaan key="binaan" view="binaan" /></Zone>} />
        <Route path="belum-aktif" element={<Zone><MadrasahBinaan key="belum-aktif" view="belum-aktif" /></Zone>} />
        <Route path="leaderboard" element={<Zone><MadrasahBinaan key="leaderboard" view="leaderboard" /></Zone>} />
        <Route path="laporan" element={<Zone><ExportLaporan apiBase={PA} periodeUrl={PENGAWAS_ZONE.periodeUrl} /></Zone>} />
        <Route path="profil" element={<Zone><ProfilPengawas /></Zone>} />
        <Route path="pengumuman" element={<Zone><DaftarPengumuman api={PA} /></Zone>} />
        <Route path="notifikasi" element={<Zone><AdminNotifikasi zone={PENGAWAS_ZONE} /></Zone>} />
        <Route path="*" element={<NotFound />} />
      </Route>

      {/* Global fallback — untuk path benar-benar tidak dikenal di luar semua shell */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

export default AppRoutes;
