import { Check, CalendarBlank, CheckCircle, Hourglass } from 'phosphor-react';
import { deriveStatusClient, formatTanggal, countdownText, TAHAP_INFO, tahapIndex, isHasilFinal } from '../../lib/periode';

/**
 * Badge hasil periode untuk publik/operator: "Hasil Final" (finalisasi/arsip) vs "Hasil Sementara".
 * @param {{ status: string|null, className?: string }} props — status efektif periode
 */
export function HasilBadge({ status, className = '' }) {
  if (!status || status === 'belum_dimulai') return null;
  const final = isHasilFinal(status);
  const Icon = final ? CheckCircle : Hourglass;
  return (
    <span className={`inline-flex items-center gap-1 h-7 px-3 rounded-full border-2 text-[11px] font-black uppercase tracking-wide ${final ? 'bg-charcoal border-black text-white' : 'bg-amber-50 border-amber-200 text-amber-900'} ${className}`}>
      <Icon size={13} weight="fill" color="currentColor" /> {final ? 'Hasil Final' : 'Hasil Sementara'}
    </span>
  );
}

/**
 * PeriodeTimeline — stepper lifecycle periode penilaian (Pengisian → Cut-off → Validasi Akhir → Final → Arsip).
 * Dipakai operator (dashboard) & publik (leaderboard). Teks penjelasan dari TAHAP_INFO (lib/periode.js).
 * @param {{ periode: { namaPeriode?: string, status?: string, statusEfektif?: string, tanggalMulai?: string, tanggalCutoff?: string }|null,
 *           audience?: 'operator'|'publik', compact?: boolean }} props
 */
export default function PeriodeTimeline({ periode, audience = 'operator', compact = false }) {
  if (!periode) return null;
  const status = periode.statusEfektif || deriveStatusClient(periode);
  const mulai = formatTanggal(periode.tanggalMulai);
  const cutoff = formatTanggal(periode.tanggalCutoff);

  if (status === 'belum_dimulai') {
    return (
      <div className="rounded-[16px] border-2 border-zinc-200 bg-white p-4 shadow-card flex items-center gap-2 text-[13px] font-bold text-pencil">
        <CalendarBlank size={16} weight="regular" />
        Periode {periode.namaPeriode} dimulai <span className="font-black text-charcoal">{mulai || '—'}</span>
      </div>
    );
  }

  const idx = tahapIndex(status);
  const current = TAHAP_INFO[idx];
  const sisa = status === 'aktif' ? countdownText(periode.tanggalCutoff) : null;

  return (
    <section aria-label="Tahapan periode penilaian" className="rounded-[16px] border-2 border-zinc-200 bg-white p-4 lg:p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display font-black text-[14px] text-charcoal">Tahapan Periode {periode.namaPeriode}</h2>
        <span className="text-[11px] font-bold text-faded">
          {mulai && <>Mulai {mulai}</>}{cutoff && <> • Cut-off {cutoff}</>}{sisa && <span className="text-charcoal"> ({sisa})</span>}
        </span>
      </div>

      <ol className={`mt-4 flex flex-col sm:flex-row gap-2 sm:gap-0 ${compact ? 'sm:items-center' : ''}`}>
        {TAHAP_INFO.map((t, i) => {
          const done = i < idx;
          const now = i === idx;
          return (
            <li key={t.key} aria-current={now ? 'step' : undefined} className="flex sm:flex-1 sm:flex-col items-center gap-2 sm:gap-1.5 relative">
              {i > 0 && <span aria-hidden className={`hidden sm:block absolute top-[13px] right-1/2 w-full h-[3px] -z-0 ${i <= idx ? 'bg-eager' : 'bg-zinc-200'}`} />}
              <span className={`relative z-10 w-7 h-7 rounded-full border-2 flex items-center justify-center text-[11px] font-black shrink-0 ${
                now ? 'bg-eager border-eager-dark text-white shadow-sticker' : done ? 'bg-charcoal border-black text-white' : 'bg-white border-zinc-200 text-faded'}`}>
                {done ? <Check size={13} weight="bold" color="white" /> : i + 1}
              </span>
              <span className={`text-[12px] font-black ${now ? 'text-charcoal' : done ? 'text-pencil' : 'text-faded'}`}>
                {t.judul}{now && <span className="sm:hidden font-bold text-eager-dark"> — sekarang</span>}
              </span>
            </li>
          );
        })}
      </ol>

      {current && (
        <p className="mt-4 rounded-[12px] bg-zinc-50 border-2 border-zinc-100 px-3 py-2 text-[12px] leading-5 font-medium text-pencil">
          <span className="font-black text-charcoal">{current.judul}:</span> {current[audience] || current.publik}
        </p>
      )}
    </section>
  );
}
