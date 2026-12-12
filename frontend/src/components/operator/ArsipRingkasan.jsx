import { useState } from 'react';
import { Medal, ChartLineUp, CheckCircle, Star } from 'phosphor-react';
import { ICONS } from './CapaianDetailModal';
import { STATUS_LABEL } from '../../lib/periode';

const CARD = 'rounded-[16px] border-2 border-zinc-200 bg-white p-4 shadow-card';

function Stat({ icon: Icon, tile, label, value, sub, title }) {
  return (
    <div className={CARD} title={title}>
      <div className="flex items-center gap-2 text-[12px] font-black text-pencil">
        <span className={`w-8 h-8 rounded-[10px] flex items-center justify-center ${tile}`}><Icon size={16} weight="bold" /></span>
        {label}
      </div>
      <div className={`font-display font-black text-charcoal mt-3 ${String(value).length > 6 ? 'text-[16px] leading-tight line-clamp-2 min-h-[2.1rem]' : 'text-[28px] leading-none truncate'}`}>{value}</div>
      <div className="mt-1.5 text-[11px] font-medium text-faded">{sub}</div>
    </div>
  );
}

/**
 * ArsipRingkasan — pemilih periode + 4 kartu stat untuk periode terpilih.
 * Data tak tersedia tetap tampil sebagai "-" dengan keterangan (kartu tidak pernah hilang).
 */
export default function ArsipRingkasan({ periodes }) {
  const [pilih, setPilih] = useState(periodes[0]?.id);
  const p = periodes.find((x) => x.id === pilih) || periodes[0];
  if (!p) return null;
  const IndIcon = (p.indikatorTerkuat && ICONS[p.indikatorTerkuat.kode]) || Star;
  const noSkor = p.skor == null;

  return (
    <section aria-label="Ringkasan periode" className="space-y-3">
      <div role="group" aria-label="Pilih periode" className="flex flex-wrap items-center gap-1.5">
        {periodes.map((x) => (
          <button key={x.id} type="button" aria-pressed={x.id === p.id} onClick={() => setPilih(x.id)} className={`h-8 px-3.5 rounded-full border-2 text-[12px] font-black transition ${x.id === p.id ? 'bg-eager border-eager-dark text-white' : 'bg-white border-zinc-200 text-pencil hover:border-charcoal'}`}>{x.namaPeriode}</button>
        ))}
        <span className="text-[11px] font-bold text-faded ml-1">{STATUS_LABEL[p.status] || p.status}</span>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat
          icon={Medal} tile="bg-amber-50 text-amber-600" label="Peringkat"
          value={p.ranking ? `#${p.ranking.rank}` : '-'}
          sub={p.ranking ? `dari ${p.ranking.total} madrasah ${p.ranking.kelompok}` : 'Menunggu finalisasi periode'}
          title="Dihitung dari madrasah aktif saat ini, sama seperti leaderboard publik"
        />
        <Stat icon={ChartLineUp} tile="bg-story text-eager-dark" label="Skor total" value={noSkor ? '-' : p.skor} sub={noSkor ? 'Bobot periode belum tersedia' : 'Dari capaian disetujui'} />
        <Stat icon={CheckCircle} tile="bg-sky-50 text-spark-dark" label="Prestasi terverifikasi" value={p.disetujui} sub={`dari ${p.totalCapaian} capaian`} />
        <Stat icon={IndIcon} tile="bg-violet-50 text-violet-600" label="Indikator terkuat" value={p.indikatorTerkuat?.nama || '-'} sub={p.indikatorTerkuat ? `Skor ${p.indikatorTerkuat.skor}` : 'Belum ada skor'} />
      </div>
    </section>
  );
}
