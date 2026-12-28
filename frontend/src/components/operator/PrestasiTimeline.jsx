import { useMemo, useState } from 'react';
import { Trophy, Stack } from 'phosphor-react';
import { ICONS } from './CapaianDetailModal';
import { normalizeCapaianRows } from '../../lib/capaianRows';
import { formatTanggal, STATUS_LABEL } from '../../lib/periode';

const PER_PERIODE = 5;
const TINGKAT = { kecamatan: 'Kecamatan', kabupaten: 'Kabupaten', provinsi: 'Provinsi', nasional: 'Nasional', internasional: 'Internasional' };

/**
 * PrestasiTimeline — capaian Disetujui, dikelompokkan per periode (terbaru di atas).
 * Props: items (respons /api/operator/prestasi), onOpen(row), onOpenPeriode(periodeId)
 */
export default function PrestasiTimeline({ items, onOpen, onOpenPeriode }) {
  const [semua, setSemua] = useState(() => new Set());
  const groups = useMemo(() => {
    const map = new Map();
    for (const raw of items) {
      const [row] = normalizeCapaianRows([raw]);
      const g = map.get(raw.periode.id) || { periode: raw.periode, rows: [] };
      g.rows.push({ ...row, tanggal: raw.tanggalSetuju });
      map.set(raw.periode.id, g);
    }
    return [...map.values()].sort((a, b) => b.periode.id - a.periode.id);
  }, [items]);

  return (
    <section aria-label="Timeline prestasi" className="rounded-[20px] border-2 border-zinc-200 bg-white shadow-card p-5">
      <h2 className="font-display font-black text-[16px] text-charcoal flex items-center gap-2">
        <Trophy size={18} weight="fill" color="#f59e0b" /> Timeline prestasi terverifikasi
      </h2>
      {groups.length === 0 ? (
        <p className="mt-4 text-[13px] font-medium text-pencil">Belum ada prestasi terverifikasi pada periode yang sudah selesai.</p>
      ) : (
        <div className="mt-4 space-y-6">
          {groups.map(({ periode, rows }) => {
            const open = semua.has(periode.id);
            const shown = open ? rows : rows.slice(0, PER_PERIODE);
            return (
              <div key={periode.id}>
                <div className="flex items-center gap-2 text-[13px] font-black text-charcoal">
                  Periode {periode.namaPeriode}
                  <span className="h-5 px-2 rounded-full bg-zinc-50 border-2 border-zinc-100 text-[10px] font-black text-pencil inline-flex items-center">{STATUS_LABEL[periode.status] || periode.status}</span>
                  <span className="text-[11px] font-bold text-faded">{rows.length} prestasi</span>
                </div>
                <ol className="mt-3 ml-3 border-l-2 border-zinc-100 space-y-3">
                  {shown.map((r) => {
                    const Icon = ICONS[r.indikatorKode] || Stack;
                    return (
                      <li key={r.id} className="relative pl-6">
                        <span className="absolute -left-[9px] top-3 w-4 h-4 rounded-full bg-eager border-2 border-white ring-2 ring-story" aria-hidden="true" />
                        <button type="button" onClick={() => onOpen(r)} className="w-full text-left rounded-[14px] border-2 border-zinc-100 hover:border-zinc-300 p-3 flex items-start gap-3 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ink/30">
                          <span className="w-9 h-9 rounded-[10px] bg-story text-eager-dark flex items-center justify-center shrink-0"><Icon size={18} weight="duotone" /></span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[13px] font-black text-charcoal truncate">{r.summary[0] || r.indikatorNama}</span>
                            <span className="block text-[11px] font-medium text-pencil">
                              {r.indikatorNama}{r.tingkatWilayah ? ` • ${TINGKAT[r.tingkatWilayah] || r.tingkatWilayah}` : ''} • {formatTanggal(r.tanggal)}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
                {rows.length > PER_PERIODE && (
                  <div className="mt-3 ml-3 pl-6 flex gap-3 text-[12px] font-black">
                    <button type="button" className="text-eager-dark hover:underline" onClick={() => setSemua((s) => { const n = new Set(s); if (open) n.delete(periode.id); else n.add(periode.id); return n; })}>
                      {open ? 'Ringkas' : `Tampilkan semua (${rows.length})`}
                    </button>
                    <button type="button" className="text-pencil hover:underline" onClick={() => onOpenPeriode(periode.id)}>Buka arsip periode</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
