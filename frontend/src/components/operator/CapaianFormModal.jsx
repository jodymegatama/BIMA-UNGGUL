import { useMemo, useState } from 'react';
import { FloppyDisk, PaperPlaneTilt, SpinnerGap, WarningCircle, Lock, ClipboardText, Lightbulb, CheckCircle } from 'phosphor-react';
import Modal from '../shared/Modal';
import CapaianFields from './CapaianFields';
import { SkorSimulasiForm } from './SkorSimulasi';
import { ICONS } from './CapaianDetailModal';
import { emptyRowFor, fieldKeysFor, validateRow, buildPayload } from '../../constants/indikator';
import { serverFieldErrors } from '../../lib/capaianRows';

const TIPS = [
  ['Bukti tahun berjalan.', 'Dokumen harus dari tahun ini.'],
  ['Akses publik.', <>Atur link ke <i>Anyone with link</i>.</>],
  ['Data lengkap.', 'Semua kolom bertanda * terisi.'],
];

/** Ringkasan syarat kirim + beda Simpan draft vs Simpan & kirim. */
function SebelumKirim() {
  return (
    <div className="rounded-[14px] border-2 border-zinc-100 bg-zinc-50 px-4 py-3">
      <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide text-faded"><Lightbulb size={14} weight="bold" /> Sebelum mengirim</div>
      <ul className="mt-2 grid sm:grid-cols-3 gap-x-4 gap-y-2">
        {TIPS.map(([t, d]) => (
          <li key={t} className="flex gap-2 text-[12px] font-medium text-pencil leading-snug">
            <CheckCircle size={16} weight="fill" className="shrink-0 mt-px text-eager-dark" />
            <span><b className="font-black text-charcoal">{t}</b> {d}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Ambil hanya field milik indikator dari baris (string untuk input terkontrol). */
function valuesFor(kode, row) {
  const base = emptyRowFor(kode);
  if (!row) return base;
  for (const k of fieldKeysFor(kode)) base[k] = row[k] ?? '';
  return base;
}

/**
 * CapaianFormModal — tambah/edit satu baris capaian.
 * Mount ulang (key) setiap dibuka agar state form segar.
 *
 * Props:
 *  - open, onClose
 *  - row: baris yang diedit (Draft/Ditolak) atau null untuk tambah
 *  - indikators: [{kode, nama, id}]
 *  - defaultKode: indikator terkunci (dibuka dari chip indikator); null → operator memilih
 *  - skor: respons /api/operator/skor (simulasi per indikator); null → strip simulasi tidak tampil
 *  - locked: input ditutup (cutoff) — tombol simpan nonaktif
 *  - onSave({ kode, values, target: 'draft'|'submit', id }) → Promise; lempar error bila gagal
 */
export default function CapaianFormModal({ open, onClose, row = null, indikators = [], defaultKode = null, locked = false, skor = null, onSave }) {
  const isEdit = !!row;
  const [kode, setKode] = useState(row?.indikatorKode || defaultKode || '');
  const initial = useMemo(() => (kode ? valuesFor(kode, row) : {}), [kode, row]);
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [step, setStep] = useState('form'); // 'form' | 'confirm' (konfirmasi kirim) | 'discard'
  const [busy, setBusy] = useState(null); // 'draft' | 'submit' | null

  const ind = indikators.find((i) => i.kode === kode);
  const TitleIcon = ICONS[kode] || ClipboardText; // ikon indikator terpilih, sama dengan modal detail
  const indNo = indikators.findIndex((i) => i.kode === kode) + 1;
  const dirty = JSON.stringify(values) !== JSON.stringify(initial);
  const kodeLocked = isEdit || !!defaultKode;

  const changeKode = (next) => {
    setKode(next);
    setValues(next ? valuesFor(next, null) : {});
    setErrors({});
    setFormError('');
  };

  const onField = (field, value) => {
    setValues((v) => ({ ...v, [field]: value }));
    const errKey = field === 'pembilang' || field === 'penyebut' ? 'ratio' : field;
    setErrors((e) => (e[errKey] ? { ...e, [errKey]: undefined } : e));
  };

  const requestClose = () => {
    if (busy) return;
    if (dirty && step !== 'discard') { setStep('discard'); return; }
    onClose();
  };

  const validate = (mode) => {
    if (!kode) { setFormError('Pilih indikator terlebih dahulu.'); return false; }
    const e = validateRow(kode, values, { mode });
    setErrors(e);
    if (Object.keys(e).length) { setFormError(mode === 'submit' ? 'Lengkapi field wajib sebelum mengirim.' : 'Periksa format isian yang ditandai.'); return false; }
    if (Object.keys(buildPayload(kode, values)).length === 0) { setFormError('Isi minimal satu kolom sebelum menyimpan.'); return false; }
    setFormError('');
    return true;
  };

  const save = async (target) => {
    if (busy) return;
    setBusy(target);
    try {
      await onSave({ kode, values, target, id: row?.id });
    } catch (e) {
      setErrors(serverFieldErrors(e));
      setFormError(e.message || 'Gagal menyimpan. Coba lagi.');
      setStep('form');
    } finally {
      setBusy(null);
    }
  };

  const btnBase = 'inline-flex items-center justify-center gap-2 h-10 px-4 rounded-[12px] border-2 font-black text-[13px] transition disabled:opacity-60 disabled:pointer-events-none';
  const btnGhost = `${btnBase} bg-white border-zinc-200 text-charcoal hover:border-charcoal`;
  const btnPrimary = `${btnBase} bg-eager border-eager-dark text-white shadow-sticker hover:brightness-[1.03] active:translate-y-[2px] active:shadow-none`;

  let footer;
  if (step === 'discard') {
    footer = (
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[12px] font-bold text-charcoal mr-auto">Buang perubahan yang belum disimpan?</span>
        <button type="button" className={btnGhost} onClick={() => setStep('form')}>Lanjut edit</button>
        <button type="button" className={`${btnBase} bg-red-600 border-red-700 text-white hover:brightness-110`} onClick={onClose}>Buang</button>
      </div>
    );
  } else if (step === 'confirm') {
    footer = (
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[12px] font-bold text-charcoal mr-auto max-w-[36ch]">Kirim untuk divalidasi? Setelah dikirim, data tidak bisa diedit kecuali ditolak pengawas.</span>
        <button type="button" className={btnGhost} disabled={!!busy} onClick={() => setStep('form')}>Kembali</button>
        <button type="button" className={btnPrimary} disabled={!!busy} onClick={() => save('submit')}>
          {busy === 'submit' ? <SpinnerGap size={16} weight="bold" className="animate-spin" /> : <PaperPlaneTilt size={16} weight="fill" />}
          {busy === 'submit' ? 'Mengirim…' : 'Ya, Kirim'}
        </button>
      </div>
    );
  } else {
    footer = (
      <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2">
        <span className="hidden sm:inline-flex items-center gap-1.5 mr-auto text-[12px] font-bold text-pencil"><Lock size={14} weight="bold" /> Draft tidak masuk skor</span>
        <button type="button" className={btnGhost} disabled={!!busy} onClick={requestClose}>Batal</button>
        <button type="button" className={btnGhost} disabled={!!busy || locked || !kode} onClick={() => validate('draft') && save('draft')}>
          {busy === 'draft' ? <SpinnerGap size={16} weight="bold" className="animate-spin" /> : <FloppyDisk size={16} weight="bold" />}
          {busy === 'draft' ? 'Menyimpan…' : 'Simpan draft'}
        </button>
        <button type="button" className={btnPrimary} disabled={!!busy || locked || !kode} onClick={() => validate('submit') && setStep('confirm')}>
          <PaperPlaneTilt size={16} weight="bold" /> Simpan &amp; kirim
        </button>
      </div>
    );
  }

  return (
    <Modal
      open={open}
      onClose={requestClose}
      dismissible={!busy}
      size="lg"
      eyebrow={ind ? `Indikator ${String(indNo).padStart(2, '0')} · ${ind.short || ind.nama}` : 'Indikator belum dipilih'}
      title={isEdit ? 'Edit Capaian' : 'Tambah Capaian'}
      subtitle={ind ? ind.nama : 'Pilih indikator lalu lengkapi isian.'}
      icon={(
        <span className="relative w-12 h-12 rounded-[14px] bg-gradient-to-br from-eager to-eager-dark border-2 border-eager-dark shadow-sticker flex items-center justify-center shrink-0 text-white overflow-hidden before:absolute before:inset-x-0 before:top-0 before:h-1/2 before:bg-white/20">
          <TitleIcon size={24} weight="duotone" className="relative" />
        </span>
      )}
      footer={footer}
    >
      <div className="space-y-4">
        <SebelumKirim />
        {row?.status === 'Ditolak' && row.alasan && (
          <div className="rounded-[12px] bg-red-50 border-2 border-red-200 p-3">
            <div className="text-[11px] font-black text-red-900 uppercase">Alasan penolakan</div>
            <p className="text-[12px] font-medium text-red-800 mt-1">{row.alasan}</p>
          </div>
        )}

        {!kodeLocked && (
          <div>
            <label htmlFor="capaian-indikator" className="block text-[11px] font-black tracking-wide text-charcoal uppercase">
              Indikator <span className="text-red-600">*</span>
            </label>
            <select
              id="capaian-indikator"
              value={kode}
              onChange={(e) => changeKode(e.target.value)}
              className="mt-1.5 w-full h-10 px-3 rounded-[12px] border-2 border-zinc-200 bg-white text-[13px] font-bold text-charcoal focus:outline-none focus:border-eager focus:ring-2 focus:ring-eager/20"
            >
              <option value="">Pilih indikator…</option>
              {indikators.map((i, idx) => <option key={i.kode} value={i.kode}>{String(idx + 1).padStart(2, '0')} — {i.nama}</option>)}
            </select>
          </div>
        )}

        {kode && (
          <CapaianFields values={values} indikatorKode={kode} errors={errors} onChange={onField} idPrefix={`capaian-${row?.id ?? 'baru'}`} />
        )}

        {kode && !skor?.tanpaBobot && <SkorSimulasiForm info={skor?.indikator?.[kode]} indikatorId={ind?.id} itemId={row?.id} values={values} />}

        {locked && (
          <p className="text-[12px] font-bold text-amber-800">Input ditutup untuk periode ini — perubahan tidak bisa disimpan.</p>
        )}
        {formError && (
          <div role="alert" className="flex items-start gap-1.5 rounded-[12px] bg-red-50 border-2 border-red-200 px-3 py-2 text-[12px] font-bold text-red-700">
            <WarningCircle size={14} weight="fill" className="shrink-0 mt-0.5" /> {formError}
          </div>
        )}
      </div>
    </Modal>
  );
}
