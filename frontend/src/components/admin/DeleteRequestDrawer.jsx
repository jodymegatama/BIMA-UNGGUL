import { CheckCircle, XCircle, Buildings, Link as LinkIcon } from 'phosphor-react';
import DeleteRequestStatusBadge from '../operator/DeleteRequestStatusBadge';
import Drawer from '../shared/Drawer';

/**
 * DeleteRequestDrawer — detail permintaan hapus di panel kanan (menggantikan DeleteRequestActionModal).
 * Aksi memanggil onApprove/onReject(item, rect): parent membuka popover konfirmasi/alasan di dekat tombol.
 */
export default function DeleteRequestDrawer({ item, onClose, onApprove, onReject }) {
  const isMenunggu = item?.statusRequest === 'Menunggu Persetujuan';
  const rectOf = (e) => e.currentTarget.getBoundingClientRect();

  return (
    <Drawer
      open={Boolean(item)}
      onClose={onClose}
      title={item?.namaKegiatan || ''}
      subtitle={item && <span className="inline-flex items-center gap-1.5"><Buildings size={12} weight="regular" /> {item.madrasahNama} • {item.madrasahKelompok}</span>}
      headerExtra={item && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <DeleteRequestStatusBadge status={item.statusRequest} />
          <span className="inline-flex items-center h-6 px-2 rounded-full bg-zinc-50 border-2 border-zinc-200 text-[11px] font-mono font-bold text-charcoal">{item.indikatorKode}</span>
          <span className="inline-flex items-center h-6 px-2 rounded-full bg-zinc-50 border-2 border-zinc-200 text-[11px] font-mono font-bold text-pencil">#{item.submissionItemId}</span>
        </div>
      )}
      footer={item && isMenunggu && (
        <div className="flex flex-wrap gap-2">
          <button onClick={(e) => onApprove(item, rectOf(e))} className="flex-1 min-w-[130px] inline-flex items-center justify-center gap-1.5 h-10 rounded-[12px] bg-eager border-2 border-eager-dark text-white font-black text-[13px] shadow-sticker hover:brightness-[1.03] active:translate-y-[2px] active:shadow-none">
            <CheckCircle size={16} weight="fill" color="white" /> Setujui Hapus
          </button>
          <button onClick={(e) => onReject(item, rectOf(e))} className="flex-1 min-w-[130px] inline-flex items-center justify-center gap-1.5 h-10 rounded-[12px] bg-red-50 border-2 border-red-200 text-red-600 font-black text-[13px] hover:border-red-400 active:translate-y-[1px] transition">
            <XCircle size={16} weight="bold" /> Tolak
          </button>
        </div>
      )}
    >
      {item && (
        <>
          <div className="rounded-[12px] bg-zinc-50 border-2 border-zinc-100 p-4">
            <div className="text-[11px] font-black tracking-wide text-faded uppercase">Alasan Operator</div>
            <p className="text-[13px] font-medium text-charcoal mt-1">{item.alasan}</p>
            <div className="text-[11px] font-bold text-faded mt-1">Diajukan {item.requestedAt ? new Date(item.requestedAt).toLocaleString('id-ID') : '-'}</div>
          </div>

          <div className="rounded-[12px] bg-zinc-50 border-2 border-zinc-100 p-4 grid grid-cols-2 gap-3 text-[12px]">
            <div className="col-span-2"><span className="font-bold text-faded">Indikator</span><div className="font-black text-charcoal">{item.indikatorNama}</div></div>
            <div><span className="font-bold text-faded">Institusi</span><div className="font-black text-charcoal">{item.institusi}</div></div>
            <div><span className="font-bold text-faded">Skor</span><div className="font-black text-charcoal">{item.skor ?? '-'}</div></div>
            <div><span className="font-bold text-faded">Periode</span><div className="font-black text-charcoal">{item.periode}</div></div>
          </div>

          {item.linkBukti && item.linkBukti !== '#' && (
            <a href={item.linkBukti} target="_blank" rel="noreferrer" className="flex items-center gap-2 h-11 px-4 rounded-[12px] bg-white border-2 border-zinc-200 hover:border-ink text-[13px] font-black text-charcoal">
              <LinkIcon size={16} weight="bold" /> Buka Bukti Fisik (tab baru)
            </a>
          )}

          {!isMenunggu && (
            <div className={`rounded-[12px] border-2 p-3 ${item.statusRequest === 'Disetujui' ? 'bg-story border-[#b8eb8a]' : item.statusRequest === 'Ditolak' ? 'bg-red-50 border-red-200' : 'bg-white border-zinc-200'}`}>
              <div className="text-[11px] font-black uppercase tracking-wide text-charcoal">Status: {item.statusRequest}</div>
              {item.alasanAdmin && <div className="text-[12px] font-medium mt-1 text-charcoal">Alasan peninjau: {item.alasanAdmin}</div>}
              {item.reviewedAt && <div className="text-[11px] font-bold text-faded">Ditinjau {new Date(item.reviewedAt).toLocaleString('id-ID')} {item.reviewedBy ? `• ${item.reviewedBy}` : ''}</div>}
              {item.statusRequest === 'Disetujui' && <div className="text-[11px] font-bold text-eager-dark mt-1">Soft-delete — skor madrasah dihitung ulang, tercatat di audit log.</div>}
            </div>
          )}
        </>
      )}
    </Drawer>
  );
}
