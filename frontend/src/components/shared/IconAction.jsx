import Tooltip from './Tooltip';

// Warna soft — token tema yang sudah ada (story/eager-dark, red, amber, zinc).
const TONES = {
  neutral: 'bg-zinc-50 border-zinc-200 text-charcoal hover:border-charcoal',
  approve: 'bg-story border-[#b8eb8a] text-eager-dark hover:border-eager',
  reject: 'bg-red-50 border-red-200 text-red-600 hover:border-red-400',
  revoke: 'bg-amber-50 border-amber-200 text-amber-700 hover:border-amber-400',
};

/**
 * IconAction — tombol ikon bulat soft + tooltip. Selalu dirender agar posisi ikon antarbaris stabil;
 * saat tidak berlaku memakai aria-disabled (tetap bisa di-hover/fokus sehingga tooltip menjelaskan alasannya).
 */
export default function IconAction({ icon: Icon, label, tone = 'neutral', disabled = false, disabledReason, onClick, align = 'center', active = false }) {
  return (
    <Tooltip label={disabled && disabledReason ? disabledReason : label} align={align}>
      <button
        type="button"
        aria-label={label}
        aria-disabled={disabled || undefined}
        aria-expanded={active || undefined}
        onClick={(e) => { e.stopPropagation(); if (!disabled) onClick?.(e); }}
        className={`w-8 h-8 shrink-0 rounded-full border-2 flex items-center justify-center transition active:translate-y-[1px] focus:outline-none focus-visible:ring-2 focus-visible:ring-ink/30 ${disabled ? 'bg-white border-zinc-100 text-zinc-300 cursor-not-allowed active:translate-y-0' : TONES[tone]} ${active ? 'ring-2 ring-ink/20' : ''}`}
      >
        <Icon size={15} weight={disabled ? 'regular' : 'bold'} />
      </button>
    </Tooltip>
  );
}
