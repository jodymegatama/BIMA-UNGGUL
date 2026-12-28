import { useState } from 'react';
import {
  ArrowUpRight, Check, Copy, Link as LinkIcon, Lock, PencilSimple, X,
  GraduationCap, Medal, Buildings, Trophy, Student, ChartLineUp, PaperPlaneTilt, Lightbulb, UsersThree, Stack,
} from 'phosphor-react';
import Modal from '../shared/Modal';
import { SkorSimulasiDetail } from './SkorSimulasi';
import StatusBadge from '../shared/StatusBadge';
import { INDIKATOR_FIELDS } from '../../constants/indikator';
import { ratioPct } from '../../lib/capaianRows';
import { formatTanggal } from '../../lib/periode';

// Ikon per indikator — sama dengan kartu indikator di halaman publik (IndikatorSection).
export const ICONS = {
  diklat: GraduationCap,
  penghargaan_individu: Medal,
  penghargaan_institusi: Buildings,
  prestasi_siswa: Trophy,
  lulus_jenjang_lanjutan: Student,
  rapor_rata_rata: ChartLineUp,
  siswa_lanjutan_unggulan: PaperPlaneTilt,
  giat_inovatif: Lightbulb,
  rasio_penerimaan: UsersThree,
  guru_bersertifikasi: UsersThree,
};

const STEPS = ['Draft', 'Dikirim', 'Validasi', 'Disetujui'];
// Langkah yang sudah selesai per status; `current` = langkah yang sedang berjalan.
const PROGRESS = {
  Draft: { done: 0, current: 0 },
  Menunggu: { done: 2, current: 2 },
  Ditolak: { done: 2, current: 2, rejected: true },
  Disetujui: { done: 4, current: -1 },
};

const LOCK_NOTE = {
  Draft: 'Draft belum dikirim — tidak masuk skor',
  Menunggu: 'Terkunci selama proses validasi',
  Ditolak: 'Perbaiki sesuai alasan, lalu kirim ulang',
  Disetujui: 'Sudah disetujui dan masuk skor',
};

function Stepper({ status }) {
  const p = PROGRESS[status] || PROGRESS.Draft;
  return (
    <ol className="flex items-center gap-2 rounded-[14px] bg-zinc-50 border-2 border-zinc-100 px-4 py-3 overflow-x-auto" aria-label="Tahap capaian">
      {STEPS.map((label, i) => {
        const done = i < p.done;
        const current = i === p.current && !done;
        const rejected = current && p.rejected;
        const name = rejected ? 'Ditolak' : label;
        return (
          <li key={label} className="flex items-center gap-2 shrink-0 flex-1 last:flex-none" aria-current={current ? 'step' : undefined}>
            <span className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${
              done ? 'bg-eager border-eager-dark text-white'
                : rejected ? 'bg-red-500 border-red-600 text-white'
                  : current ? 'bg-white border-spark text-spark' : 'bg-white border-zinc-200'}`}
            >
              {done ? <Check size={12} weight="bold" /> : rejected ? <X size={12} weight="bold" /> : current ? <span className="w-2 h-2 rounded-full bg-spark" /> : null}
            </span>
            <span className={`text-[12px] font-black whitespace-nowrap ${done ? 'text-eager-dark' : rejected ? 'text-red-700' : current ? 'text-spark-dark' : 'text-faded'}`}>{name}</span>
            {i < STEPS.length - 1 && <span className={`h-0.5 flex-1 min-w-[16px] rounded-full ${i < Math.max(p.done - 1, p.current) ? 'bg-eager' : 'bg-zinc-200'}`} />}
          </li>
        );
      })}
    </ol>
  );
}

function FieldCard({ label, children, wide = false }) {
  return (
    <div className={`rounded-[14px] border-2 border-zinc-100 bg-white px-4 py-3 ${wide ? 'sm:col-span-2' : ''}`}>
      <div className="text-[11px] font-bold text-faded">{label}</div>
      <div className="mt-1 text-[14px] font-black text-charcoal break-words">{children}</div>
    </div>
  );
}

function LinkBukti({ label, url }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard ditolak browser — tombol Buka tetap tersedia */ }
  };
  return (
    <div className="sm:col-span-2 rounded-[14px] border-2 border-[#b8eb8a] bg-story/40 px-4 py-3 flex items-center gap-3">
      <span className="w-9 h-9 rounded-[10px] bg-white border-2 border-zinc-100 flex items-center justify-center shrink-0 text-eager-dark"><LinkIcon size={16} weight="bold" /></span>
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-bold text-faded">{label}</div>
        <div className="text-[13px] font-black text-charcoal truncate" title={url}>{url.replace(/^https?:\/\//, '')}</div>
      </div>
      <button type="button" onClick={copy} aria-label={copied ? 'Link disalin' : 'Salin link'} title={copied ? 'Disalin' : 'Salin link'} className="w-9 h-9 shrink-0 rounded-[10px] bg-white border-2 border-zinc-200 flex items-center justify-center text-charcoal hover:border-charcoal transition">
        {copied ? <Check size={15} weight="bold" className="text-eager-dark" /> : <Copy size={15} weight="bold" />}
      </button>
      <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 h-9 px-3.5 shrink-0 rounded-[10px] bg-eager border-2 border-eager-dark text-white text-[13px] font-black shadow-sticker hover:brightness-[1.03] transition">
        Buka <ArrowUpRight size={13} weight="bold" />
      </a>
    </div>
  );
}

function fieldValue(f, row) {
  if (f.type === 'ratio') {
    if (row.pembilang === '' || row.penyebut === '' || row.pembilang == null || row.penyebut == null) return null;
    const p = Number(row.pembilang);
    const s = Number(row.penyebut);
    return `${p} dari ${s} = ${ratioPct(p, s)}%`;
  }
  const v = row[f.key];
  if (f.type === 'checkbox') return v ? 'Ya' : 'Tidak';
  if (v === '' || v == null) return null;
  return String(v);
}

const Kosong = () => <span className="text-faded font-medium italic">Belum diisi</span>;

/**
 * CapaianDetailModal — tampilan baca-saja satu baris capaian (semua status):
 * tahap (stepper), field sebagai kartu, link bukti (salin/buka), catatan.
 * onEdit opsional — tombol Edit muncul untuk Draft/Ditolak bila tidak terkunci.
 */
export default function CapaianDetailModal({ row, onClose, onEdit, locked = false }) {
  const fields = row ? INDIKATOR_FIELDS[row.indikatorKode] || [] : [];
  const Icon = (row && ICONS[row.indikatorKode]) || Stack;
  const canEdit = row && onEdit && !locked && (row.status === 'Draft' || row.status === 'Ditolak');

  return (
    <Modal
      open={!!row}
      onClose={onClose}
      size="lg"
      eyebrow={row && `Indikator ${row.indikatorNo || ''} · ${row.indikatorShort || ''}`}
      title={row?.indikatorNama}
      subtitle={row && (
        <span className="flex flex-wrap items-center gap-2 mt-1">
          <StatusBadge status={row.status} />
          <span>Diubah {formatTanggal(row.updatedAt)}</span>
          <span className="font-mono text-[11px] font-bold bg-zinc-100 rounded-[6px] px-1.5 py-0.5 text-pencil">ID {row.id}</span>
        </span>
      )}
      icon={(
        <span className="w-11 h-11 rounded-[12px] bg-story border-2 border-[#b8eb8a] flex items-center justify-center shrink-0 text-eager-dark">
          <Icon size={20} weight="bold" />
        </span>
      )}
      footer={row && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="mr-auto inline-flex items-center gap-1.5 text-[12px] font-bold text-pencil">
            <Lock size={14} weight="bold" /> {LOCK_NOTE[row.status] || ''}
          </span>
          {canEdit && (
            <button type="button" onClick={() => onEdit(row)} className="inline-flex items-center gap-1.5 h-10 px-4 rounded-[12px] bg-white border-2 border-zinc-200 text-charcoal font-black text-[13px] hover:border-charcoal transition">
              <PencilSimple size={14} weight="bold" /> Edit
            </button>
          )}
          <button type="button" onClick={onClose} className="h-10 px-5 rounded-[12px] bg-ink border-2 border-black text-white font-black text-[13px] hover:brightness-125 transition">Tutup</button>
        </div>
      )}
    >
      {row && (
        <div className="space-y-4">
          <Stepper status={row.status} />
          <SkorSimulasiDetail row={row} />
          {row.status === 'Ditolak' && row.alasan && (
            <div className="rounded-[14px] bg-red-50 border-2 border-red-200 px-4 py-3">
              <div className="text-[11px] font-black text-red-900 uppercase">Alasan penolakan</div>
              <p className="text-[13px] font-bold text-red-800 mt-1">{row.alasan}</p>
            </div>
          )}
          {row.hapusReq && row.hapusReq.status !== 'disetujui' && (
            <div className={`rounded-[14px] border-2 px-4 py-3 ${row.hapusReq.status === 'ditolak' ? 'bg-red-50 border-red-200' : 'bg-amber-50 border-amber-200'}`}>
              <div className="text-[11px] font-black uppercase text-charcoal">{row.hapusReq.status === 'ditolak' ? 'Permintaan hapus ditolak admin' : 'Permintaan hapus menunggu admin'}</div>
              <p className="text-[13px] font-medium text-charcoal mt-1"><b className="font-black">Alasan Anda:</b> {row.hapusReq.alasan}</p>
              {row.hapusReq.alasanAdmin && <p className="text-[13px] font-medium text-charcoal mt-1"><b className="font-black">Alasan admin:</b> {row.hapusReq.alasanAdmin}</p>}
            </div>
          )}
          <div className="grid sm:grid-cols-2 gap-3">
            {fields.filter((f) => f.type !== 'textarea').map((f) => {
              const v = fieldValue(f, row);
              if (f.key === 'linkBukti') return v ? <LinkBukti key={f.key} label={f.label} url={v} /> : <FieldCard key={f.key} label={f.label} wide><Kosong /></FieldCard>;
              if (f.type === 'select' && v) {
                const label = f.options?.find((o) => o.value === v)?.label || v;
                return <FieldCard key={f.key} label={f.label}><span className="inline-flex h-6 px-2.5 items-center rounded-[6px] bg-ink text-white text-[12px] font-black">{label}</span></FieldCard>;
              }
              return <FieldCard key={f.key} label={f.label} wide={f.type === 'ratio'}>{v ?? <Kosong />}</FieldCard>;
            })}
          </div>
          {fields.filter((f) => f.type === 'textarea').map((f) => (
            <div key={f.key} className="rounded-[14px] border-2 border-dashed border-zinc-200 px-4 py-3">
              <div className="text-[11px] font-bold text-faded">{f.label}</div>
              <div className="mt-1 text-[13px] font-medium text-charcoal whitespace-pre-line">{row[f.key] || <span className="italic text-faded">Tidak ada catatan.</span>}</div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
