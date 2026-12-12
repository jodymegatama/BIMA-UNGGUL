import { Trash } from 'phosphor-react';
import StatusBadge from '../shared/StatusBadge';
import CapaianFields from './CapaianFields';

/**
 * CapaianRow — kartu form satu baris capaian (dipakai panel edit Riwayat Submission).
 * Field dinamis dirender oleh CapaianFields (sama dengan modal Input Capaian).
 */
export default function CapaianRow({ row, indikatorKode, onChange, onRemove, showStatus = true }) {
  return (
    <div className="rounded-[16px] border-2 border-zinc-200 bg-white p-4 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-full bg-zinc-50 border-2 border-zinc-200 flex items-center justify-center text-[10px] font-black text-faded">#{row._idx}</span>
          {showStatus && <StatusBadge status={row.status || 'Draft'} size="sm" />}
        </div>
        <button onClick={() => onRemove(row.id)} className="w-8 h-8 rounded-full border-2 border-zinc-200 bg-white flex items-center justify-center hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-faded transition" aria-label="Hapus baris">
          <Trash size={14} weight="regular" />
        </button>
      </div>

      <div className="mt-3 grid gap-3">
        <CapaianFields
          values={row}
          indikatorKode={indikatorKode}
          errors={row._error}
          idPrefix={`row-${row.id}`}
          onChange={(field, value) => onChange(row.id, field, value)}
        />
        {row.alasan && row.status === 'Ditolak' && (
          <div className="rounded-[12px] bg-red-50 border-2 border-red-200 p-3">
            <div className="text-[11px] font-black text-red-900 uppercase">Alasan penolakan Admin</div>
            <p className="text-[12px] font-medium text-red-800 mt-1">{row.alasan}</p>
          </div>
        )}
      </div>
    </div>
  );
}
