import { useState } from 'react';
import { Link as LinkIcon, CheckCircle, XCircle, ArrowCounterClockwise, WarningCircle, Calendar, CaretLeft, CaretRight } from 'phosphor-react';
import StatusBadge from '../shared/StatusBadge';
import { SkorPreviewCard } from './SkorPreview';
import Drawer from '../shared/Drawer';
import KriteriaIndikator from '../shared/KriteriaIndikator';
import ReasonPopover from '../shared/ReasonPopover';
import { ALASAN_TOLAK_VALIDASI } from '../../constants/alasan';

const Field = ({ label, children }) => (
  <div><span className="font-bold text-faded">{label}</span><div className="font-black text-charcoal">{children}</div></div>
);

/**
 * ValidasiDrawer — detail submission di panel kanan (menggantikan ValidasiDetailModal).
 * Navigasi Sebelumnya/Berikutnya tanpa menutup; aksi di footer. Setelah setujui/tolak,
 * parent memindah `item` ke antrean Menunggu berikutnya.
 */
export default function ValidasiDrawer({ item, onClose, onPrev, onNext, position, onApprove, onReject, onRevoke, apiBase = '/api/admin' }) {
  const [reason, setReason] = useState(null); // { mode: 'reject'|'revoke', rect }

  const open = (mode) => (e) => setReason({ mode, rect: e.currentTarget.getBoundingClientRect() });

  const footer = item && (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {item.status === 'Menunggu' && !item.pending && (
          <>
            <button onClick={() => onApprove(item.id)} className="flex-1 min-w-[130px] inline-flex items-center justify-center gap-1.5 h-10 rounded-[12px] bg-eager border-2 border-eager-dark text-white font-black text-[13px] shadow-sticker hover:brightness-[1.03] active:translate-y-[2px] active:shadow-none">
              <CheckCircle size={16} weight="fill" color="white" /> Setujui
            </button>
            <button onClick={open('reject')} className="flex-1 min-w-[130px] inline-flex items-center justify-center gap-1.5 h-10 rounded-[12px] bg-red-50 border-2 border-red-200 text-red-600 font-black text-[13px] hover:border-red-400 active:translate-y-[1px] transition">
              <XCircle size={16} weight="bold" /> Tolak
            </button>
          </>
        )}
        {item.pending && <div className="text-[12px] font-bold text-eager-dark">Disetujui — tersimpan dalam beberapa detik (bisa dibatalkan lewat notifikasi).</div>}
        {item.status === 'Disetujui' && !item.pending && (
          <button onClick={open('revoke')} className="inline-flex items-center gap-1.5 h-10 px-4 rounded-[12px] bg-amber-50 border-2 border-amber-200 text-amber-700 font-black text-[13px] hover:border-amber-400 active:translate-y-[1px] transition">
            <ArrowCounterClockwise size={16} weight="bold" /> Tarik persetujuan
          </button>
        )}
        {item.status === 'Ditolak' && (
          <button onClick={() => onApprove(item.id)} className="inline-flex items-center gap-1.5 h-10 px-4 rounded-[12px] bg-story border-2 border-[#b8eb8a] text-eager-dark font-black text-[13px] hover:border-eager active:translate-y-[1px] transition">
            <CheckCircle size={16} weight="fill" /> Setujui ulang
          </button>
        )}
      </div>
      <div className="flex items-center justify-between text-[11px] font-bold text-faded">
        <button onClick={onPrev} disabled={!onPrev} className="inline-flex items-center gap-1 h-8 px-3 rounded-full bg-white border-2 border-zinc-200 text-charcoal font-black hover:border-charcoal disabled:opacity-40 disabled:pointer-events-none"><CaretLeft size={12} weight="bold" /> Sebelumnya</button>
        <span>{position}</span>
        <button onClick={onNext} disabled={!onNext} className="inline-flex items-center gap-1 h-8 px-3 rounded-full bg-white border-2 border-zinc-200 text-charcoal font-black hover:border-charcoal disabled:opacity-40 disabled:pointer-events-none">Berikutnya <CaretRight size={12} weight="bold" /></button>
      </div>
    </div>
  );

  return (
    <Drawer
      open={Boolean(item)}
      onClose={onClose}
      title={item?.namaKegiatan || ''}
      subtitle={item && `${item.madrasahNama} • ${item.madrasahKelompok}`}
      headerExtra={item && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <StatusBadge status={item.status} />
          <span className="inline-flex items-center h-6 px-2 rounded-full bg-zinc-50 border-2 border-zinc-200 text-[11px] font-mono font-bold text-charcoal">{item.indikatorKode}</span>
          <span className="inline-flex items-center h-6 px-2 rounded-full bg-zinc-50 border-2 border-zinc-200 text-[11px] font-mono font-bold text-pencil">#{item.id}</span>
        </div>
      )}
      footer={footer}
    >
      {item && (
        <>
          {item.tahun != null && (
            <div className="inline-flex items-center gap-1.5 h-7 px-3 rounded-full bg-story border-2 border-[#b8eb8a] text-[11px] font-black text-eager-dark">
              <Calendar size={12} weight="fill" color="#4caf00" /> Tahun bukti {item.tahun} — pastikan bukti tahun berjalan
            </div>
          )}

          {/* linkBukti nullable di DB (draft boleh tanpa bukti); submit mewajibkannya — guard untuk baris lama. */}
          {item.linkBukti ? (
            <a href={item.linkBukti} target="_blank" rel="noreferrer" className="flex items-center gap-2 h-11 px-4 rounded-[12px] bg-white border-2 border-zinc-200 hover:border-ink text-[13px] font-black text-charcoal">
              <LinkIcon size={16} weight="bold" /> Buka Bukti Fisik (tab baru)
            </a>
          ) : (
            <div className="flex items-center gap-2 h-11 px-4 rounded-[12px] bg-red-50 border-2 border-red-200 text-[13px] font-black text-red-800">
              <WarningCircle size={16} weight="fill" /> Bukti fisik belum dilampirkan
            </div>
          )}

          <SkorPreviewCard preview={item.preview} status={item.status} indikator={item.indikatorNama} />

          <KriteriaIndikator key={item.indikatorKode} kode={item.indikatorKode} apiBase={apiBase} />

          <div className="rounded-[12px] bg-zinc-50 border-2 border-zinc-100 p-4 space-y-3">
            <div className="text-[11px] font-black tracking-wide text-faded uppercase">Detail capaian</div>
            <div className="grid grid-cols-2 gap-3 text-[12px]">
              <div className="col-span-2"><Field label="Indikator">{item.indikatorNama}</Field></div>
              {item.namaKegiatan && <div className="col-span-2"><Field label="Nama Kegiatan/Penghargaan">{item.namaKegiatan}</Field></div>}
              {item.institusi && item.institusi !== '-' && <Field label="Institusi Penerbit">{item.institusi}</Field>}
              {item._raw?.namaPeserta && <Field label="Nama Peserta/Murid">{item._raw.namaPeserta}</Field>}
              {item._raw?.statusPegawai && <Field label="Status Pegawai">{item._raw.statusPegawai === 'non_asn' ? 'non-ASN' : 'ASN'}</Field>}
              {item.tingkat && item.tingkat !== '-' && <Field label="Tingkat Wilayah">{item.tingkat}</Field>}
              {item._raw?.jp != null && <Field label="Total JP">{item._raw.jp}</Field>}
              {item._raw?.akreditasi && <Field label="Akreditasi">Ya (minimal A, masih berlaku)</Field>}
              {item._raw?.jenjangPendidikan && <Field label="Jenjang Pendidikan">{item._raw.jenjangPendidikan.toUpperCase()}</Field>}
              {item._raw?.jumlah != null && item._raw.jumlah !== '' && <Field label="Jumlah Pendidik dan Tenaga Kependidikan Lulus Jenjang Lanjutan">{item._raw.jumlah}</Field>}
              {item._raw?.pembilang != null && item._raw?.penyebut != null && (
                <Field label="Rasio">
                  {item._raw.pembilang} dari {item._raw.penyebut}
                  {Number(item._raw.penyebut) > 0 ? ` = ${((Number(item._raw.pembilang) / Number(item._raw.penyebut)) * 100).toFixed(1).replace(/\.0$/, '')}%` : ' = 0%'}
                </Field>
              )}
              <Field label="Periode">{item.periode}</Field>
              <Field label="Diajukan">{new Date(item.tanggalSubmit).toLocaleString('id-ID')}</Field>
              <div className="col-span-2"><span className="font-bold text-faded">Catatan</span><div className="font-medium text-charcoal">{item.catatan || '-'}</div></div>
            </div>
          </div>

          {item.alasan && (
            <div className="rounded-[12px] bg-red-50 border-2 border-red-200 p-3 text-[12px]">
              <span className="font-black text-red-900">Alasan penolakan sebelumnya:</span> <span className="font-medium text-red-800">{item.alasan}</span>
            </div>
          )}

          {item.indikatorKode === 'siswa_lanjutan_unggulan' && (
            <p className="text-[12px] leading-5 font-medium text-pencil">
              Link bukti kelulusan dan akreditasi A: periksa bukti kelulusan tahun berjalan dan bukti akreditasi A universitas atau sekolah tujuan (institusi, bukan program studi) pada tautan publik berikut.
            </p>
          )}
        </>
      )}

      {reason && item && (
        <ReasonPopover
          key={`${item.id}-${reason.mode}`}
          anchorRect={reason.rect}
          onClose={() => setReason(null)}
          title={reason.mode === 'reject' ? 'Alasan penolakan (wajib)' : 'Alasan tarik persetujuan (wajib)'}
          confirmLabel={reason.mode === 'reject' ? 'Tolak' : 'Tarik persetujuan'}
          quickReasons={ALASAN_TOLAK_VALIDASI}
          onSubmit={(alasan) => {
            setReason(null);
            (reason.mode === 'reject' ? onReject : onRevoke)(item.id, alasan);
          }}
        />
      )}
    </Drawer>
  );
}
