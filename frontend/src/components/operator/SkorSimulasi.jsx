import { useEffect, useState } from 'react';
import { Calculator, WarningCircle } from 'phosphor-react';
import { apiFetch } from '../../lib/api';
import { formatSkor } from '../../lib/format';

const signed = (n) => `${n > 0 ? '+' : ''}${formatSkor(n)}`;

/** Blok "Simulasi skor" di modal Detail — dari skorPreview baris (backend: rumus & bobot sama dengan leaderboard). */
export function SkorSimulasiDetail({ row }) {
  const p = row?._raw?.skorPreview;
  if (!p) return null;
  if (p.tanpaBobot) {
    return (
      <div className="rounded-[14px] bg-amber-50 border-2 border-amber-200 px-4 py-3 flex gap-2 text-[12px] font-bold text-amber-900">
        <WarningCircle size={16} weight="fill" className="shrink-0 mt-0.5" />
        <span>Bobot indikator ini belum diatur untuk periode ini, sehingga belum menambah skor.</span>
      </div>
    );
  }
  const disetujui = row.status === 'Disetujui';
  const judul = disetujui ? 'Menyumbang' : row.status === 'Ditolak' ? 'Poin bila diperbaiki & disetujui' : 'Bila disetujui';
  return (
    <div className="rounded-[14px] bg-story/60 border-2 border-[#b8eb8a] px-4 py-3 flex items-center gap-3">
      <span className="w-10 h-10 rounded-[12px] bg-white border-2 border-[#b8eb8a] flex items-center justify-center text-eager-dark shrink-0"><Calculator size={18} weight="bold" /></span>
      <div className="min-w-0">
        <div className="text-[11px] font-black uppercase tracking-wide text-eager-dark">Simulasi skor</div>
        <div className="text-[13px] font-bold text-charcoal">
          {judul}: <b className={`font-black tabular-nums ${p.delta < 0 ? 'text-red-600' : 'text-eager-dark'}`}>{signed(p.delta)} poin</b>
          {row.status === 'Ditolak' && <span className="font-medium text-pencil"> (saat ini tidak masuk skor)</span>}
        </div>
        {p.aturan && <div className="text-[11px] font-medium text-pencil">Aturan: {p.aturan}</div>}
      </div>
    </div>
  );
}

const FIELDS = ['tingkatWilayah', 'jenjangPendidikan', 'jumlah', 'pembilang', 'penyebut'];

/**
 * Strip simulasi di modal Tambah/Edit: skor indikator (sekarang → potensi) + estimasi baris yang sedang diisi
 * (live, debounce 400 ms ke /api/operator/skor/preview; gagal → hanya info statis).
 */
export function SkorSimulasiForm({ info, indikatorId, itemId, values }) {
  const [live, setLive] = useState(null);
  const key = JSON.stringify(FIELDS.map((f) => values?.[f] ?? ''));
  const ada = (f) => values?.[f] !== undefined && values?.[f] !== null && values?.[f] !== '';
  // belum ada isian penentu skor (rasio: butuh pembilang DAN penyebut) → tak ada estimasi
  const terisi = FIELDS.some(ada) && (!(ada('pembilang') || ada('penyebut')) || (ada('pembilang') && ada('penyebut')));
  useEffect(() => {
    if (!info || !indikatorId || !terisi) return undefined;
    let ignore = false;
    const t = setTimeout(() => {
      const body = { indikatorId, itemId, ...Object.fromEntries(FIELDS.map((f) => [f, values?.[f] ?? ''])) };
      apiFetch('/api/operator/skor/preview', { method: 'POST', body, auth: true })
        .then((res) => { if (!ignore) setLive(res?.preview && !res.preview.tanpaBobot ? res.preview : null); })
        .catch(() => { if (!ignore) setLive(null); });
    }, 400);
    return () => { ignore = true; clearTimeout(t); };
    // values dibaca lewat `key` (hanya field penentu skor) agar mengetik catatan/link tidak memicu request
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, terisi, info, indikatorId, itemId]);

  if (!info) return null;
  const selisih = Math.round((info.potensi - info.sekarang) * 100) / 100;
  return (
    <div className="rounded-[14px] bg-story/60 border-2 border-[#b8eb8a] px-4 py-3 flex items-start gap-3" aria-label="Simulasi skor">
      <span className="w-10 h-10 rounded-[12px] bg-white border-2 border-[#b8eb8a] flex items-center justify-center text-eager-dark shrink-0"><Calculator size={18} weight="bold" /></span>
      <div className="min-w-0 text-[12px] font-medium text-pencil">
        <div className="text-[11px] font-black uppercase tracking-wide text-eager-dark">Simulasi skor</div>
        <div className="text-[13px] font-bold text-charcoal">
          Skor indikator ini: <b className="font-black tabular-nums">{formatSkor(info.sekarang)}</b> → <b className="font-black tabular-nums text-eager-dark">{formatSkor(info.potensi)}</b> bila semua capaiannya terverifikasi
          {selisih !== 0 && <span className={`ml-1 font-black tabular-nums ${selisih > 0 ? 'text-eager-dark' : 'text-red-600'}`}>({signed(selisih)})</span>}
        </div>
        {terisi && live && <div className="text-[13px] font-bold text-charcoal mt-0.5">Capaian ini: <b className={`font-black tabular-nums ${live.delta < 0 ? 'text-red-600' : 'text-eager-dark'}`}>{signed(live.delta)} poin</b> bila disetujui</div>}
        {info.aturan && <div className="mt-0.5">Aturan: {info.aturan}</div>}
      </div>
    </div>
  );
}
