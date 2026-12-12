import { useState, useMemo, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { toast } from 'sonner';
import { Plus, CaretDown, PaperPlaneTilt, Buildings, Info, SpinnerGap, Stack, Lock, MagnifyingGlass, WarningCircle, FileText, Clock, CheckCircle, XCircle, ArrowClockwise } from 'phosphor-react';
import { TAHAP_INFO, isHasilFinal } from '../../lib/periode';
import IndikatorTabs from '../../components/operator/IndikatorTabs';
import CapaianTable from '../../components/operator/CapaianTable';
import CapaianFormModal from '../../components/operator/CapaianFormModal';
import CapaianDetailModal from '../../components/operator/CapaianDetailModal';
import KirimConfirmModal from '../../components/operator/KirimConfirmModal';
import DeleteDraftModal from '../../components/operator/DeleteDraftModal';
import DeleteRequestModal from '../../components/operator/DeleteRequestModal';
import CutoffCard from '../../components/operator/CutoffCard';
import SkorCard from '../../components/operator/SkorCard';
import Pagination, { useClientPage, OPERATOR_PAGE_SIZE } from '../../components/shared/Pagination';
import { INDIKATORS, validateRow, buildPayload } from '../../constants/indikator';
import { apiFetch } from '../../lib/api';
import { normalizeCapaianRows, isEditable } from '../../lib/capaianRows';
import { useOperator } from '../../context/OperatorContext';
import { sharedFlight, getKey } from '../../lib/singleFlight';

const STATUS_CARDS = [
  { status: 'Draft', label: 'Draft', hint: 'Belum dikirim', Icon: FileText, text: 'text-pencil', tile: 'bg-zinc-100 text-pencil', on: 'border-zinc-400 ring-zinc-200' },
  { status: 'Menunggu', label: 'Menunggu validasi', hint: 'Sedang ditinjau validator', Icon: Clock, text: 'text-spark-dark', tile: 'bg-sky-50 text-spark-dark', on: 'border-sky-300 ring-sky-100' },
  { status: 'Ditolak', label: 'Ditolak', hint: 'Perlu diperbaiki', Icon: XCircle, text: 'text-red-700', tile: 'bg-red-50 text-red-600', on: 'border-red-300 ring-red-100' },
  { status: 'Disetujui', label: 'Disetujui', hint: 'Masuk skor', Icon: CheckCircle, text: 'text-eager-dark', tile: 'bg-story text-eager-dark', on: 'border-[#b8eb8a] ring-story' },
];
const HAPUS_DIMINTA = 'Hapus diminta'; // filter virtual: baris dengan permintaan hapus menunggu
const STATUS_OPTIONS = ['Draft', 'Menunggu', 'Ditolak', 'Disetujui', HAPUS_DIMINTA];

const shortFor = (kode, fallback) => INDIKATORS.find((i) => i.kode === kode)?.short || fallback;

/** Pesan ramah untuk error tulis (cutoff → kalimat jelas). */
const writeErrorMsg = (e, fallback) => (e?.status === 403 && /cutoff|periode/i.test(e.message || '') ? 'Periode penilaian sudah berakhir — data tidak bisa diubah.' : (e?.message || fallback));

/**
 * Input Capaian — tabel CRUD seluruh baris capaian periode aktif (semua status) + modal.
 * Setiap aksi langsung ke server; baris tetap terlihat dengan status terbarunya.
 */
export default function InputCapaian() {
  const { madrasah, periode: ctxPeriode } = useOperator();
  const madrasahNama = madrasah?.nama || '-';
  const [searchParams, setSearchParams] = useSearchParams();
  const [periodeNama, setPeriodeNama] = useState('—');
  const [indikators, setIndikators] = useState(INDIKATORS);
  const [rows, setRows] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [skor, setSkor] = useState(null); // simulasi skor (gagal → null, kartu/chip simulasi tersembunyi)
  const [loadError, setLoadError] = useState('');
  const [statusFilter, setStatusFilter] = useState(null);
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState(() => new Set());

  // Modal state
  const [form, setForm] = useState({ open: false, row: null, key: 0 });
  const [detailRow, setDetailRow] = useState(null);
  const [kirimRows, setKirimRows] = useState(null);
  const [kirimBusy, setKirimBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [hapusTarget, setHapusTarget] = useState(null);
  // Periode di luar tahap Pengisian (cut-off/validasi/final) — input ditutup, cegah 403 setelah klik
  const inputTutup = ctxPeriode?.inputTerbuka === false;
  const tahapTutup = TAHAP_INFO.find((t) => t.key === ctxPeriode?.statusEfektif);

  // Filter indikator dari ?tab= (null = Semua)
  const tabParam = searchParams.get('tab');
  const activeKode = indikators.some((i) => i.kode === tabParam) ? tabParam : null;
  const activeInd = indikators.find((i) => i.kode === activeKode);

  // State hanya di-set setelah await — aman dipanggil dari effect (loading awal = true).
  const loadRows = useCallback(async () => {
    try {
      const res = await apiFetch('/api/operator/submission-item', { auth: true });
      setLoadError('');
      if (res?.periode?.namaPeriode) setPeriodeNama(res.periode.namaPeriode);
      const list = normalizeCapaianRows(res);
      setRows(list);
      // buang pilihan yang sudah tidak bisa dikirim (status berubah / terhapus)
      setSelected((prev) => new Set(list.filter((r) => prev.has(r.id) && isEditable(r)).map((r) => r.id)));
    } catch (e) {
      setLoadError(e.message || 'Gagal memuat data capaian.');
    }
    setLoaded(true);
    apiFetch('/api/operator/skor', { auth: true }).then(setSkor).catch(() => setSkor(null));
  }, []);

  // 10 indikator aktif (id dibutuhkan endpoint draft/submit) + baris capaian
  useEffect(() => {
    let ignore = false;
    sharedFlight.run(getKey('/api/operator/indikator'), () => apiFetch('/api/operator/indikator', { auth: true }))
      .then((res) => {
        if (ignore) return;
        if (res?.periode?.namaPeriode) setPeriodeNama(res.periode.namaPeriode);
        const list = Array.isArray(res) ? res : (res?.data || res?.indikators || res?.indikator || []);
        const mapped = list.map((it) => {
          const kode = it.slug || it.kode || it.indikatorKode;
          return { kode, nama: it.nama || it.namaIndikator || kode, short: shortFor(kode, (it.nama || kode || '').slice(0, 12)), id: it.id };
        }).filter((x) => x.kode);
        if (mapped.length) setIndikators(mapped);
      })
      .catch(() => { /* tetap pakai konstanta — tabel masih bisa dibaca */ });
    loadRows();
    return () => { ignore = true; };
  }, [loadRows]);

  const setKode = (kode) => {
    setSearchParams((sp) => { if (kode) sp.set('tab', kode); else sp.delete('tab'); return sp; }, { replace: true });
  };

  const scoped = useMemo(() => (activeKode ? rows.filter((r) => r.indikatorKode === activeKode) : rows), [rows, activeKode]);
  const statusCounts = useMemo(() => scoped.reduce((m, r) => ({ ...m, [r.status]: (m[r.status] || 0) + 1 }), {}), [scoped]);
  const totalCounts = useMemo(() => rows.reduce((m, r) => ({ ...m, [r.indikatorKode]: (m[r.indikatorKode] || 0) + 1 }), {}), [rows]);
  const draftCounts = useMemo(() => rows.reduce((m, r) => (r.status === 'Draft' ? { ...m, [r.indikatorKode]: (m[r.indikatorKode] || 0) + 1 } : m), {}), [rows]);
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return scoped.filter((r) => (!statusFilter || (statusFilter === HAPUS_DIMINTA ? r.hapusReq?.status === 'menunggu' : r.status === statusFilter))
      && (!needle || r.summary.join(' ').toLowerCase().includes(needle) || r.indikatorNama.toLowerCase().includes(needle)));
  }, [scoped, statusFilter, q]);
  const pg = useClientPage(filtered, `${activeKode}|${statusFilter}|${q}`, OPERATOR_PAGE_SIZE);

  const selectedRows = rows.filter((r) => selected.has(r.id));

  const toggle = (id) => setSelected((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toggleAll = (checked) => setSelected((prev) => {
    const n = new Set(prev);
    pg.pageRows.filter(isEditable).forEach((r) => (checked ? n.add(r.id) : n.delete(r.id)));
    return n;
  });

  const openCreate = () => setForm((f) => ({ open: true, row: null, key: f.key + 1 }));
  const openEdit = (row) => setForm((f) => ({ open: true, row, key: f.key + 1 }));
  const closeForm = () => setForm((f) => ({ ...f, open: false }));

  /** Simpan dari modal form — satu baris, draft atau kirim. Error dilempar ke modal. */
  async function handleSave({ kode, values, target, id }) {
    const indikatorId = indikators.find((i) => i.kode === kode)?.id ?? form.row?.indikatorId;
    if (!indikatorId) throw new Error('Daftar indikator belum termuat. Muat ulang halaman lalu coba lagi.');
    const item = { ...(id ? { id } : {}), ...buildPayload(kode, values) };
    try {
      await apiFetch(`/api/operator/indikator/${indikatorId}/${target === 'submit' ? 'submit' : 'draft'}`, { method: 'POST', body: { items: [item] }, auth: true });
    } catch (e) {
      e.message = writeErrorMsg(e, 'Gagal menyimpan. Coba lagi.');
      throw e;
    }
    toast.success(target === 'submit' ? 'Terkirim untuk validasi (Menunggu).' : 'Draft tersimpan.');
    closeForm();
    setStatusFilter(null); // status baris berubah — jangan sampai baris "hilang" karena filter status
    loadRows();
  }

  /** Kirim dari tabel (per baris / terpilih) — baris belum lengkap diarahkan ke form edit. */
  function requestKirim(list) {
    const incomplete = list.filter((r) => Object.keys(validateRow(r.indikatorKode, r, { mode: 'submit' })).length);
    if (incomplete.length) {
      if (list.length === 1) {
        toast.error('Baris ini belum lengkap — lengkapi dulu sebelum dikirim.');
        openEdit(list[0]);
      } else {
        toast.error(`${incomplete.length} baris terpilih belum lengkap. Lengkapi lewat Edit atau hapus dari pilihan.`);
      }
      return;
    }
    setKirimRows(list);
  }

  async function confirmKirim() {
    setKirimBusy(true);
    const groups = kirimRows.reduce((m, r) => m.set(r.indikatorId, [...(m.get(r.indikatorId) || []), r]), new Map());
    let sent = 0;
    const failed = [];
    // endpoint per indikator → satu request per grup; laporkan hasil per indikator
    for (const [indikatorId, list] of groups) {
      try {
        const items = list.map((r) => ({ id: r.id, ...buildPayload(r.indikatorKode, r) }));
        await apiFetch(`/api/operator/indikator/${indikatorId}/submit`, { method: 'POST', body: { items }, auth: true });
        sent += list.length;
      } catch (e) {
        failed.push(`${list[0].indikatorNama}: ${writeErrorMsg(e, 'gagal dikirim')}`);
      }
    }
    setKirimBusy(false);
    setKirimRows(null);
    if (sent) setStatusFilter(null);
    if (sent) toast.success(`${sent} baris dikirim untuk validasi.`);
    if (failed.length) toast.error(`Sebagian gagal dikirim`, { description: failed.join(' • ') });
    loadRows();
  }

  async function submitHapus(id, alasan) {
    try {
      await apiFetch(`/api/operator/submission-item/${id}/request-delete`, { method: 'POST', body: { alasan }, auth: true });
      toast.success('Permintaan hapus diajukan — menunggu persetujuan admin.');
      setHapusTarget(null);
      loadRows();
    } catch (e) {
      toast.error(e.status === 409 ? 'Sudah ada permintaan hapus yang menunggu.' : (e.message || 'Gagal mengajukan hapus.'));
      if (e.status === 409) { setHapusTarget(null); loadRows(); }
    }
  }

  async function confirmDelete() {
    if (deleting || !deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/operator/submission-item/${deleteTarget.id}`, { method: 'DELETE', auth: true });
      toast.success('Draft dihapus.');
      setDeleteTarget(null);
      loadRows();
    } catch (e) {
      if (e.status !== 404) throw new Error(writeErrorMsg(e, 'Gagal menghapus draft.'), { cause: e }); // ditampilkan di modal
      toast.info('Draft sudah tidak ada di server.');
      setDeleteTarget(null);
      loadRows();
    } finally {
      setDeleting(false);
    }
  }

  const btnPrimary = 'inline-flex items-center justify-center gap-2 h-10 px-4 rounded-[12px] bg-eager border-2 border-eager-dark text-white font-black text-[13px] shadow-sticker hover:brightness-[1.03] active:translate-y-[2px] active:shadow-none disabled:opacity-60 disabled:pointer-events-none disabled:shadow-none transition';

  return (
    <MotionConfig reducedMotion="user">
    <div className="space-y-5">
      {/* Header — eyebrow madrasah/periode, judul, deskripsi + kartu cut-off */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
        <div className="min-w-0">
          <p className="text-[12px] font-black text-eager-dark flex items-center gap-1.5">
            <Buildings size={14} weight="bold" /> {madrasahNama} · Periode {ctxPeriode?.namaPeriode || periodeNama}
          </p>
          <h1 className="mt-1.5 font-display font-black tracking-[-0.02em] text-[26px] lg:text-[32px] leading-none text-charcoal">Input Capaian</h1>
          <p className="mt-2 text-[13px] lg:text-[14px] font-medium text-pencil max-w-[60ch]">
            Catat capaian madrasah per indikator, lampirkan bukti fisik, lalu kirim untuk divalidasi sebelum batas cut-off.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row xl:items-stretch gap-4 shrink-0">
          <SkorCard skor={skor} final={isHasilFinal(ctxPeriode?.statusEfektif)} />
          <CutoffCard periode={ctxPeriode} />
        </div>
      </div>

      {inputTutup && (
        <div role="status" className="rounded-[12px] bg-amber-50 border-2 border-amber-200 p-3 flex gap-2">
          <Lock size={16} weight="fill" color="#d97706" className="shrink-0 mt-0.5" />
          <p className="text-[12px] leading-5 font-bold text-amber-900">
            Input ditutup — tahap {tahapTutup?.judul || 'Cut-off'}. {tahapTutup?.operator}
          </p>
        </div>
      )}

      {/* Ringkasan status — klik untuk memfilter tabel */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {STATUS_CARDS.map(({ status, label, hint, Icon, text, tile, on: onCls }) => {
          const on = statusFilter === status;
          return (
            <button
              key={status}
              type="button"
              aria-pressed={on}
              onClick={() => setStatusFilter(on ? null : status)}
              className={`rounded-[16px] border-2 bg-white p-4 text-left shadow-card transition flex items-center gap-3 hover:border-zinc-300 ${on ? `${onCls} ring-4` : 'border-zinc-200'}`}
            >
              <span className={`hidden xl:flex w-12 h-12 rounded-[14px] items-center justify-center shrink-0 ${tile}`}><Icon size={22} weight="bold" /></span>
              <span className="min-w-0">
                <span className={`block text-[12px] font-black ${text}`}>{label}</span>
                <span className="block font-display font-black text-[26px] leading-none text-charcoal tabular-nums mt-0.5">{statusCounts[status] || 0}</span>
                <span className="block text-[11px] font-medium text-pencil mt-1 leading-snug">{hint}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="rounded-[20px] border-2 border-zinc-200 bg-white shadow-card">
        {/* Panel indikator */}
        <div className="px-4 lg:px-5 pt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display font-black text-[16px] text-charcoal">Indikator</h2>
            <span className="text-[11px] font-medium text-faded">Pilih indikator untuk menyaring daftar</span>
          </div>
          <IndikatorTabs
            wrap
            showAll
            allCount={rows.length}
            activeKode={activeKode}
            onChange={setKode}
            indikatorList={indikators}
            counts={totalCounts}
            draftCounts={draftCounts}
            skorMap={skor?.tanpaBobot ? null : skor?.indikator}
          />
        </div>

        {/* Toolbar */}
        <div className="mx-4 lg:mx-5 py-4 border-t-2 border-zinc-100 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-[360px]">
            <MagnifyingGlass size={16} weight="regular" color="#afafaf" className="absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="capaian-search"
              type="search"
              autoComplete="off"
              aria-label="Cari kegiatan, nama, atau institusi"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari kegiatan, nama, institusi…"
              className="w-full h-11 pl-10 pr-3 rounded-[12px] border-2 border-zinc-200 bg-zinc-50 text-[13px] font-medium text-charcoal placeholder:text-faded focus:outline-none focus:bg-white focus:border-eager focus:ring-2 focus:ring-eager/20"
            />
          </div>
          <label className="relative inline-flex items-center h-11 pl-3.5 pr-9 rounded-[12px] border-2 border-zinc-200 bg-white text-[13px] font-medium text-pencil focus-within:border-eager">
            Status
            <select
              aria-label="Filter status"
              value={statusFilter || ''}
              onChange={(e) => setStatusFilter(e.target.value || null)}
              className="appearance-none bg-transparent pl-2 font-black text-charcoal focus:outline-none cursor-pointer"
            >
              <option value="">Semua</option>
              {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <CaretDown size={14} weight="bold" className="absolute right-3 pointer-events-none text-charcoal" />
          </label>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => requestKirim(selectedRows)}
              disabled={inputTutup || selectedRows.length === 0}
              title={selectedRows.length === 0 ? 'Centang baris Draft/Ditolak untuk dikirim sekaligus' : undefined}
              className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-[12px] bg-white border-2 border-zinc-200 text-charcoal font-black text-[13px] hover:border-charcoal disabled:opacity-50 disabled:pointer-events-none transition"
            >
              <PaperPlaneTilt size={16} weight="bold" /> Kirim terpilih{selectedRows.length > 0 && <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-eager text-white text-[11px] flex items-center justify-center">{selectedRows.length}</span>}
            </button>
            <button
              type="button"
              onClick={openCreate}
              disabled={inputTutup}
              title={inputTutup ? 'Input ditutup untuk periode ini' : undefined}
              className={`${btnPrimary} h-11`}
            >
              <Plus size={16} weight="bold" /> Tambah Capaian
            </button>
          </div>
        </div>

        {(statusFilter || activeInd) && (
          <div className="px-4 lg:px-5 py-2 border-t-2 border-zinc-100 flex flex-wrap items-center gap-2 text-[11px] font-bold text-faded">
            <span>Menampilkan {activeInd ? <b className="text-charcoal">{activeInd.nama}</b> : 'semua indikator'}</span>
            {statusFilter && <>
              <span>• status <b className="text-charcoal">{statusFilter}</b></span>
              <button type="button" onClick={() => setStatusFilter(null)} className="underline hover:text-charcoal">hapus filter status</button>
            </>}
          </div>
        )}

        {!loaded && !loadError ? (
          <div className="p-10 flex items-center justify-center gap-2 text-[13px] font-bold text-pencil">
            <SpinnerGap size={16} weight="bold" className="animate-spin" /> Memuat data capaian…
          </div>
        ) : loadError ? (
          <div className="p-10 text-center">
            <WarningCircle size={24} weight="fill" color="#dc2626" className="mx-auto" />
            <div className="text-[13px] font-black text-charcoal mt-2">{loadError}</div>
            <button type="button" onClick={() => { setLoaded(false); loadRows(); }} className="mt-3 inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-white border-2 border-zinc-200 text-[12px] font-black hover:border-charcoal">
              <ArrowClockwise size={14} weight="bold" /> Coba lagi
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center">
            <div className="w-14 h-14 rounded-full bg-zinc-50 border-2 border-zinc-200 mx-auto flex items-center justify-center">
              <Stack size={22} weight="regular" color="#afafaf" />
            </div>
            <div className="text-[15px] font-display font-black text-charcoal mt-4">
              {!q && !statusFilter ? 'Belum ada capaian' : 'Tidak ada data yang cocok'}
            </div>
            {/* tanpa tombol kedua — "Tambah Capaian" cukup satu, di toolbar */}
            <p className="text-[13px] font-medium text-pencil mt-1 max-w-[46ch] mx-auto">
              {!q && !statusFilter
                ? <>Klik <b>Tambah Capaian</b> untuk menambahkan capaian{activeInd ? <> <b>{activeInd.nama}</b></> : ''} — bisa lebih dari satu, tanpa batas jumlah.</>
                : 'Ubah kata kunci atau filter status.'}
            </p>
          </div>
        ) : (
          <CapaianTable
            rows={pg.pageRows}
            offset={pg.offset}
            selected={selected}
            onToggle={toggle}
            onToggleAll={toggleAll}
            locked={inputTutup}
            showIndikator={!activeKode}
            onView={setDetailRow}
            onRequestDelete={(r) => setHapusTarget({ id: r.id, namaKegiatan: r.summary[0] || r.indikatorNama, indikatorNama: r.indikatorNama, institusi: r.institusi || '-', tanggalDisetujui: r._raw?.updatedAt || r.updatedAt, skor: r._raw?.skor ?? '-', submissionItemId: r.id })}
            onEdit={openEdit}
            onSubmit={(r) => requestKirim([r])}
            onDelete={setDeleteTarget}
          />
        )}
        <Pagination page={pg.page} total={loadError ? 0 : pg.total} pageSize={pg.pageSize} onChange={pg.setPage} />
      </div>

      <div className="rounded-[16px] bg-amber-50 border-2 border-amber-200 px-4 py-3 flex gap-2.5 text-[12px] font-medium text-amber-900">
        <Info size={16} weight="bold" className="shrink-0 mt-0.5" />
        <span><b>Catatan:</b> Capaian yang masih berstatus Draft baru tersimpan dan belum dihitung sebagai skor. Setelah Anda kirim, capaian akan diperiksa dulu oleh petugas sebelum dihitung. Link bukti harus bisa dibuka oleh siapa saja dan berasal dari tahun ini. Capaian tahun-tahun sebelumnya ada di menu <b>Arsip Periode</b>. Capaian yang sedang diperiksa tidak bisa diubah atau dihapus. Capaian yang sudah disetujui hanya bisa dihapus dengan mengajukan permintaan ke admin (klik ikon tempat sampah).</span>
      </div>

      <CapaianFormModal
        key={form.key}
        open={form.open}
        row={form.row}
        indikators={indikators}
        defaultKode={activeKode}
        locked={inputTutup}
        skor={skor}
        onSave={handleSave}
        onClose={closeForm}
      />
      <CapaianDetailModal row={detailRow} locked={inputTutup} onClose={() => setDetailRow(null)} onEdit={(r) => { setDetailRow(null); openEdit(r); }} />
      {hapusTarget && <DeleteRequestModal item={hapusTarget} onClose={() => setHapusTarget(null)} onSubmit={submitHapus} />}
      <KirimConfirmModal rows={kirimRows} busy={kirimBusy} onConfirm={confirmKirim} onClose={() => setKirimRows(null)} />
      {deleteTarget && (
        <DeleteDraftModal
          draft={{ id: deleteTarget.id, indikatorNama: deleteTarget.indikatorNama, namaKegiatan: deleteTarget.summary[0], updatedAt: deleteTarget.updatedAt }}
          busy={deleting}
          onConfirm={confirmDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
    </MotionConfig>
  );
}
