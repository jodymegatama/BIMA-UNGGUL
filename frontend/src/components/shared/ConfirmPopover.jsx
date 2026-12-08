import Popover from './Popover';

/** ConfirmPopover — konfirmasi cepat satu langkah untuk aksi yang tidak bisa dibatalkan. */
export default function ConfirmPopover({ anchorRect, onClose, onConfirm, title, message, confirmLabel }) {
  return (
    <Popover anchorRect={anchorRect} onClose={onClose} label={title} width={300}>
      <div className="text-[12px] font-black text-charcoal">{title}</div>
      {message && <p className="mt-1 text-[11px] leading-5 font-medium text-pencil">{message}</p>}
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={onClose} className="flex-1 h-8 rounded-full bg-white border-2 border-zinc-200 text-[12px] font-black hover:border-charcoal active:translate-y-[1px] transition">Batal</button>
        <button type="button" onClick={onConfirm} className="flex-1 h-8 rounded-full bg-eager border-2 border-eager-dark text-white text-[12px] font-black hover:brightness-[1.03] active:translate-y-[1px] transition">{confirmLabel}</button>
      </div>
    </Popover>
  );
}
