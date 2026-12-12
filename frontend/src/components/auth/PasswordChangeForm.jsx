import { useRef, useState } from 'react';
import { Lock, Eye, EyeSlash, WarningCircle, CheckCircle, SpinnerGap, Check, Circle, X } from 'phosphor-react';
import { useAuth } from '../../context/AuthContext';

// Cermin PASSWORD_REGEX backend (auth.constants.js) — server tetap yang memutuskan.
export const PASSWORD_RULES = [
  { key: 'len', label: 'Minimal 8 karakter', test: (v) => v.length >= 8 },
  { key: 'lower', label: 'Huruf kecil', test: (v) => /[a-z]/.test(v) },
  { key: 'upper', label: 'Huruf besar', test: (v) => /[A-Z]/.test(v) },
  { key: 'digit', label: 'Angka', test: (v) => /\d/.test(v) },
  { key: 'chars', label: 'Simbol hanya @ $ ! % * ? &', test: (v) => v.length > 0 && /^[a-zA-Z\d@$!%*?&]+$/.test(v) },
];

// Kode error server → field yang ditandai.
const FIELD_OF_CODE = {
  INVALID_CURRENT_PASSWORD: 'current',
  WEAK_PASSWORD: 'next',
  SAME_AS_NSM: 'next',
  SAME_AS_CURRENT: 'next',
};

const inputCls = (invalid) =>
  `w-full h-11 pl-10 pr-10 rounded-[12px] border-2 bg-white text-[14px] font-bold text-charcoal placeholder:text-faded focus:outline-none focus:ring-2 transition ${
    invalid ? 'border-red-300 focus:border-red-400 focus:ring-red-100' : 'border-zinc-200 focus:border-eager focus:ring-eager/20'
  }`;

function FieldError({ id, children }) {
  if (!children) return null;
  return (
    <p id={id} className="mt-1.5 flex items-center gap-1 text-[12px] font-bold text-red-700">
      <WarningCircle size={14} weight="fill" color="#dc2626" className="shrink-0" /> {children}
    </p>
  );
}

function PasswordInput({ id, label, value, onChange, show, onToggle, error, describedBy, inputRef, ...rest }) {
  return (
    <div>
      <label htmlFor={id} className="block text-[12px] font-black tracking-wide text-charcoal uppercase">{label}</label>
      <div className="relative mt-1.5">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
          <Lock size={18} weight="regular" color="#777777" />
        </span>
        <input
          ref={inputRef}
          id={id}
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={inputCls(Boolean(error))}
          {...rest}
        />
        {onToggle && (
          <button
            type="button"
            onClick={onToggle}
            aria-label={show ? `Sembunyikan ${label.toLowerCase()}` : `Tampilkan ${label.toLowerCase()}`}
            aria-pressed={show}
            className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full hover:bg-zinc-50 flex items-center justify-center text-pencil"
          >
            {show ? <EyeSlash size={18} /> : <Eye size={18} />}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * PasswordChangeForm — dipakai /ganti-password (wajib, login pertama) dan /operator/akun (opsional).
 * forced: label field pertama jadi "Password awal (NSM/NIP)".
 * onSuccess: dipanggil setelah server menerima; form sudah dikosongkan.
 * onCancel: bila ada (mode modal), tampil tombol Batal di samping Simpan.
 */
export default function PasswordChangeForm({ forced = false, idAwal = 'NSM', successMessage, onSuccess, onCancel, submitLabel = 'Simpan password' }) {
  const { changePassword } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNext, setShowNext] = useState(false);
  const [errors, setErrors] = useState({});
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [locked, setLocked] = useState(false);
  const currentRef = useRef(null);
  const nextRef = useRef(null);

  const rules = PASSWORD_RULES.map((r) => ({ ...r, ok: r.test(next) }));
  const confirmState = confirm ? (confirm === next ? 'match' : 'mismatch') : null;

  const clearError = (field) => setErrors((e) => (e[field] || e.form ? { ...e, [field]: undefined, form: undefined } : e));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSuccess('');
    const errs = {};
    if (!current) errs.current = forced ? `${idAwal} wajib diisi.` : 'Password saat ini wajib diisi.';
    if (!rules.every((r) => r.ok)) errs.next = 'Password baru belum memenuhi semua syarat.';
    if (next !== confirm) errs.confirm = 'Konfirmasi belum sama dengan password baru.';
    setErrors(errs);
    if (errs.current) return currentRef.current?.focus();
    if (errs.next) return nextRef.current?.focus();
    if (errs.confirm) return;

    setLoading(true);
    try {
      await changePassword(current, next);
      setCurrent('');
      setNext('');
      setConfirm('');
      setShowCurrent(false);
      setShowNext(false);
      setSuccess(successMessage || 'Password berhasil diubah.');
      onSuccess?.();
    } catch (err) {
      if (err.status === 429) setLocked(true);
      const field = FIELD_OF_CODE[err.code] || 'form';
      setErrors({ [field]: err.message || 'Gagal mengganti password.' });
      if (field === 'current') currentRef.current?.focus();
      if (field === 'next') nextRef.current?.focus();
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {errors.form && (
        <div className="rounded-[12px] bg-red-50 border-2 border-red-200 text-red-900 px-4 py-3 flex gap-2.5 text-[13px] font-bold leading-5" role="alert">
          <WarningCircle size={18} weight="fill" color="#dc2626" className="shrink-0 mt-0.5" />
          <span>{errors.form}</span>
        </div>
      )}
      {success && (
        <div className="rounded-[12px] bg-emerald-50 border-2 border-emerald-200 text-emerald-900 px-4 py-3 flex gap-2.5 text-[13px] font-bold leading-5" role="status">
          <CheckCircle size={18} weight="fill" color="#059669" className="shrink-0 mt-0.5" />
          <span>{success}</span>
        </div>
      )}

      <div>
        <PasswordInput
          id="pw-current"
          label={forced ? `Password awal (${idAwal})` : 'Password saat ini'}
          value={current}
          onChange={(v) => { setCurrent(v); clearError('current'); }}
          show={showCurrent}
          onToggle={() => setShowCurrent((v) => !v)}
          error={errors.current}
          describedBy={errors.current ? 'pw-current-err' : undefined}
          inputRef={currentRef}
          autoComplete="current-password"
          placeholder={forced ? `Masukkan ${idAwal} Anda` : 'Password saat ini'}
        />
        <FieldError id="pw-current-err">{errors.current}</FieldError>
      </div>

      <div>
        <PasswordInput
          id="pw-next"
          label="Password baru"
          value={next}
          onChange={(v) => { setNext(v); clearError('next'); }}
          show={showNext}
          onToggle={() => setShowNext((v) => !v)}
          error={errors.next}
          describedBy={`pw-rules${errors.next ? ' pw-next-err' : ''}`}
          inputRef={nextRef}
          autoComplete="new-password"
          placeholder="Contoh: Madrasah2026"
        />
        <ul id="pw-rules" aria-live="polite" className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
          {rules.map((r) => (
            <li key={r.key} className={`inline-flex items-center gap-1 text-[11px] font-bold ${r.ok ? 'text-emerald-700' : 'text-faded'}`}>
              {r.ok ? <Check size={12} weight="bold" color="#059669" /> : <Circle size={12} weight="regular" />}
              {r.label}
              <span className="sr-only">{r.ok ? '(terpenuhi)' : '(belum)'}</span>
            </li>
          ))}
        </ul>
        <FieldError id="pw-next-err">{errors.next}</FieldError>
      </div>

      <div>
        <PasswordInput
          id="pw-confirm"
          label="Konfirmasi password baru"
          value={confirm}
          onChange={(v) => { setConfirm(v); clearError('confirm'); }}
          show={showNext}
          error={errors.confirm}
          describedBy="pw-confirm-state"
          autoComplete="new-password"
          placeholder="Ulangi password baru"
        />
        <p id="pw-confirm-state" aria-live="polite" className="mt-1.5 min-h-[18px] text-[12px] font-bold">
          {errors.confirm ? (
            <span className="inline-flex items-center gap-1 text-red-700"><WarningCircle size={14} weight="fill" color="#dc2626" /> {errors.confirm}</span>
          ) : confirmState === 'match' ? (
            <span className="inline-flex items-center gap-1 text-emerald-700"><Check size={12} weight="bold" color="#059669" /> Cocok</span>
          ) : confirmState === 'mismatch' ? (
            <span className="inline-flex items-center gap-1 text-amber-700"><X size={12} weight="bold" /> Belum sama</span>
          ) : null}
        </p>
      </div>

      <div className="flex gap-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="flex-1 h-11 rounded-[12px] bg-white border-2 border-zinc-200 text-charcoal font-black text-[14px] hover:border-charcoal active:translate-y-[1px] transition disabled:opacity-60 disabled:cursor-not-allowed"
          >
            Batal
          </button>
        )}
        <button
          type="submit"
          disabled={loading || locked}
          className="flex-1 inline-flex items-center justify-center gap-2 h-11 rounded-[12px] bg-eager border-2 border-eager-dark text-white font-black text-[14px] shadow-sticker hover:brightness-[1.03] active:translate-y-[2px] active:shadow-none transition-all disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {loading ? <><SpinnerGap size={16} weight="bold" className="animate-spin" /> Menyimpan...</> : <><Lock size={16} weight="fill" color="white" /> {submitLabel}</>}
        </button>
      </div>
    </form>
  );
}
