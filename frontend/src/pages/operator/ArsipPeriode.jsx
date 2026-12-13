import { useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { toast } from 'sonner';
import { ClockCounterClockwise, FileXls, FilePdf, Eye, SpinnerGap, WarningCircle, ArrowClockwise } from 'phosphor-react';
import IconAction from '../../components/shared/IconAction';
import Pagination, { useClientPage, NO_CELL, OPERATOR_PAGE_SIZE } from '../../components/shared/Pagination';
import ArsipRingkasan from '../../components/operator/ArsipRingkasan';
import PrestasiTimeline from '../../components/operator/PrestasiTimeline';
import CapaianDetailModal from '../../components/operator/CapaianDetailModal';
import ArsipPeriodeModal from '../../components/operator/ArsipPeriodeModal';
import { apiFetch } from '../../lib/api';
import { unduhArsip } from '../../lib/capaianRows';
import { formatTanggal, STATUS_LABEL } from '../../lib/periode';

const th = 'px-3 py-4 text-[11px] font-black tracking-wide text-faded uppercase';

/**
 * Arsip Periode — daftar periode penilaian sebelumnya milik madrasah (baca-saja).
 * Aksi: Lihat detail (modal capaian periode) dan Unduh Excel dan PDF.
 */
export default function ArsipPeriode() {
  const [periodes, setPeriodes] = useState(null); // null = memuat
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [open, setOpen] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [prestasi, setPrestasi] = useState(null); // null = memuat; gagal → [] (timeline saja yang hilang)
  const [detail, setDetail] = useState(null);
  const [pilihId, setPilihId] = useState(null); // periode terpilih di ArsipRingkasan; null = terbaru

  useEffect(() => {
    let ignore = false;
    apiFetch('/api/operator/periode', { auth: true })
      .then((res) => { if (!ignore) { setError(''); setPeriodes(res?.data || []); } })
      .catch((e) => { if (!ignore) setError(e.message || 'Gagal memuat arsip periode.'); });
    return () => { ignore = true; };
  }, [reload]);

  useEffect(() => {
    let ignore = false;
    apiFetch('/api/operator/prestasi', { auth: true })
      .then((res) => { if (!ignore) setPrestasi(res?.data || []); })
      .catch(() => { if (!ignore) setPrestasi([]); });
    return () => { ignore = true; };
  }, []);

  // Periode berjalan tetap di Input Capaian — arsip = status historis (finalisasi/arsip)
  const list = (periodes || []).filter((p) => p.status === 'finalisasi' || p.status === 'arsip');
  const aktifId = list.some((p) => p.id === pilihId) ? pilihId : list[0]?.id;
  const prestasiPeriode = (prestasi || []).filter((x) => x.periode.id === aktifId);
  const pg = useClientPage(list, '', OPERATOR_PAGE_SIZE);

  async function unduh(p, format) {
    setBusyId(p.id);
    try {
      await unduhArsip(p, format);
    } catch (e) {
      toast.error(e.message || 'Gagal menyiapkan unduhan.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-5">
        <div>
          <h1 className="font-display font-black tracking-[-0.02em] text-[26px] lg:text-[32px] leading-none text-charcoal">Arsip Periode</h1>
          <p className="mt-2 text-[13px] lg:text-[14px] font-medium text-pencil max-w-[60ch]">Capaian madrasah pada periode penilaian sebelumnya. Data hanya dibaca, tidak bisa diubah.</p>
        </div>

        {list.length > 0 && <ArsipRingkasan key={list[0].id} periodes={list} onPilih={setPilihId} />}
        {prestasiPeriode.length > 0 && <PrestasiTimeline items={prestasiPeriode} onOpen={setDetail} onOpenPeriode={(id) => setOpen(list.find((p) => p.id === id) || null)} />}

        <div className="rounded-[20px] border-2 border-zinc-200 bg-white shadow-card overflow-hidden">
          {error ? (
            <div className="p-10 text-center">
              <WarningCircle size={24} weight="fill" color="#dc2626" className="mx-auto" />
              <div className="text-[13px] font-black text-charcoal mt-2">{error}</div>
              <button type="button" onClick={() => { setError(''); setPeriodes(null); setReload((n) => n + 1); }} className="mt-3 inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-white border-2 border-zinc-200 text-[12px] font-black hover:border-charcoal">
                <ArrowClockwise size={14} weight="bold" /> Coba lagi
              </button>
            </div>
          ) : periodes === null ? (
            <div className="p-10 flex items-center justify-center gap-2 text-[13px] font-bold text-pencil">
              <SpinnerGap size={16} weight="bold" className="animate-spin" /> Memuat arsip…
            </div>
          ) : list.length === 0 ? (
            <div className="p-10 text-center">
              <div className="w-14 h-14 rounded-full bg-zinc-50 border-2 border-zinc-200 mx-auto flex items-center justify-center">
                <ClockCounterClockwise size={22} color="#afafaf" />
              </div>
              <div className="text-[15px] font-display font-black text-charcoal mt-4">Belum ada arsip periode</div>
              <p className="text-[13px] font-medium text-pencil mt-1">Capaian periode sebelumnya akan muncul di sini.</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-zinc-50 border-b-2 border-zinc-100">
                      <th className={`${th} pl-4 text-center`}>No</th>
                      <th className={th}>Periode</th>
                      <th className={`${th} hidden md:table-cell`}>Rentang</th>
                      <th className={th}>Capaian</th>
                      <th className={th}>Disetujui</th>
                      <th className={th}>Skor</th>
                      <th className={`${th} pr-4 text-right`}>Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {pg.pageRows.map((p, i) => (
                      <tr key={p.id} className="hover:bg-zinc-50/70">
                        <td className={`pl-4 pr-3 py-4 ${NO_CELL}`}>{pg.offset + i + 1}</td>
                        <td className="px-3 py-4">
                          <div className="text-[14px] font-black text-charcoal">{p.namaPeriode}</div>
                          <span className="mt-1 inline-flex items-center h-5 px-2 rounded-full bg-zinc-50 border-2 border-zinc-100 text-[10px] font-black text-pencil">{STATUS_LABEL[p.status] || p.status}</span>
                        </td>
                        <td className="px-3 py-4 hidden md:table-cell text-[12px] font-bold text-charcoal whitespace-nowrap">
                          {formatTanggal(p.tanggalMulai)}<div className="text-faded font-medium">s.d. {formatTanggal(p.tanggalCutoff)}</div>
                        </td>
                        <td className="px-3 py-4">
                          <div className="text-[14px] font-black text-charcoal tabular-nums">{p.totalCapaian}</div>
                          <div className="text-[11px] font-medium text-faded">{p.menunggu} menunggu • {p.ditolak} ditolak • {p.draft} draft</div>
                        </td>
                        <td className="px-3 py-4 text-[14px] font-black text-eager-dark tabular-nums">{p.disetujui}</td>
                        <td className="px-3 py-4 text-[14px] font-black text-charcoal tabular-nums">{p.skor == null ? <span className="text-faded font-bold" title="Bobot periode ini tidak tersedia">-</span> : p.skor}</td>
                        <td className="pl-3 pr-4 py-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <IconAction icon={Eye} tone="approve" label="Lihat detail" onClick={() => setOpen(p)} />
                            {[['xlsx', 'Unduh Excel', FileXls], ['pdf', 'Unduh PDF', FilePdf]].map(([f, label, Icon]) => (
                              <IconAction key={f} icon={Icon} label={label} align="end" disabled={busyId === p.id || !p.totalCapaian} disabledReason={busyId === p.id ? 'Menyiapkan unduhan…' : 'Tidak ada capaian untuk diunduh'} onClick={() => unduh(p, f)} />
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination page={pg.page} total={pg.total} pageSize={pg.pageSize} onChange={pg.setPage} />
            </>
          )}
        </div>
      </div>
      <CapaianDetailModal row={detail} locked onClose={() => setDetail(null)} />
      <ArsipPeriodeModal key={open?.id ?? 'none'} periode={open} onClose={() => setOpen(null)} />
    </MotionConfig>
  );
}
