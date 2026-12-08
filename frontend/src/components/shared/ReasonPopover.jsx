import { useState } from 'react';
import { WarningCircle } from 'phosphor-react';
import Popover from './Popover';

/**
 * ReasonPopover — popover alasan wajib (tolak / revoke / tolak hapus) dengan chip alasan cepat.
 * Klik chip mengisi textarea (masih bisa diedit). onSubmit(alasan) dipanggil setelah valid.
 */
export default function ReasonPopover({ anchorRect, onClose, onSubmit, title, confirmLabel, quickReasons = [], minLength = 1, placeholder }) {
  const [alasan, setAlasan] = useState('');
  const [err, setErr] = useState('');

  const submit = () => {
    const v = alasan.trim();
    if (!v) return setErr('Alasan wajib diisi.');
    if (v.length < minLength) return setErr(`Minimal ${minLength} karakter.`);
    onSubmit(v);
  };

  return (
    <Popover anchorRect={anchorRect} onClose={onClose} label={title} width={320}>
      <div className="text-[12px] font-black text-charcoal">{title}</div>
      {quickReasons.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {quickReasons.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => { setAlasan(q); setErr(''); }}
              className={`h-6 px-2.5 rounded-full border-2 text-[11px] font-bold transition ${alasan === q ? 'bg-ink text-white border-black' : 'bg-zinc-50 border-zinc-200 text-charcoal hover:border-charcoal'}`}
            >
              {q}
            </button>
          ))}
        </div>
      )}
      <textarea
        aria-label={title}
        value={alasan}
        onChange={(e) => { setAlasan(e.target.value); setErr(''); }}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(); }}
        rows={3}
        placeholder={placeholder || 'Tulis alasan — akan terlihat oleh Operator...'}
        className={`mt-2 w-full px-3 py-2 rounded-[12px] border-2 bg-white text-[12px] font-medium text-charcoal placeholder:text-faded focus:outline-none focus:ring-2 resize-none ${err ? 'border-red-300 focus:ring-red-200' : 'border-zinc-200 focus:border-ink focus:ring-zinc-200'}`}
      />
      {err && <div className="mt-1 flex items-center gap-1 text-[11px] font-bold text-red-600"><WarningCircle size={12} weight="fill" /> {err}</div>}
      <div className="mt-2 flex gap-2">
        <button type="button" onClick={onClose} className="flex-1 h-8 rounded-full bg-white border-2 border-zinc-200 text-[12px] font-black hover:border-charcoal active:translate-y-[1px] transition">Batal</button>
        <button type="button" onClick={submit} className="flex-1 h-8 rounded-full bg-red-600 border-2 border-red-700 text-white text-[12px] font-black hover:brightness-[1.03] active:translate-y-[1px] transition">{confirmLabel}</button>
      </div>
    </Popover>
  );
}
