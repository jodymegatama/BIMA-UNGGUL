import { PaperPlaneTilt, SpinnerGap } from 'phosphor-react';
import Modal from '../shared/Modal';

/**
 * KirimConfirmModal — konfirmasi kirim N baris capaian untuk validasi (aksi baris & bulk).
 * Props: rows (null = tertutup), busy, onConfirm(), onClose()
 */
export default function KirimConfirmModal({ rows, busy = false, onConfirm, onClose }) {
  const list = rows || [];
  const perIndikator = [...list.reduce((m, r) => m.set(r.indikatorNama, (m.get(r.indikatorNama) || 0) + 1), new Map())];
  return (
    <Modal
      open={!!rows}
      onClose={onClose}
      dismissible={!busy}
      size="sm"
      accent="eager"
      title={`Kirim ${list.length} capaian untuk divalidasi?`}
      subtitle="Setelah dikirim, data tidak bisa diedit kecuali ditolak pengawas."
      icon={(
        <span className="w-9 h-9 rounded-full bg-story border-2 border-[#b8eb8a] flex items-center justify-center shrink-0 text-eager-dark">
          <PaperPlaneTilt size={16} weight="fill" />
        </span>
      )}
      footer={(
        <div className="flex gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="flex-1 h-10 rounded-[12px] bg-white border-2 border-zinc-200 text-charcoal font-black text-[13px] hover:border-charcoal disabled:opacity-60 transition">Batal</button>
          <button
            type="button"
            data-autofocus
            onClick={() => { if (!busy) onConfirm(); }}
            disabled={busy}
            className="flex-1 inline-flex items-center justify-center gap-2 h-10 rounded-[12px] bg-eager border-2 border-eager-dark text-white font-black text-[13px] shadow-sticker hover:brightness-[1.03] disabled:opacity-60 transition"
          >
            {busy ? <SpinnerGap size={16} weight="bold" className="animate-spin" /> : <PaperPlaneTilt size={16} weight="fill" />}
            {busy ? 'Mengirim…' : 'Ya, Kirim'}
          </button>
        </div>
      )}
    >
      <ul className="space-y-1.5 text-[12px]">
        {perIndikator.map(([nama, n]) => (
          <li key={nama} className="flex items-center justify-between gap-3 rounded-[10px] bg-zinc-50 border-2 border-zinc-100 px-3 py-2">
            <span className="font-bold text-charcoal">{nama}</span>
            <span className="font-black text-pencil tabular-nums">{n} baris</span>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
