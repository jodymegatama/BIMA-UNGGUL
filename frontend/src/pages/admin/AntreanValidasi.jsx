import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { CheckCircle, XCircle, ArrowCounterClockwise, Eye, WarningCircle, Link as LinkIcon } from 'phosphor-react';
import StatusBadge from '../../components/shared/StatusBadge';
import IconAction from '../../components/shared/IconAction';
import Tooltip from '../../components/shared/Tooltip';
import SkorPreview from '../../components/admin/SkorPreview';
import ReasonPopover from '../../components/shared/ReasonPopover';
import ConfirmPopover from '../../components/shared/ConfirmPopover';
import ValidasiFilterBar, { DEFAULT_FILTERS } from '../../components/admin/ValidasiFilterBar';
import ValidasiDrawer from '../../components/admin/ValidasiDrawer';
import DeleteRequestPanel from '../../components/admin/DeleteRequestPanel';
import DeleteRequestDrawer from '../../components/admin/DeleteRequestDrawer';
import { apiFetch } from '../../lib/api';
import { sharedFlight, getKey } from '../../lib/singleFlight';
import { createDeferredQueue } from '../../lib/deferredQueue';
import { ALASAN_TOLAK_VALIDASI, ALASAN_TOLAK_HAPUS } from '../../constants/alasan';
import { useAuth } from '../../context/AuthContext';

const APPROVE_DELAY = 5000; // jendela "Batalkan" sebelum persetujuan benar-benar dikirim
const TH = 'px-4 py-3 text-[11px] font-black tracking-wide text-faded uppercase';
const rtf = new Intl.RelativeTimeFormat('id', { numeric: 'auto' });

function relatif(iso) {
  const days = Math.round((new Date(iso) - Date.now()) / 86400000);
  if (Math.abs(days) >= 1) return rtf.format(days, 'day');
  const hours = Math.round((new Date(iso) - Date.now()) / 3600000);
  return hours === 0 ? 'baru saja' : rtf.format(hours, 'hour');
}

function mapApiRow(r) {
  return {
    id: r.id,
    madrasahNama: r.madrasah?.namaMadrasah || '-',
    madrasahKelompok: r.madrasah?.kelompok || '-',
    indikatorNama: r.indikator?.nama || '-',
    indikatorKode: r.indikator?.slug || r.indikator?.kode || '-',
    namaKegiatan: r.namaKegiatan || '-',
    institusi: r.institusi || '-',
    tahun: r.tahun ?? null, // tahun bukti (auto dari periode saat submit) — chip verifikasi
    tingkat: r.tingkatWilayah ? String(r.tingkatWilayah).charAt(0).toUpperCase() + String(r.tingkatWilayah).slice(1) : '-',
    catatan: r.catatan || '',
    linkBukti: r.linkBukti || null,
    periode: r.periode?.namaPeriode || '-',
    preview: r.skorPreview || null, // { delta, sebelum, sesudah, aturan, tanpaBobot } dari backend
    status: r.status ? r.status.charAt(0).toUpperCase() + r.status.slice(1) : 'Menunggu', // menunggu -> Menunggu
    tanggalSubmit: r.createdAt,
    alasan: r.alasanPenolakan || null,
    _raw: r,
  };
}
function mapDeleteRow(r) {
  const si = r.submissionItem || {};
  return {
    id: r.id,
    submissionItemId: r.submissionItemId || si.id,
    madrasahNama: si.madrasah?.namaMadrasah || '-',
    madrasahKelompok: si.madrasah?.kelompok || '-',
    indikatorNama: si.indikator?.nama || '-',
    indikatorKode: si.indikator?.slug || '-',
    namaKegiatan: si.namaKegiatan || '-',
    institusi: si.institusi || '-',
    skor: si.skorBaris ?? null,
    statusRequest: r.status === 'menunggu' ? 'Menunggu Persetujuan' : (r.status ? r.status.charAt(0).toUpperCase() + r.status.slice(1) : 'Menunggu Persetujuan'),
    alasan: r.alasan || '-',
    alasanAdmin: r.alasanAdmin || null,
    reviewedBy: r.reviewedBy?.name || null,
    reviewedAt: r.reviewedAt || null,
    requestedAt: r.createdAt || null,
    linkBukti: si.linkBukti || null,
    periode: si.periode?.namaPeriode || '-',
    _raw: r,
  };
}

// Alasan ikon nonaktif — tooltip menjelaskan kenapa aksi tidak berlaku untuk baris ini.
function disabledReasons(r) {
  if (r.pending) { const m = 'Sedang disimpan — klik Batalkan di notifikasi'; return { approve: m, reject: m, revoke: m }; }
  switch (r.status) {
    case 'Menunggu': return { revoke: 'Hanya untuk capaian yang sudah disetujui' };
    case 'Disetujui': return { approve: 'Sudah disetujui', reject: 'Gunakan tarik persetujuan' };
    case 'Ditolak': return { approve: 'Menunggu revisi operator (setujui ulang lewat detail)', reject: 'Sudah ditolak', revoke: 'Hanya untuk capaian yang sudah disetujui' };
    default: { const m = 'Masih draft operator'; return { approve: m, reject: m, revoke: m }; }
  }
}

/** Dipakai Admin (semua madrasah) & Pengawas (apiBase /api/pengawas → hanya madrasah binaan). */
export default function AntreanValidasi({ apiBase = '/api/admin', initialTab = 'validasi' }) {
  const { token } = useAuth();
  const { refreshPending } = (useOutletContext() || {});
  const [activeTab, setActiveTab] = useState(initialTab); // 'validasi' | 'hapus'

  // Validasi state — default status 'Menunggu' agar sinkron dengan badge Sidebar
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [periodes, setPeriodes] = useState([]);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [pendingIds, setPendingIds] = useState(() => new Set());

  // Hapus state
  const [deleteRows, setDeleteRows] = useState([]);
  const [deleteTotal, setDeleteTotal] = useState(0);
  const [deleteFilter, setDeleteFilter] = useState({ status: 'Semua', q: '' });
  const [selectedDeleteId, setSelectedDeleteId] = useState(null);
  const [deletePage, setDeletePage] = useState(1);
  const [deleteLoading, setDeleteLoading] = useState(true);

  // Popover aksi baris/drawer: { kind: 'reject'|'revoke'|'hapus-approve'|'hapus-reject', id, rect }
  const [popover, setPopover] = useState(null);
  const closePopover = useCallback(() => setPopover(null), []);

  // Toast: { msg, tone: 'ok'|'err', undoId? }
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const showToast = useCallback((msg, opts = {}) => {
    clearTimeout(toastTimer.current);
    setToast({ msg, tone: 'ok', ...opts });
    toastTimer.current = setTimeout(() => setToast(null), opts.undoId != null ? APPROVE_DELAY : 2800);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  useEffect(() => {
    apiFetch('/api/periode', { auth: false })
      .then((res) => setPeriodes(res.data || []))
      .catch(() => setPeriodes([]));
  }, []);

  // `dedupe` untuk pemuatan yang dipicu effect (mount + perubahan filter/halaman):
  // kunci dedup memuat seluruh query, jadi URL sama = hasil sama, dan StrictMode
  // yang menjalankan effect dua kali hanya menghasilkan satu request.
  // Muat ulang setelah aksi (approve/reject/revoke) sengaja TIDAK di-dedup —
  // ia harus membaca kondisi pasca-mutasi, bukan request yang dimulai sebelum aksi.
  const fetchValidasi = useCallback(async ({ dedupe = false } = {}) => {
    if (!token) { setLoading(false); return; }
    setLoading((prev) => prev || dedupe); // muat ulang pasca-aksi tanpa mengganti tabel dengan spinner
    setErrorMsg(null);
    try {
      const q = new URLSearchParams();
      if (filters.status !== 'Semua') q.set('status', filters.status.toLowerCase());
      if (filters.q) q.set('q', filters.q);
      if (filters.indikator !== 'Semua') q.set('indikator', filters.indikator);
      if (filters.kelompok !== 'Semua') q.set('kelompok', filters.kelompok);
      if (filters.periode !== 'Semua') q.set('periodeId', filters.periode);
      q.set('page', String(page));
      q.set('limit', '20');
      const url = `${apiBase}/validasi?${q.toString()}`;
      const res = dedupe
        ? await sharedFlight.run(getKey(url), () => apiFetch(url, { auth: true }))
        : await apiFetch(url, { auth: true });
      const data = Array.isArray(res) ? res : (res.data || res.items || []);
      setRows(data.map(mapApiRow));
      setTotal(res.total ?? data.length);
    } catch (e) {
      setRows([]);
      setTotal(0);
      // tampilkan error inline agar "kosong" tidak menyesatkan
      setErrorMsg(e.status === 401 || e.status === 403 ? 'Akses ditolak — sesi tidak berhak atas data ini.' : (e.message || `Gagal memuat antrian${e.status ? ` (${e.status})` : ''}.`));
    } finally { setLoading(false); }
  }, [token, filters, page, apiBase]);

  const fetchDelete = useCallback(async ({ dedupe = false } = {}) => {
    if (!token) { setDeleteLoading(false); return; }
    setDeleteLoading((prev) => prev || dedupe);
    try {
      const q = new URLSearchParams();
      if (deleteFilter.status !== 'Semua') {
        const map = { 'Menunggu Persetujuan': 'menunggu', Disetujui: 'disetujui', Ditolak: 'ditolak' };
        q.set('status', map[deleteFilter.status] || deleteFilter.status.toLowerCase());
      }
      if (deleteFilter.q) q.set('q', deleteFilter.q);
      q.set('page', String(deletePage));
      q.set('limit', '20');
      const url = `${apiBase}/delete-requests?${q.toString()}`;
      const res = dedupe
        ? await sharedFlight.run(getKey(url), () => apiFetch(url, { auth: true }))
        : await apiFetch(url, { auth: true });
      const data = Array.isArray(res) ? res : (res.data || res.items || []);
      setDeleteRows(data.map(mapDeleteRow));
      setDeleteTotal(res.total ?? data.length);
    } catch (e) {
      if (e.status === 401 || e.status === 403) showToast('Akses ditolak — sesi tidak berhak atas data ini.', { tone: 'err' });
    } finally { setDeleteLoading(false); }
  }, [token, deleteFilter, deletePage, apiBase, showToast]);

  useEffect(() => { fetchValidasi({ dedupe: true }); /* eslint-disable-line react-hooks/set-state-in-effect -- async fn; setState di promise callback (docs: eslint-react) */ }, [fetchValidasi]);
  useEffect(() => { if (activeTab === 'hapus') fetchDelete({ dedupe: true }); /* eslint-disable-line react-hooks/set-state-in-effect -- async fn; setState di promise callback (docs: eslint-react) */ }, [fetchDelete, activeTab]);

  // Reset page saat filter berubah — di event handler (bukan effect) sesuai docs react "You Might Not Need an Effect"
  const handleFilterChange = (next) => { setFilters(next); setPage(1); };
  const handleDeleteFilterChange = (updater) => { setDeleteFilter(updater); setDeletePage(1); };

  // Baris tampilan: persetujuan yang masih dalam jendela Batalkan tampil Disetujui (optimistik).
  const viewRows = useMemo(
    () => rows.map((r) => (pendingIds.has(r.id) ? { ...r, status: 'Disetujui', pending: true } : r)),
    [rows, pendingIds],
  );
  const selectedIdx = viewRows.findIndex((r) => r.id === selectedId);
  const selected = selectedIdx >= 0 ? viewRows[selectedIdx] : null;
  const selectedDelete = deleteRows.find((r) => r.id === selectedDeleteId) || null;
  const pendingHapus = deleteRows.filter((r) => r.statusRequest === 'Menunggu Persetujuan').length;

  // Setelah aksi dari drawer: lompat ke capaian Menunggu berikutnya; tutup bila tidak ada.
  const advanceFrom = (id) => {
    if (selectedId !== id) return;
    const idx = viewRows.findIndex((r) => r.id === id);
    const next = viewRows.slice(idx + 1).find((r) => r.status === 'Menunggu' && !r.pending)
      || viewRows.slice(0, idx).find((r) => r.status === 'Menunggu' && !r.pending);
    setSelectedId(next ? next.id : null);
  };

  // ---------- Setujui: ditunda APPROVE_DELAY ms agar bisa dibatalkan ----------
  const unmark = (id) => setPendingIds((s) => { const n = new Set(s); n.delete(id); return n; });
  const commitApprove = async (id) => {
    try {
      await apiFetch(`${apiBase}/validasi/${id}/approve`, { method: 'POST', auth: true, keepalive: true });
    } catch (e) {
      showToast(`Gagal menyetujui #${id}: ${e.message || 'kesalahan server'}`, { tone: 'err' });
    } finally {
      unmark(id);
      fetchValidasi();
      refreshPending?.();
    }
  };
  // Antrean dibuat sekali; commit selalu memanggil versi commitApprove terbaru (filter/halaman terkini).
  const commitRef = useRef(commitApprove);
  useEffect(() => { commitRef.current = commitApprove; });
  const [queue] = useState(() => createDeferredQueue({ delay: APPROVE_DELAY, commit: (id) => commitRef.current(id) })); // eslint-disable-line react-hooks/refs -- ref dibaca saat timer berjalan, bukan saat render
  useEffect(() => {
    const q = queue;
    const flush = () => q.flush(); // tab ditutup / pindah halaman → kirim yang tertunda (keepalive)
    window.addEventListener('pagehide', flush);
    return () => { window.removeEventListener('pagehide', flush); q.flush(); };
  }, [queue]);

  const handleApprove = (id) => {
    advanceFrom(id);
    queue.schedule(id);
    setPendingIds((s) => new Set(s).add(id));
    showToast(`Capaian #${id} disetujui`, { undoId: id });
  };
  const handleUndo = (id) => {
    if (queue.cancel(id)) {
      unmark(id);
      clearTimeout(toastTimer.current);
      setToast(null);
    }
  };

  const handleReject = async (id, alasan) => {
    advanceFrom(id);
    try {
      await apiFetch(`${apiBase}/validasi/${id}/reject`, { method: 'POST', body: { alasan }, auth: true });
      showToast(`Capaian #${id} ditolak — operator diberi tahu`);
      fetchValidasi();
      refreshPending?.();
    } catch (e) { showToast(e.message || 'Gagal menolak', { tone: 'err' }); }
  };
  const handleRevoke = async (id, alasan) => {
    try {
      await apiFetch(`${apiBase}/validasi/${id}/revoke`, { method: 'POST', body: { alasan }, auth: true });
      showToast(`Persetujuan #${id} ditarik → Ditolak, operator bisa memperbaiki`);
      fetchValidasi();
      refreshPending?.();
    } catch (e) { showToast(e.message || 'Gagal menarik persetujuan', { tone: 'err' }); }
  };

  const handleApproveDelete = async (id) => {
    try {
      await apiFetch(`${apiBase}/delete-requests/${id}/approve`, { method: 'POST', auth: true });
      showToast(`Permintaan hapus #${id} disetujui — data dihapus (soft-delete), skor dihitung ulang`);
      fetchDelete();
    } catch (e) { showToast(e.message || 'Gagal menyetujui hapus', { tone: 'err' }); }
  };
  const handleRejectDelete = async (id, alasanAdmin) => {
    try {
      await apiFetch(`${apiBase}/delete-requests/${id}/reject`, { method: 'POST', body: { alasan: alasanAdmin, alasanAdmin }, auth: true });
      showToast(`Permintaan hapus #${id} ditolak`);
      fetchDelete();
    } catch (e) { showToast(e.message || 'Gagal menolak hapus', { tone: 'err' }); }
  };

  const openPopover = (kind, id) => (e) => setPopover({ kind, id, rect: e.currentTarget.getBoundingClientRect() });
  const switchTab = (t) => { setActiveTab(t); setPopover(null); };

  const toastEl = toast && (
    <div role="status" className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-[70] max-w-[calc(100vw-2rem)] rounded-full border-2 px-4 py-2.5 flex items-center gap-3 text-[13px] font-bold shadow-float ${toast.tone === 'err' ? 'bg-red-50 border-red-200 text-red-900' : 'bg-white border-zinc-200 text-charcoal'}`}>
      {toast.tone === 'err' ? <WarningCircle size={18} weight="fill" color="#dc2626" className="shrink-0" /> : <CheckCircle size={18} weight="fill" color="#58cc02" className="shrink-0" />}
      <span>{toast.msg}</span>
      {toast.undoId != null && (
        <button onClick={() => handleUndo(toast.undoId)} className="h-7 px-3 rounded-full bg-ink text-white border-2 border-black text-[12px] font-black hover:brightness-[1.05] active:translate-y-[1px] transition">Batalkan</button>
      )}
    </div>
  );

  const tabBtn = (key, label, badge) => (
    // Seleksi di onPointerDown (pola IndikatorTabs): tabel diganti state "Memuat..." saat tab
    // berganti, dan swap DOM itu bisa menelan klik. Keyboard tetap lewat onClick (e.detail === 0).
    <button
      onPointerDown={(e) => { if (e.pointerType !== 'keyboard') switchTab(key); }}
      onClick={(e) => { if (e.detail === 0) switchTab(key); }}
      className={`h-9 px-4 rounded-full border-2 text-[13px] font-black flex items-center gap-2 transition ${activeTab === key ? 'bg-ink text-white border-black shadow-[0_4px_0_0_#000437]' : 'bg-white border-zinc-200 text-charcoal hover:border-zinc-300 hover:bg-zinc-50 active:translate-y-[1px]'}`}
    >
      {label}
      {badge > 0 && <span className="min-w-[20px] h-5 px-1 rounded-full bg-eager text-white border border-white flex items-center justify-center text-[10px] font-black">{badge}</span>}
    </button>
  );

  const pager = (pg, setPg, count) => (
    <div className="flex gap-2">
      <button disabled={pg <= 1} onClick={() => setPg((p) => Math.max(1, p - 1))} className="h-7 px-3 rounded-full border-2 border-zinc-200 text-[11px] font-black text-charcoal hover:border-charcoal active:translate-y-[1px] transition disabled:opacity-50 disabled:hover:border-zinc-200 disabled:active:translate-y-0">Prev</button>
      <button onClick={() => setPg((p) => p + 1)} disabled={count < 20} className="h-7 px-3 rounded-full border-2 border-zinc-200 text-[11px] font-black text-charcoal hover:border-charcoal active:translate-y-[1px] transition disabled:opacity-50 disabled:hover:border-zinc-200 disabled:active:translate-y-0">Next</button>
    </div>
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-black tracking-[-0.02em] text-[20px] lg:text-[24px] leading-none text-charcoal">Antrian Validasi</h1>
        <p className="text-[12px] font-medium text-pencil mt-1">Antrean diurutkan dari yang paling lama menunggu. Arahkan kursor ke ikon untuk melihat fungsinya; klik baris untuk detail dan bukti.</p>
      </div>

      <div className="flex gap-2">
        {tabBtn('validasi', 'Validasi Submission')}
        {tabBtn('hapus', 'Permintaan Hapus', pendingHapus)}
      </div>

      {activeTab === 'validasi' ? (
        <>
          <ValidasiFilterBar filters={filters} onChange={handleFilterChange} periodes={periodes} />

          {!token && <div className="rounded-[12px] bg-amber-50 border-2 border-amber-200 p-3 text-[12px] font-bold text-amber-900">Login terlebih dahulu untuk memuat antrian (token tidak ditemukan).</div>}
          {errorMsg && !loading && (
            <div className="rounded-[12px] bg-red-50 border-2 border-red-200 text-red-900 px-4 py-3 flex gap-2 text-[13px] font-bold">
              <WarningCircle size={18} weight="fill" color="#dc2626" className="shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
          {loading ? (
            <div className="rounded-[16px] border-2 border-zinc-200 bg-white p-8 text-center text-[13px] font-bold text-faded">Memuat antrian...</div>
          ) : (
          <div className="rounded-[16px] border-2 border-zinc-200 bg-white overflow-hidden shadow-card">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-zinc-50 border-b-2 border-zinc-100">
                    <th className={TH}>Madrasah</th>
                    <th className={TH}>Capaian</th>
                    <th className={`${TH} text-center`}>Bukti</th>
                    <th className={`${TH} text-right`}>+Skor</th>
                    <th className={TH}>Diajukan</th>
                    <th className={TH}>Status</th>
                    <th className={`${TH} text-right`}>Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {viewRows.map((r) => {
                    const dis = disabledReasons(r);
                    return (
                      <tr key={r.id} className={`cursor-pointer transition ${selectedId === r.id ? 'bg-zinc-50' : 'hover:bg-zinc-50/70'}`} onClick={() => setSelectedId(r.id)}>
                        <td className="px-4 py-4">
                          <div className="text-[12px] font-black text-charcoal leading-tight">{r.madrasahNama}</div>
                          <div className="text-[11px] font-bold text-pencil">{r.madrasahKelompok}</div>
                        </td>
                        <td className="px-4 py-4 min-w-[220px]">
                          <div className="text-[12px] font-bold text-charcoal leading-tight line-clamp-2">{r.namaKegiatan}</div>
                          {r.institusi !== '-' && <div className="text-[11px] font-medium text-pencil line-clamp-1">{r.institusi}</div>}
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            <Tooltip label={r.indikatorNama}>
                              <span tabIndex={0} className="inline-flex items-center h-5 px-2 rounded-full bg-zinc-50 border-2 border-zinc-200 text-[10px] font-mono font-bold text-charcoal">{r.indikatorKode}</span>
                            </Tooltip>
                            {r.tahun != null && <span className="inline-flex items-center h-5 px-2 rounded-full bg-story border-2 border-[#b8eb8a] text-[10px] font-black text-eager-dark">Tahun {r.tahun}</span>}
                            {r.tingkat !== '-' && <span className="text-[10px] font-bold text-pencil">{r.tingkat}</span>}
                          </div>
                        </td>
                        <td className="px-4 py-4 text-center" onClick={(e) => e.stopPropagation()}>
                          {r.linkBukti ? (
                            <Tooltip label="Buka bukti di tab baru">
                              <a href={r.linkBukti} target="_blank" rel="noreferrer" aria-label={`Buka bukti ${r.namaKegiatan}`} className="inline-flex w-8 h-8 rounded-full bg-sky-50 border-2 border-sky-200 text-spark-dark items-center justify-center hover:border-spark transition">
                                <LinkIcon size={15} weight="bold" />
                              </a>
                            </Tooltip>
                          ) : <span className="text-[11px] font-bold text-faded">—</span>}
                        </td>
                        <td className="px-4 py-4 text-right"><SkorPreview preview={r.preview} indikator={r.indikatorNama} /></td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <div className="text-[11px] font-bold text-charcoal">{new Date(r.tanggalSubmit).toLocaleDateString('id-ID')}</div>
                          <div className="text-[10px] font-bold text-faded">{relatif(r.tanggalSubmit)}</div>
                        </td>
                        <td className="px-4 py-4"><StatusBadge status={r.status} /></td>
                        <td className="px-4 py-4">
                          <div className="flex justify-end gap-1.5">
                            <IconAction align="end" icon={Eye} label="Tinjau detail" onClick={() => setSelectedId(r.id)} />
                            <IconAction align="end" icon={CheckCircle} tone="approve" label="Setujui" disabled={Boolean(dis.approve)} disabledReason={dis.approve} onClick={() => handleApprove(r.id)} />
                            <IconAction align="end" icon={XCircle} tone="reject" label="Tolak dengan alasan" disabled={Boolean(dis.reject)} disabledReason={dis.reject} active={popover?.kind === 'reject' && popover.id === r.id} onClick={openPopover('reject', r.id)} />
                            <IconAction align="end" icon={ArrowCounterClockwise} tone="revoke" label="Tarik persetujuan" disabled={Boolean(dis.revoke)} disabledReason={dis.revoke} active={popover?.kind === 'revoke' && popover.id === r.id} onClick={openPopover('revoke', r.id)} />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {viewRows.length === 0 && <div className="p-8 text-center text-[13px] font-bold text-faded">Tidak ada data sesuai filter {total ? `(${total} total)` : ''}</div>}
            <div className="px-4 py-3 flex items-center justify-between text-[11px] font-bold text-faded border-t-2 border-zinc-100">
              <span>Total {total} • Hal {page}</span>
              {pager(page, setPage, rows.length)}
            </div>
          </div>
          )}

          <ValidasiDrawer
            item={selected}
            onClose={() => setSelectedId(null)}
            onPrev={selectedIdx > 0 ? () => setSelectedId(viewRows[selectedIdx - 1].id) : null}
            onNext={selectedIdx >= 0 && selectedIdx < viewRows.length - 1 ? () => setSelectedId(viewRows[selectedIdx + 1].id) : null}
            position={selected ? `${selectedIdx + 1} / ${viewRows.length} di halaman ini` : ''}
            onApprove={handleApprove}
            onReject={handleReject}
            onRevoke={handleRevoke}
          />
        </>
      ) : (
        <>
          <div className="rounded-[16px] border-2 border-zinc-200 bg-white p-4 flex flex-wrap gap-3 shadow-card">
            <select
              aria-label="Filter status permintaan hapus"
              value={deleteFilter.status}
              onChange={(e) => handleDeleteFilterChange((s) => ({ ...s, status: e.target.value }))}
              className="h-9 px-3 rounded-full border-2 border-zinc-200 bg-white text-[12px] font-black text-charcoal"
            >
              <option value="Semua">Semua Status</option>
              <option value="Menunggu Persetujuan">Menunggu</option>
              <option value="Disetujui">Disetujui</option>
              <option value="Ditolak">Ditolak</option>
            </select>
            <input
              id="hapus-filter-search"
              name="hapus-filter-search"
              type="search"
              autoComplete="off"
              aria-label="Cari madrasah, indikator, atau alasan pada permintaan hapus"
              value={deleteFilter.q}
              onChange={(e) => handleDeleteFilterChange((s) => ({ ...s, q: e.target.value }))}
              placeholder="Cari madrasah / indikator / alasan..."
              className="flex-1 min-w-[200px] h-9 px-4 rounded-full border-2 border-zinc-200 bg-white text-[13px] font-medium text-charcoal placeholder:text-faded focus:outline-none focus:border-ink"
            />
          </div>

          {deleteLoading
            ? <div className="rounded-[16px] border-2 border-zinc-200 bg-white p-8 text-center text-[13px] font-bold text-faded">Memuat permintaan hapus...</div>
            : (
              <DeleteRequestPanel
                items={deleteRows}
                activeId={selectedDeleteId}
                onView={(it) => setSelectedDeleteId(it.id)}
                onApprove={(it, rect) => setPopover({ kind: 'hapus-approve', id: it.id, rect })}
                onReject={(it, rect) => setPopover({ kind: 'hapus-reject', id: it.id, rect })}
              />
            )}

          <DeleteRequestDrawer
            item={selectedDelete}
            onClose={() => setSelectedDeleteId(null)}
            onApprove={(it, rect) => setPopover({ kind: 'hapus-approve', id: it.id, rect })}
            onReject={(it, rect) => setPopover({ kind: 'hapus-reject', id: it.id, rect })}
          />
          <div className="flex items-center justify-between text-[11px] font-bold text-faded">
            <span>Total {deleteTotal} • Hal {deletePage}</span>
            {pager(deletePage, setDeletePage, deleteRows.length)}
          </div>
        </>
      )}

      {(popover?.kind === 'reject' || popover?.kind === 'revoke') && (
        <ReasonPopover
          key={`${popover.kind}-${popover.id}`}
          anchorRect={popover.rect}
          onClose={closePopover}
          title={popover.kind === 'reject' ? `Tolak capaian #${popover.id}` : `Tarik persetujuan #${popover.id}`}
          confirmLabel={popover.kind === 'reject' ? 'Tolak' : 'Tarik persetujuan'}
          quickReasons={ALASAN_TOLAK_VALIDASI}
          onSubmit={(alasan) => { const { kind, id } = popover; setPopover(null); (kind === 'reject' ? handleReject : handleRevoke)(id, alasan); }}
        />
      )}
      {popover?.kind === 'hapus-reject' && (
        <ReasonPopover
          key={`hapus-reject-${popover.id}`}
          anchorRect={popover.rect}
          onClose={closePopover}
          title={`Tolak permintaan hapus #${popover.id}`}
          confirmLabel="Tolak permintaan"
          quickReasons={ALASAN_TOLAK_HAPUS}
          minLength={10}
          onSubmit={(alasan) => { const { id } = popover; setPopover(null); handleRejectDelete(id, alasan); }}
        />
      )}
      {popover?.kind === 'hapus-approve' && (
        <ConfirmPopover
          anchorRect={popover.rect}
          onClose={closePopover}
          title={`Setujui hapus #${popover.id}?`}
          message="Capaian dihapus dari perhitungan skor (soft-delete) dan tercatat di audit log. Tidak bisa dibatalkan dari sini."
          confirmLabel="Ya, hapus"
          onConfirm={() => { const { id } = popover; setPopover(null); handleApproveDelete(id); }}
        />
      )}

      {toastEl}
    </div>
  );
}
