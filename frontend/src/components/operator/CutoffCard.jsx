import { daysUntilCutoff, formatTanggal } from '../../lib/periode';

const bulanTahun = (iso) => (iso ? new Date(iso).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }) : '—');

/**
 * CutoffCard — kartu gelap batas cut-off: tanggal, sisa hari, dan progres periode (mulai → cut-off).
 * Props: periode { tanggalMulai, tanggalCutoff, inputTerbuka } | null
 */
export default function CutoffCard({ periode, now = new Date() }) {
  if (!periode?.tanggalCutoff) return null;
  const days = daysUntilCutoff(periode.tanggalCutoff, now);
  const start = new Date(periode.tanggalMulai || periode.tanggalCutoff).getTime();
  const end = new Date(periode.tanggalCutoff).getTime();
  const pct = end > start ? Math.min(100, Math.max(0, ((now.getTime() - start) / (end - start)) * 100)) : 100;
  const tutup = periode.inputTerbuka === false || days == null || days < 0;

  return (
    <div className="w-full lg:w-[340px] shrink-0 rounded-[20px] bg-ink text-white p-5 shadow-float">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-[11px] font-black tracking-[0.08em] uppercase text-white/60">Batas cut-off</div>
          <div className="mt-1 font-display font-black text-[18px] leading-tight">{formatTanggal(periode.tanggalCutoff)}</div>
        </div>
        <div className="text-right">
          {tutup ? (
            <div className="font-display font-black text-[15px] text-amber-300 leading-tight">Input<br />ditutup</div>
          ) : (
            <>
              <div className="font-display font-black text-[30px] leading-none text-eager tabular-nums">{days}</div>
              <div className="text-[11px] font-bold text-white/60 mt-1">hari lagi</div>
            </>
          )}
        </div>
      </div>
      <div className="mt-4 h-1.5 rounded-full bg-white/15 overflow-hidden" role="progressbar" aria-label="Progres periode" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        <div className={`h-full rounded-full ${tutup ? 'bg-amber-300' : 'bg-eager'}`} style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-2 flex justify-between text-[11px] font-bold text-white/60">
        <span>{bulanTahun(periode.tanggalMulai)}</span>
        <span>{bulanTahun(periode.tanggalCutoff)}</span>
      </div>
    </div>
  );
}
