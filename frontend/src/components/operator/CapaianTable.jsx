import { Eye, PencilSimple, PaperPlaneTilt, Trash } from 'phosphor-react';
import IconAction from '../shared/IconAction';
import StatusBadge from '../shared/StatusBadge';
import { NO_CELL } from '../shared/Pagination';
import { isEditable } from '../../lib/capaianRows';

const LOCKED_REASON = 'Input ditutup — periode cutoff';

/**
 * Empat soft icon button — selalu dirender dengan urutan tetap; yang tidak berlaku
 * memakai aria-disabled + tooltip alasan (posisi ikon stabil antarbaris).
 */
export function RowActions({ row, locked, readOnly = false, onView, onEdit, onSubmit, onDelete, onRequestDelete }) {
  const editable = isEditable(row);
  if (readOnly) return <div className="flex items-center justify-end gap-1.5"><IconAction icon={Eye} tone="approve" label="Lihat detail" align="end" onClick={() => onView(row)} /></div>;
  // Disetujui: slot hapus berubah jadi "Ajukan hapus" (perlu persetujuan admin)
  const approved = row.status === 'Disetujui';
  const pending = row.hapusReq?.status === 'menunggu';
  const sentReason = 'Sudah dikirim — tidak bisa diedit';
  return (
    <div className="flex items-center justify-end gap-1.5">
      <IconAction icon={Eye} tone="approve" label="Lihat detail" onClick={() => onView(row)} />
      <IconAction
        icon={PencilSimple}
        label="Edit capaian"
        disabled={locked || !editable}
        disabledReason={locked ? LOCKED_REASON : sentReason}
        onClick={() => onEdit(row)}
      />
      <IconAction
        icon={PaperPlaneTilt}
        tone="approve"
        label="Kirim untuk validasi"
        disabled={locked || !editable}
        disabledReason={locked ? LOCKED_REASON : 'Sudah dikirim'}
        onClick={() => onSubmit(row)}
      />
      <IconAction
        icon={Trash}
        tone="reject"
        label={approved ? 'Ajukan hapus' : 'Hapus draft'}
        align="end"
        disabled={approved ? pending : (locked || row.status !== 'Draft')}
        disabledReason={approved ? 'Permintaan hapus sedang menunggu admin' : locked ? LOCKED_REASON : 'Hanya draft yang bisa dihapus'}
        onClick={() => (approved ? onRequestDelete(row) : onDelete(row))}
      />
    </div>
  );
}

/** "hari ini" / "kemarin" / "n hari lalu" — keterangan ringan di bawah tanggal. */
export function relatifHari(iso, now = new Date()) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const day = (x) => Date.UTC(x.getFullYear(), x.getMonth(), x.getDate());
  const n = Math.round((day(now) - day(d)) / 86400000);
  return n <= 0 ? 'hari ini' : n === 1 ? 'kemarin' : `${n} hari lalu`;
}

const tanggalPendek = (iso) => new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

/** Badge status permintaan hapus (menunggu / ditolak admin); yang disetujui = baris sudah hilang. */
export function HapusBadge({ row }) {
  const s = row.hapusReq?.status;
  if (s !== 'menunggu' && s !== 'ditolak') return null;
  const cls = s === 'menunggu' ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-red-50 border-red-200 text-red-700';
  return <span className={`inline-flex items-center h-5 px-2 rounded-full border-2 text-[10px] font-black whitespace-nowrap ${cls}`}>{s === 'menunggu' ? 'Hapus diminta' : 'Hapus ditolak'}</span>;
}

function IndikatorChip({ row }) {
  return (
    <span className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-[8px] bg-zinc-50 border-2 border-zinc-100 text-[11px] font-black text-charcoal whitespace-nowrap">
      {row.indikatorNo && <span className="text-faded">{row.indikatorNo}</span>}
      {row.indikatorShort || row.indikatorNama}
    </span>
  );
}

function Kegiatan({ row }) {
  const sub = row.summary.slice(1).join(' • ') || row.subjudul;
  return (
    <>
      <div className="text-[14px] font-black text-charcoal leading-tight line-clamp-2">{row.summary[0] || <span className="text-faded font-bold">Belum diisi</span>}</div>
      {sub && <div className="mt-0.5 text-[12px] font-medium text-pencil truncate max-w-[30ch]">{sub}</div>}
      {row.status === 'Ditolak' && row.alasan && (
        <div className="mt-1 text-[11px] font-bold text-red-700 line-clamp-2">Ditolak: {row.alasan}</div>
      )}
    </>
  );
}

const checkboxCls = 'w-4 h-4 rounded accent-eager disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed';

/**
 * CapaianTable — tabel CRUD capaian (desktop) + kartu ringkas (mobile).
 * Props: rows (baris halaman aktif), offset (nomor awal), selected:Set<id>, onToggle(id),
 *        onToggleAll(checked), locked, showIndikator, onView/onEdit/onSubmit/onDelete(row)
 */
export default function CapaianTable({ rows, offset = 0, selected, onToggle, onToggleAll, locked = false, readOnly = false, showIndikator = true, showDiubah = true, ...actions }) {
  const selectable = rows.filter((r) => isEditable(r) && !locked);
  const allChecked = selectable.length > 0 && selectable.every((r) => selected.has(r.id));

  return (
    <>
      {/* Desktop */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-zinc-50 border-b-2 border-zinc-100">
              {!readOnly && <th className="pl-4 pr-1 py-4 w-8">
                <input
                  type="checkbox"
                  aria-label="Pilih semua baris yang bisa dikirim di halaman ini"
                  className={checkboxCls}
                  checked={allChecked}
                  disabled={selectable.length === 0}
                  onChange={(e) => onToggleAll(e.target.checked)}
                />
              </th>}
              <th className="px-3 py-4 text-[11px] font-black tracking-wide text-faded uppercase text-center">No</th>
              <th className="px-3 py-4 text-[11px] font-black tracking-wide text-faded uppercase">Kegiatan</th>
              {showIndikator && <th className="px-3 py-4 text-[11px] font-black tracking-wide text-faded uppercase">Indikator</th>}
              <th className="px-3 py-4 text-[11px] font-black tracking-wide text-faded uppercase">Status</th>
              {showDiubah && <th className="px-3 py-4 text-[11px] font-black tracking-wide text-faded uppercase hidden lg:table-cell">Diubah</th>}
              <th className="pl-3 pr-4 py-4 text-[11px] font-black tracking-wide text-faded uppercase text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {rows.map((r, i) => {
              const canSelect = isEditable(r) && !locked;
              return (
                <tr key={r.id} className={`hover:bg-zinc-50/70 ${selected.has(r.id) ? 'bg-story/40' : ''}`}>
                  {!readOnly && <td className="pl-4 pr-1 py-4">
                    <input
                      type="checkbox"
                      aria-label={`Pilih baris ${offset + i + 1}`}
                      className={checkboxCls}
                      checked={selected.has(r.id)}
                      disabled={!canSelect}
                      onChange={() => onToggle(r.id)}
                    />
                  </td>}
                  <td className={`px-3 py-3 ${NO_CELL}`}>{offset + i + 1}</td>
                  <td className="px-3 py-4 min-w-[180px]"><Kegiatan row={r} /></td>
                  {showIndikator && (
                    <td className="px-3 py-4">
                      <IndikatorChip row={r} />
                    </td>
                  )}
                  <td className="px-3 py-4"><div className="flex flex-col items-start gap-1"><StatusBadge status={r.status} /><HapusBadge row={r} /></div></td>
                  {showDiubah && <td className="px-3 py-4 hidden lg:table-cell whitespace-nowrap">
                    <div className="text-[12px] font-bold text-charcoal">{tanggalPendek(r.updatedAt)}</div>
                    <div className="text-[11px] font-medium text-faded">{relatifHari(r.updatedAt)}</div>
                  </td>}
                  <td className="pl-3 pr-4 py-4"><RowActions row={r} locked={locked} readOnly={readOnly} {...actions} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile — kartu ringkas, ikon aksi yang sama */}
      <ul className="md:hidden divide-y-2 divide-zinc-100">
        {rows.map((r, i) => {
          const canSelect = isEditable(r) && !locked;
          return (
            <li key={r.id} className={`p-4 ${selected.has(r.id) ? 'bg-story/40' : ''}`}>
              <div className="flex items-start gap-3">
                {!readOnly && <input
                  type="checkbox"
                  aria-label={`Pilih baris ${offset + i + 1}`}
                  className={`${checkboxCls} mt-0.5`}
                  checked={selected.has(r.id)}
                  disabled={!canSelect}
                  onChange={() => onToggle(r.id)}
                />}
                <span className="w-6 shrink-0 text-center text-[11px] font-bold text-faded tabular-nums mt-0.5" aria-hidden="true">{offset + i + 1}</span>
                <div className="min-w-0 flex-1">
                  <Kegiatan row={r} />
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={r.status} />
                    <HapusBadge row={r} />
                    {showIndikator && <IndikatorChip row={r} />}
                  </div>
                </div>
              </div>
              <div className="mt-3"><RowActions row={r} locked={locked} readOnly={readOnly} {...actions} /></div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
