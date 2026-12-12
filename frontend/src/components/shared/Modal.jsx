import { useEffect, useId, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'phosphor-react';

const FOCUSABLE = 'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';
// Tumpukan modal terbuka — Esc/Tab hanya ditangani modal paling atas (modal konfirmasi di atas modal form).
const stack = [];

const ACCENT = { eager: 'bg-eager', red: 'bg-red-500', spark: 'bg-spark', none: '' };

/**
 * Modal — dialog tengah: overlay, fokus terkunci, Esc menutup, fokus kembali ke pemicu.
 * dismissible=false (mis. saat request berjalan) mengunci Esc, klik overlay, dan tombol tutup.
 */
export default function Modal({ open, onClose, title, eyebrow, subtitle, icon, accent = 'none', size = 'md', dismissible = true, footer, aside, variant = 'light', children }) {
  return (
    <AnimatePresence>
      {open && (
        <ModalBody onClose={onClose} title={title} eyebrow={eyebrow} subtitle={subtitle} icon={icon} accent={accent} size={size} dismissible={dismissible} footer={footer} aside={aside} variant={variant}>
          {children}
        </ModalBody>
      )}
    </AnimatePresence>
  );
}

function ModalBody({ onClose, title, eyebrow, subtitle, icon, accent, size, dismissible, footer, aside, variant, children }) {
  const panelRef = useRef(null);
  const titleId = useId();
  // ref agar listener tidak dipasang ulang tiap render (onClose/dismissible sering berubah identitas)
  const latest = useRef({ onClose, dismissible });
  useEffect(() => { latest.current = { onClose, dismissible }; });

  useEffect(() => {
    const token = {};
    stack.push(token);
    const trigger = document.activeElement;
    const panel = panelRef.current;
    // fokus awal: [data-autofocus] → field pertama di body → elemen fokusable pertama
    (panel?.querySelector('[data-autofocus]')
      || panel?.querySelector('[data-modal-body] input, [data-modal-body] select, [data-modal-body] textarea')
      || panel?.querySelector(FOCUSABLE))?.focus();
    const onKey = (e) => {
      if (stack[stack.length - 1] !== token || !panel) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (latest.current.dismissible) latest.current.onClose();
        return;
      }
      if (e.key !== 'Tab') return;
      const els = [...panel.querySelectorAll(FOCUSABLE)];
      if (!els.length) return;
      const first = els[0];
      const last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      stack.splice(stack.indexOf(token), 1);
      trigger?.focus?.();
    };
  }, []);

  const width = { sm: 'max-w-[440px]', md: 'max-w-[560px]', lg: 'max-w-[640px]', xl: 'max-w-[760px]' }[size] || 'max-w-[560px]';
  const dark = variant === 'dark';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <motion.div
        className="absolute inset-0 bg-black/30"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        onClick={dismissible ? onClose : undefined}
      />
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative w-full ${width} max-h-[calc(100dvh-2rem)] flex flex-col ${dark ? 'rounded-[24px]' : 'rounded-[16px] border-2 border-zinc-200'} bg-white shadow-float overflow-hidden`}
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
      >
        {ACCENT[accent] && <div className={`h-1.5 shrink-0 ${ACCENT[accent]}`} />}
        <div className={dark ? 'relative overflow-hidden px-5 py-4 flex items-center gap-3.5 text-white bg-gradient-to-br from-eager via-eager-dark to-[#3a8a00] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] before:absolute before:inset-x-0 before:top-0 before:h-1/2 before:bg-gradient-to-b before:from-white/25 before:to-transparent before:pointer-events-none [&>*]:relative' : 'px-5 pt-4 pb-3 flex items-start gap-3 border-b-2 border-zinc-100'}>
          {icon}
          <div className="min-w-0 flex-1">
            {eyebrow && <div className={`text-[11px] font-black tracking-[0.06em] uppercase mb-0.5 ${dark ? 'text-white/85' : 'text-faded'}`}>{eyebrow}</div>}
            <h3 id={titleId} className={`font-display font-black leading-tight ${dark ? 'text-white text-[19px] drop-shadow-sm' : `text-charcoal ${eyebrow ? 'text-[18px]' : 'text-[16px]'}`}`}>{title}</h3>
            {subtitle && <div className={`text-[12px] font-medium mt-1 ${dark ? 'text-white/85' : 'text-pencil'}`}>{subtitle}</div>}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={!dismissible}
            aria-label="Tutup"
            className={`shrink-0 rounded-full border-2 flex items-center justify-center active:translate-y-[1px] disabled:opacity-40 transition ${dark ? 'w-9 h-9 bg-white/15 border-white/30 text-white hover:bg-white/25' : 'w-8 h-8 bg-white border-zinc-200 hover:bg-zinc-50 hover:border-zinc-300'}`}
          >
            <X size={14} weight="bold" />
          </button>
        </div>
        {aside ? (
          <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden lg:flex">
            <div data-modal-body className="lg:flex-1 lg:overflow-y-auto px-5 py-4">{children}</div>
            <aside className="lg:w-[250px] shrink-0 lg:overflow-y-auto border-t-2 lg:border-t-0 lg:border-l-2 border-zinc-100 bg-amber-50/50 px-4 py-4">{aside}</aside>
          </div>
        ) : <div data-modal-body className="flex-1 overflow-y-auto px-5 py-4">{children}</div>}
        {footer && <div className={`shrink-0 border-t-2 border-zinc-100 bg-zinc-50/60 ${dark ? 'px-5 py-3' : 'px-5 py-3'}`}>{footer}</div>}
      </motion.div>
    </div>
  );
}
