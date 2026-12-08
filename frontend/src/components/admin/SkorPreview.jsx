import { Calculator, WarningCircle } from 'phosphor-react';
import Tooltip from '../shared/Tooltip';

// Angka skor: buang nol desimal (5.00 → 5, 2.50 → 2.5).
const fmt = (n) => String(Math.round(n * 100) / 100);
const signed = (n) => (n > 0 ? `+${fmt(n)}` : fmt(n));

/**
 * SkorPreview — pill kontribusi skor di tabel antrean (preview dari backend: rumus & bobot periode).
 * Tooltip menjelaskan aturan bobot dan perubahan skor indikator madrasah.
 */
export default function SkorPreview({ preview, indikator }) {
  if (!preview) return <span className="text-[11px] font-bold text-faded">—</span>;
  if (preview.tanpaBobot) {
    return (
      <Tooltip label="Bobot indikator ini belum diatur untuk periode ini" align="end">
        <span tabIndex={0} className="inline-flex items-center h-6 px-2 rounded-full bg-amber-50 border-2 border-amber-200 text-[11px] font-black text-amber-700">Bobot?</span>
      </Tooltip>
    );
  }
  const tone = preview.delta > 0
    ? 'bg-story border-[#b8eb8a] text-eager-dark'
    : preview.delta < 0 ? 'bg-red-50 border-red-200 text-red-700' : 'bg-zinc-50 border-zinc-200 text-pencil';
  return (
    <Tooltip label={`${preview.aturan} • ${indikator}: ${fmt(preview.sebelum)} → ${fmt(preview.sesudah)}`} align="end">
      <span tabIndex={0} className={`inline-flex items-center h-6 px-2 rounded-full border-2 text-[11px] font-black tabular-nums ${tone}`}>{signed(preview.delta)}</span>
    </Tooltip>
  );
}

/** Kartu pratinjau skor di drawer detail. Untuk capaian Disetujui → kontribusinya saat ini. */
export function SkorPreviewCard({ preview, status, indikator }) {
  if (!preview) return null;
  if (preview.tanpaBobot) {
    return (
      <div className="rounded-[12px] bg-amber-50 border-2 border-amber-200 p-3 flex gap-2 text-[12px] font-bold text-amber-900">
        <WarningCircle size={16} weight="fill" className="shrink-0 mt-0.5" />
        <span>Bobot indikator ini belum diatur untuk periode ini, jadi capaian ini belum menambah skor. Atur di Konfigurasi Bobot.</span>
      </div>
    );
  }
  const sudah = status === 'Disetujui';
  return (
    <div className="rounded-[12px] bg-story/60 border-2 border-[#b8eb8a] p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-black tracking-wide text-eager-dark uppercase flex items-center gap-1">
            <Calculator size={12} weight="bold" /> {sudah ? 'Kontribusi skor' : 'Skor jika disetujui'}
          </div>
          <div className="text-[12px] font-bold text-charcoal mt-1">
            {indikator}: {fmt(preview.sebelum)} → <span className="font-black">{fmt(preview.sesudah)}</span>
          </div>
          <div className="text-[11px] font-medium text-pencil">{preview.aturan}</div>
        </div>
        <div className={`font-display font-black text-[28px] leading-none tabular-nums ${preview.delta < 0 ? 'text-red-600' : 'text-eager-dark'}`}>{signed(preview.delta)}</div>
      </div>
    </div>
  );
}
