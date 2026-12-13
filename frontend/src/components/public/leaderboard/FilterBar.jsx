import { useEffect, useRef, useState } from 'react';
import { Calendar, Funnel, Archive, CaretDown, Check } from 'phosphor-react';
import { KELOMPOKS as KELOMPOK_LIST, kelompokLabel } from '../../../constants/indikator';
import { deriveStatusClient, urgency, formatTanggal, STATUS_LABEL } from '../../../lib/periode';

// render pill dari registry frontend (constants/indikator.js KELOMPOKS)
const KELOMPOKS = KELOMPOK_LIST.map((k) => ({ id: k, label: kelompokLabel(k) }));

/**
 * FilterBar — pill solid eager untuk aktif (mirip badge "Nasional 3x" di Indikator), outline untuk non-aktif
 * Props: { periode, kelompok, onPeriode, onKelompok }
 */
export default function FilterBar({ periode, kelompok, onPeriode, onKelompok, periodes = [] }) {
  // Periode arsip tidak tampil sebagai chip utama — dipindah ke menu "Arsip" (keputusan 2026-12-11)
  const utama = periodes.filter((p) => p.statusEfektif !== 'arsip');
  const arsip = periodes.filter((p) => p.statusEfektif === 'arsip');
  const arsipAktif = arsip.find((p) => p.namaPeriode === periode);
  // Dropdown inline (bukan Popover fixed): tidak ikut tertutup saat scroll/resize — tutup via klik luar / Esc
  const [arsipOpen, setArsipOpen] = useState(false);
  const arsipRef = useRef(null);
  useEffect(() => {
    if (!arsipOpen) return undefined;
    const onDown = (e) => { if (!arsipRef.current?.contains(e.target)) setArsipOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setArsipOpen(false); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [arsipOpen]);
  const activePeriod = periodes.find((p) => p.namaPeriode === periode) || (periode ? { namaPeriode: periode } : null);
  // Status + tanggal cut-off periode terpilih (baris /api/periode publik memuat tanggalCutoff)
  const st = activePeriod?.statusEfektif || deriveStatusClient(activePeriod);
  const u = urgency(activePeriod); // null bila tanpa tanggal (mis. baris stub)
  const cutTgl = activePeriod?.tanggalCutoff ? formatTanggal(activePeriod.tanggalCutoff) : null;
  const DOT_CLASS = st === 'aktif' ? 'bg-eager animate-pulse' : st === 'belum_dimulai' ? 'bg-spark' : 'bg-zinc-300';
  const statusText =
    st === 'aktif'
      ? `Aktif${cutTgl ? ` • Cut-off ${cutTgl}` : ''}`
      : st === 'belum_dimulai'
        ? `Belum dimulai${cutTgl ? ` • Cut-off ${cutTgl}` : ''}`
        : st
          ? `${STATUS_LABEL[st] || st}${st === 'finalisasi' || st === 'arsip' ? ' • hasil resmi' : cutTgl ? ` • ditutup ${cutTgl}` : ''}`
          : 'Nonaktif';
  return (
    <div className="rounded-[16px] border-2 border-zinc-200 bg-white p-4 lg:p-5 shadow-card">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Periode */}
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline-flex w-8 h-8 rounded-full bg-zinc-50 border-2 border-zinc-200 items-center justify-center">
            <Calendar size={14} weight="regular" color="#777777" />
          </span>
          <div>
            <div className="text-[11px] font-black tracking-wide text-faded uppercase">Periode penilaian</div>
            <div className="flex flex-wrap items-center gap-2 mt-1.5">
              {utama.map((p) => {
                const active = p.namaPeriode === periode;
                return (
                  <button
                    key={String(p.id)}
                    onClick={() => onPeriode(p.namaPeriode)}
                    className={`h-8 px-4 rounded-full border-2 text-[13px] font-black transition ${
                      active
                        ? 'bg-eager text-white border-eager-dark shadow-sticker'
                        : 'bg-white text-charcoal border-zinc-200 hover:border-charcoal'
                    }`}
                  >
                    {p.namaPeriode}
                  </button>
                );
              })}
              {arsip.length > 0 && (
                <div ref={arsipRef} className="relative">
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={arsipOpen}
                  onClick={() => setArsipOpen((o) => !o)}
                  className={`h-8 px-3 rounded-full border-2 text-[13px] font-black inline-flex items-center gap-1.5 transition ${
                    arsipAktif
                      ? 'bg-charcoal text-white border-black'
                      : 'bg-white text-pencil border-zinc-200 hover:border-charcoal'
                  }`}
                >
                  <Archive size={14} weight={arsipAktif ? 'fill' : 'regular'} />
                  {arsipAktif ? `Arsip: ${arsipAktif.namaPeriode}` : 'Arsip'}
                  <CaretDown size={12} weight="bold" />
                </button>
              {arsipOpen && (
                <div role="menu" aria-label="Periode arsip" className="absolute right-0 sm:right-auto sm:left-0 top-full mt-2 z-30 w-[240px] max-w-[calc(100vw-2rem)] rounded-[16px] border-2 border-zinc-200 bg-white p-1.5 shadow-[0_4px_0_#e5e5e5,0_16px_32px_-12px_rgba(0,0,0,0.25)]">
                  <div className="px-3 pt-1.5 pb-1 text-[11px] font-black tracking-wide text-faded uppercase">Periode arsip</div>
                  <div className="grid gap-1">
                    {arsip.map((p) => (
                      <button
                        key={String(p.id)}
                        type="button"
                        role="menuitem"
                        onClick={() => { onPeriode(p.namaPeriode); setArsipOpen(false); }}
                        className={`flex items-center gap-3 px-3 py-2 rounded-[12px] border-2 text-left text-[13px] font-display font-black transition ${p.namaPeriode === periode ? 'bg-[#d7ffb8] border-[#89E219] text-[#3c3c3c] dark:bg-[#1d3a10] dark:border-[#58A700] dark:text-[#e7eaf8]' : 'border-transparent text-[#3c3c3c] dark:text-[#e7eaf8] hover:bg-zinc-50 hover:border-zinc-200'}`}
                      >
                        <span className={`w-6 h-6 shrink-0 rounded-full flex items-center justify-center ${p.namaPeriode === periode ? 'bg-[#58CC02] text-white' : 'bg-zinc-100 text-transparent'}`}><Check size={12} weight="bold" /></span>
                        {p.namaPeriode}
                      </button>
                    ))}
                  </div>
                </div>
              )}
                </div>
              )}
              <span
                className="hidden sm:inline-flex items-center gap-1.5 ml-2 text-[11px] font-bold text-faded"
                title={u ? { normal: 'Periode berjalan', warning: 'Segera berakhir', danger: 'Segera berakhir', closed: 'Periode sudah ditutup', upcoming: 'Belum dimulai' }[u] : undefined}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${DOT_CLASS}`} />
                {statusText}
              </span>
            </div>
          </div>
        </div>

        {/* info */}
        <div className="hidden lg:flex items-center gap-2 text-[12px] font-bold text-pencil">
          <Funnel size={14} weight="regular" color="#afafaf" />
          Pilih 1 dari {KELOMPOKS.length} kelompok — ranking dihitung terpisah per kelompok
        </div>
      </div>

      {/* pill kelompok */}
      <div className="mt-5">
        <div className="text-[11px] font-black tracking-wide text-faded uppercase mb-3">Kelompok madrasah</div>
        <div className="flex flex-wrap gap-2">
          {KELOMPOKS.map((k) => {
            const active = k.id === kelompok;
            return (
              <button
                key={k.id}
                onClick={() => onKelompok(k.id)}
                className={`h-9 px-4 rounded-full border-2 text-[13px] font-black transition ${
                  active
                    ? 'bg-eager text-white border-eager-dark shadow-sticker'
                    : 'bg-white text-charcoal border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50'
                }`}
              >
                {k.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
