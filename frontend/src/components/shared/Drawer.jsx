import { useEffect, useRef } from 'react';
import { X } from 'phosphor-react';

const FOCUSABLE = 'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';

/**
 * Drawer — panel geser dari kanan; tabel tetap terlihat di belakang overlay tipis.
 * Esc menutup, fokus dikunci di dalam panel, fokus kembali ke elemen pemicu saat ditutup.
 * Esc diabaikan bila popover (role=dialog lain) sedang terbuka di dalam drawer.
 */
export default function Drawer({ open, onClose, title, subtitle, headerExtra, footer, children }) {
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const trigger = document.activeElement;
    panelRef.current?.querySelector('[data-drawer-close]')?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape' && !document.querySelector('[role="dialog"][aria-label]:not([data-drawer])')) onClose();
      if (e.key !== 'Tab' || !panelRef.current) return;
      const els = [...panelRef.current.querySelectorAll(FOCUSABLE)];
      if (!els.length) return;
      const first = els[0]; const last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); trigger?.focus?.(); };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/20" onClick={onClose} />
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-drawer
        className="absolute right-0 top-0 h-full w-full max-w-[480px] bg-white border-l-2 border-zinc-200 shadow-float flex flex-col animate-[drawerIn_.18s_ease-out]"
      >
        <div className="px-5 py-4 border-b-2 border-zinc-100 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display font-black text-[16px] text-charcoal leading-tight">{title}</h3>
            {subtitle && <div className="text-[12px] font-bold text-pencil mt-1">{subtitle}</div>}
            {headerExtra}
          </div>
          <button data-drawer-close onClick={onClose} aria-label="Tutup" className="w-8 h-8 shrink-0 rounded-full bg-white border-2 border-zinc-200 flex items-center justify-center hover:bg-zinc-50 hover:border-zinc-300 active:translate-y-[1px] transition">
            <X size={14} weight="bold" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 space-y-4">{children}</div>
        {footer && <div className="border-t-2 border-zinc-100 p-4 bg-zinc-50/60">{footer}</div>}
      </aside>
    </div>
  );
}
