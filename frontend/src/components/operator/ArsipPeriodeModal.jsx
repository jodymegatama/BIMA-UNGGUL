import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ClockCounterClockwise, FileXls, FilePdf, MagnifyingGlass, SpinnerGap, WarningCircle } from 'phosphor-react';
import Modal from '../shared/Modal';
import Pagination, { useClientPage, OPERATOR_PAGE_SIZE } from '../shared/Pagination';
import CapaianTable from './CapaianTable';
import CapaianDetailModal from './CapaianDetailModal';
import { apiFetch } from '../../lib/api';
import { normalizeCapaianRows, unduhArsip } from '../../lib/capaianRows';
import { formatTanggal, STATUS_LABEL } from '../../lib/periode';

const STATUSES = ['Semua', 'Draft', 'Menunggu', 'Disetujui', 'Ditolak'];
const NO_SELECTION = new Set();
const noop = () => {};


/**
 * ArsipPeriodeModal — capaian satu periode lalu (baca-saja). Mount saat periode dipilih (parent memberi key).
 * Props: periode {id, namaPeriode, status, tanggalMulai, tanggalCutoff} | null, onClose
 */
export default function ArsipPeriodeModal({ periode, onClose }) {
  const [rows, setRows] = useState(null); // null = memuat
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('Semua');
  const [detail, setDetail] = useState(null);
  const [busy, setBusy] = useState(null); // 'xlsx' | 'pdf'
  const unduh = async (format) => {
    setBusy(format);
    try { await unduhArsip(periode, format); } catch (e) { toast.error(e.message || 'Gagal menyiapkan unduhan.'); } finally { setBusy(null); }
  };

  useEffect(() => {
    if (!periode) return undefined;
    let ignore = false;
    apiFetch(`/api/operator/submission-item?periodeId=${periode.id}`, { auth: true })
      .then((res) => { if (!ignore) setRows(normalizeCapaianRows(res)); })
      .catch((e) => { if (!ignore) setError(e.message || 'Gagal memuat capaian periode ini.'); });
    return () => { ignore = true; };
  }, [periode]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (rows || []).filter((r) => (status === 'Semua' || r.status === status)
      && (!needle || r.summary.join(' ').toLowerCase().includes(needle) || r.indikatorNama.toLowerCase().includes(needle)));
  }, [rows, q, status]);
  const pg = useClientPage(filtered, `${status}|${q}`, OPERATOR_PAGE_SIZE);

  return (
    <>
      <Modal
        open={!!periode}
        onClose={onClose}
        size="xl"
        eyebrow="Arsip periode"
        title={periode ? `Periode ${periode.namaPeriode}` : ''}
        subtitle={periode && `${STATUS_LABEL[periode.status] || periode.status} • ${formatTanggal(periode.tanggalMulai)} – ${formatTanggal(periode.tanggalCutoff)}`}
        icon={(
          <span className="w-11 h-11 rounded-[12px] bg-story border-2 border-[#b8eb8a] flex items-center justify-center shrink-0 text-eager-dark">
            <ClockCounterClockwise size={20} weight="bold" />
          </span>
        )}
        footer={(
          <div className="flex items-center gap-3">
            <span className="mr-auto text-[12px] font-bold text-pencil">Arsip hanya dibaca</span>
            {[['xlsx', 'Excel', FileXls], ['pdf', 'PDF', FilePdf]].map(([f, label, Icon]) => (
              <button key={f} type="button" disabled={!rows?.length || !!busy} onClick={() => unduh(f)} className="inline-flex items-center gap-1.5 h-10 px-4 rounded-[12px] bg-white border-2 border-zinc-200 text-charcoal font-black text-[13px] hover:border-charcoal disabled:opacity-50 disabled:pointer-events-none transition">
                {busy === f ? <SpinnerGap size={14} weight="bold" className="animate-spin" /> : <Icon size={14} weight="bold" />} {label}
              </button>
            ))}
            <button type="button" onClick={onClose} className="h-10 px-5 rounded-[12px] bg-ink border-2 border-black text-white font-black text-[13px] hover:brightness-125 transition">Tutup</button>
          </div>
        )}
      >
        {error ? (
          <div className="py-10 text-center text-[13px] font-black text-charcoal">
            <WarningCircle size={24} weight="fill" color="#dc2626" className="mx-auto mb-2" /> {error}
          </div>
        ) : rows === null ? (
          <div className="py-10 flex items-center justify-center gap-2 text-[13px] font-bold text-pencil">
            <SpinnerGap size={16} weight="bold" className="animate-spin" /> Memuat capaian…
          </div>
        ) : (
          <div className="space-y-3 -mx-1">
            <div className="flex flex-wrap items-center gap-2 px-1">
              <div className="relative flex-1 min-w-[200px] max-w-[320px]">
                <MagnifyingGlass size={16} color="#afafaf" className="absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input type="search" aria-label="Cari capaian arsip" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari kegiatan, institusi…" className="w-full h-10 pl-10 pr-3 rounded-[12px] border-2 border-zinc-200 bg-zinc-50 text-[13px] font-medium text-charcoal placeholder:text-faded focus:outline-none focus:bg-white focus:border-eager" />
              </div>
              <div role="group" aria-label="Filter status" className="flex flex-wrap gap-1.5">
                {STATUSES.map((s) => (
                  <button key={s} type="button" aria-pressed={status === s} onClick={() => setStatus(s)} className={`h-8 px-3 rounded-full border-2 text-[12px] font-black transition ${status === s ? 'bg-eager border-eager-dark text-white' : 'bg-white border-zinc-200 text-pencil hover:border-charcoal'}`}>{s}</button>
                ))}
              </div>
            </div>
            {filtered.length === 0 ? (
              <p className="py-10 text-center text-[13px] font-bold text-pencil">{rows.length ? 'Tidak ada data yang cocok.' : 'Periode ini tidak punya capaian.'}</p>
            ) : (
              <div className="rounded-[14px] border-2 border-zinc-100 overflow-hidden">
                <CapaianTable rows={pg.pageRows} offset={pg.offset} selected={NO_SELECTION} onToggle={noop} onToggleAll={noop} readOnly showDiubah={false} onView={setDetail} />
                <Pagination page={pg.page} total={pg.total} pageSize={pg.pageSize} onChange={pg.setPage} />
              </div>
            )}
          </div>
        )}
      </Modal>
      <CapaianDetailModal row={detail} locked onClose={() => setDetail(null)} />
    </>
  );
}
