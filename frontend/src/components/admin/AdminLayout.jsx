import { useState, useEffect, useCallback } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import PengumumanPopup from '../shared/PengumumanPopup';
import { usePengumuman } from '../../lib/pengumuman';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';
import { sharedFlight, getKey } from '../../lib/singleFlight';
import { ADMIN_ZONE } from '../../constants/zones';

/** Shell panel Admin & Pengawas — beda zona hanya di prefix route/API dan menu (constants/zones). */
export default function AdminLayout({ zone = ADMIN_ZONE }) {
  const [drawer, setDrawer] = useState(false);
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [pendingValidasi, setPendingValidasi] = useState(0);
  const [namaPeriode, setNamaPeriode] = useState('—');
  // hanya zona penerima (Pengawas) yang memuat pengumuman; Admin pembuatnya
  const { list: pengumuman } = usePengumuman(zone.terimaPengumuman ? zone.api : null);
  const adaBaru = pengumuman.some((p) => p.tayang);

  const admin = { nama: user?.name || user?.namaLengkap || '-', nip: user?.nip || '-' };

  // Badge antrean "menunggu" — real-time dari backend (payload minimal: limit=1, pakai total)
  // `dedupe` hanya untuk pemuatan awal/route-change: StrictMode + halaman admin yang
  // memuat URL sama (Dashboard) → satu request. `refreshPending` yang dipanggil
  // setelah approve/reject sengaja TIDAK di-dedup (harus pasca-mutasi).
  const fetchPending = useCallback(async ({ dedupe = false } = {}) => {
    const p = `${zone.api}/validasi?status=menunggu&page=1&limit=1`;
    try {
      const res = dedupe
        ? await sharedFlight.run(getKey(p), () => apiFetch(p, { auth: true }))
        : await apiFetch(p, { auth: true });
      setPendingValidasi(res?.total ?? 0);
    } catch {
      // gagal load → 0 (badge tersembunyi), layout tidak rusak
      setPendingValidasi(0);
    }
  }, [zone.api]);

  // Periode aktif untuk label Sidebar/TopBar — sharedFlight memakai URL yang sama
  // dengan Dashboard admin, jadi keduanya berbagi satu request saat konkuren.
  useEffect(() => {
    let ignore = false;
    sharedFlight.run(getKey(zone.periodeUrl), () => apiFetch(zone.periodeUrl, { auth: true }))
      .then((res) => {
        if (ignore) return;
        const list = Array.isArray(res?.data) ? res.data : [];
        const aktif = list.find((p) => p.status === 'aktif');
        setNamaPeriode(aktif?.namaPeriode || '—');
      })
      .catch(() => {});
    return () => { ignore = true; };
  }, [zone.periodeUrl]);

  // Re-fetch badge: mount, ganti route, window focus, polling ringan
  useEffect(() => {
    fetchPending({ dedupe: true }); // eslint-disable-line react-hooks/set-state-in-effect -- async fn; setState di promise callback (docs: eslint-react)
    const onFocus = () => fetchPending();
    window.addEventListener('focus', onFocus);
    const iv = setInterval(fetchPending, 60000);
    return () => {
      window.removeEventListener('focus', onFocus);
      clearInterval(iv);
    };
  }, [fetchPending, pathname]);

  return (
    <div className="min-h-[100dvh] bg-transparent flex">
      <aside className="hidden lg:flex w-[280px] shrink-0 sticky top-0 h-[100dvh] overflow-hidden">
        <div className="w-full">
          <Sidebar zone={zone} admin={admin} periode={namaPeriode} pendingValidasi={pendingValidasi} adaPengumuman={adaBaru} />
        </div>
      </aside>
      {user?.id && <PengumumanPopup userId={user.id} list={pengumuman} />}
      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setDrawer(false)} />
          <div className="absolute left-0 top-0 bottom-0 w-[300px] bg-white shadow-float">
            <Sidebar zone={zone} admin={admin} periode={namaPeriode} pendingValidasi={pendingValidasi} onNavigate={() => setDrawer(false)} adaPengumuman={adaBaru} />
          </div>
        </div>
      )}
      <div className="flex-1 flex flex-col min-w-0 min-h-[100dvh]">
        <TopBar zone={zone} onMenu={() => setDrawer(true)} periode={namaPeriode} adaPengumuman={adaBaru} />
        <main className="flex-1 p-4 lg:p-6 bg-transparent">
          <div className="max-w-[1100px] mx-auto">
            <Outlet context={{ refreshPending: fetchPending }} />
          </div>
        </main>
        <footer className="h-9 flex items-center justify-between px-4 lg:px-6 border-t-2 border-zinc-100 bg-white text-[11px] font-bold text-faded">
          <span>BIMA UNGGUL • {zone.label}</span>
          <span className="hidden sm:inline">Sek. Pendma • Kankemenag Kab. Pasuruan</span>
        </footer>
      </div>
    </div>
  );
}
