import { Eye, CheckCircle, XCircle } from 'phosphor-react';
import DeleteRequestStatusBadge from '../operator/DeleteRequestStatusBadge';
import IconAction from '../shared/IconAction';
import { NO_CELL } from '../shared/Pagination';

const TH = 'px-4 py-3 text-[11px] font-black tracking-wide text-faded uppercase';

/**
 * DeleteRequestPanel — tabel permintaan hapus (pola sama dengan tabel Validasi):
 * baris lapang, pill soft, kolom AKSI ikon + tooltip. Popover/drawer dikelola parent.
 * onApprove/onReject menerima (item, rect) — rect = posisi ikon untuk menempatkan popover.
 */
export default function DeleteRequestPanel({ items = [], onView, onApprove, onReject, activeId, offset = 0, children }) {
  return (
    <div className="rounded-[16px] border-2 border-zinc-200 bg-white overflow-hidden shadow-card">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-zinc-50 border-b-2 border-zinc-100">
              <th className={`${TH} text-center`}>No</th>
              <th className={TH}>Madrasah</th>
              <th className={TH}>Capaian</th>
              <th className={TH}>Alasan Operator</th>
              <th className={TH}>Diajukan</th>
              <th className={TH}>Status</th>
              <th className={`${TH} text-right`}>Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {items.map((it, i) => {
              const menunggu = it.statusRequest === 'Menunggu Persetujuan';
              return (
                <tr key={it.id} className={`cursor-pointer transition ${activeId === it.id ? 'bg-zinc-50' : 'hover:bg-zinc-50/70'}`} onClick={() => onView?.(it)}>
                  <td className={`px-4 py-4 ${NO_CELL}`}>{offset + i + 1}</td>
                  <td className="px-4 py-4">
                    <div className="text-[12px] font-black text-charcoal leading-tight">{it.madrasahNama}</div>
                    <div className="text-[11px] font-bold text-pencil">{it.madrasahKelompok}</div>
                  </td>
                  <td className="px-4 py-4 min-w-[200px]">
                    <div className="text-[12px] font-bold text-charcoal leading-tight line-clamp-2">{it.namaKegiatan}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center h-5 px-2 rounded-full bg-zinc-50 border-2 border-zinc-200 text-[10px] font-mono font-bold text-charcoal">{it.indikatorKode}</span>
                      {it.skor != null && <span className="text-[11px] font-bold text-pencil">Skor {it.skor}</span>}
                    </div>
                  </td>
                  <td className="px-4 py-4 max-w-[220px]">
                    <div className="text-[12px] font-medium text-charcoal leading-tight line-clamp-2">{it.alasan}</div>
                  </td>
                  <td className="px-4 py-4 text-[11px] font-bold text-pencil whitespace-nowrap">
                    {it.requestedAt ? new Date(it.requestedAt).toLocaleDateString('id-ID') : '-'}
                  </td>
                  <td className="px-4 py-4"><DeleteRequestStatusBadge status={it.statusRequest} /></td>
                  <td className="px-4 py-4">
                    <div className="flex justify-end gap-1.5">
                      <IconAction align="end" icon={Eye} label="Tinjau detail" onClick={() => onView?.(it)} />
                      <IconAction align="end" icon={CheckCircle} tone="approve" label="Setujui hapus" disabled={!menunggu} disabledReason="Sudah ditinjau" onClick={(e) => onApprove?.(it, e.currentTarget.getBoundingClientRect())} />
                      <IconAction align="end" icon={XCircle} tone="reject" label="Tolak permintaan" disabled={!menunggu} disabledReason="Sudah ditinjau" onClick={(e) => onReject?.(it, e.currentTarget.getBoundingClientRect())} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {items.length === 0 && <div className="p-8 text-center text-[13px] font-bold text-faded">Tidak ada permintaan hapus sesuai filter</div>}
      {children}
    </div>
  );
}
