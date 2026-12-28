import { Megaphone } from 'phosphor-react';
import IsiPengumuman from './IsiPengumuman';
import { usePengumuman } from '../../lib/pengumuman';

export const tanggalTayang = (iso) => new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

/** Semua pengumuman yang pernah tayang untuk zona ini, termasuk yang sudah selesai. */
export default function DaftarPengumuman({ api }) {
  const { list, loading } = usePengumuman(api);
  return (
    <section className="rounded-[16px] border-2 border-zinc-200 bg-white p-5 shadow-card print:hidden">
      <h2 className="font-display font-black text-[14px] text-charcoal flex items-center gap-2">
        <Megaphone size={18} weight="fill" /> Pengumuman
      </h2>
      {!list.length && <p className="mt-2 text-[12px] font-medium text-pencil">{loading ? 'Memuat...' : 'Belum ada pengumuman.'}</p>}
      {list.map((p, i) => (
        <details key={p.id} open={i === 0 && p.tayang} className="mt-3 rounded-[12px] border-2 border-zinc-100 px-4 py-3">
          <summary className="cursor-pointer text-[13px] font-black text-charcoal">
            {p.judul}
            {p.tayang && <span className="ml-2 px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black">Baru</span>}
            <span className="block text-[11px] font-bold text-faded">{tanggalTayang(p.mulaiTayang)}</span>
          </summary>
          <IsiPengumuman html={p.isi} className="mt-2" />
        </details>
      ))}
    </section>
  );
}
