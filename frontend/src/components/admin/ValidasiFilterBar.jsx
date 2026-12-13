import { Funnel, MagnifyingGlass } from 'phosphor-react';
import Select from '../shared/Select';
import { INDIKATORS, KELOMPOKS, kelompokLabel } from '../../constants/indikator';

const statusOptions = ['Semua', 'Menunggu', 'Disetujui', 'Ditolak', 'Draft'];

// periodes: [{ id, namaPeriode }] dari /api/periode — value select = id (dikirim sebagai periodeId).
export const DEFAULT_FILTERS = { status: 'Menunggu', indikator: 'Semua', periode: 'Semua', q: '', kelompok: 'Semua' };

export default function ValidasiFilterBar({ filters, onChange, periodes = [] }) {
  const set = (k, v) => onChange({ ...filters, [k]: v });

  return (
    <div className="rounded-[16px] border-2 border-zinc-200 bg-white p-4 shadow-card">
      <div className="flex flex-wrap gap-3">
        <Select variant="filter" netral="Semua" aria-label="Filter status" value={filters.status} onChange={(v) => set('status', v)} options={statusOptions.map((s) => ({ value: s, label: s }))} />

        <Select variant="filter" netral="Semua" aria-label="Filter indikator" value={filters.indikator} onChange={(v) => set('indikator', v)} options={[{ value: 'Semua', label: 'Semua Indikator' }, ...INDIKATORS.map((ind) => ({ value: ind.kode, label: ind.nama }))]} />

        <Select variant="filter" netral="Semua" aria-label="Filter periode" value={filters.periode} onChange={(v) => set('periode', v)} options={[{ value: 'Semua', label: 'Semua Periode' }, ...periodes.map((p) => ({ value: String(p.id), label: p.namaPeriode }))]} />

        <div className="relative flex-1 min-w-[200px]">
          <MagnifyingGlass size={16} weight="regular" color="#afafaf" className="absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            id="validasi-search"
            name="validasi-search"
            type="search"
            autoComplete="off"
            aria-label="Cari madrasah atau kata kunci"
            value={filters.q}
            onChange={(e) => set('q', e.target.value)}
            placeholder="Cari madrasah / kegiatan / institusi..."
            className="w-full h-9 pl-9 pr-3 rounded-full border-2 border-zinc-200 bg-white text-[13px] font-medium text-charcoal placeholder:text-faded focus:outline-none focus:border-ink"
          />
        </div>

        <button
          onClick={() => onChange(DEFAULT_FILTERS)}
          className="h-9 px-4 rounded-full bg-zinc-50 border-2 border-zinc-200 text-[12px] font-black text-pencil hover:border-charcoal hover:text-charcoal active:translate-y-[1px] transition"
        >
          Reset
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {/* Chip kelompok: seleksi di onPointerDown — memicu refetch antrian yang
            mengganti isi tabel, jadi klik bisa tertelan saat DOM di-rebuild.
            Keyboard tetap lewat onClick (e.detail === 0). */}
        {['Semua', ...KELOMPOKS].map((k) => (
          <button
            key={k}
            onPointerDown={(e) => { if (e.pointerType !== 'keyboard') set('kelompok', k); }}
            onClick={(e) => { if (e.detail === 0) set('kelompok', k); }}
            className={`h-7 px-3 rounded-full border-2 text-[11px] font-black transition ${filters.kelompok === k ? 'bg-ink text-white border-black shadow-[0_2px_0_0_#000437]' : 'bg-white border-zinc-200 text-charcoal hover:border-zinc-300 hover:bg-zinc-50 active:translate-y-[1px]'}`}
          >
            {kelompokLabel(k)}
          </button>
        ))}
      </div>

      <div className="mt-3 flex items-center gap-1.5 text-[11px] font-bold text-faded">
        <Funnel size={12} weight="regular" color="#afafaf" /> Filter: status • indikator • periode • kelompok • kata kunci
      </div>
    </div>
  );
}
