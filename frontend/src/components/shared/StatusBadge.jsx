import { FileText, Clock, CheckCircle, XCircle } from 'phosphor-react';

const map = {
  Draft: { label: 'Draft', cls: 'bg-white border-zinc-200 text-faded', Icon: FileText, color: '#afafaf' },
  // Soft pill: latar pucat + teks berwarna (token tema: spark-dark, story/eager-dark, red).
  Menunggu: { label: 'Menunggu', cls: 'bg-sky-50 border-sky-200 text-spark-dark', Icon: Clock, color: 'currentColor' },
  Disetujui: { label: 'Disetujui', cls: 'bg-story border-[#b8eb8a] text-eager-dark', Icon: CheckCircle, color: 'currentColor' },
  Ditolak: { label: 'Ditolak', cls: 'bg-red-50 border-red-200 text-red-700', Icon: XCircle, color: 'currentColor' },
};

/**
 * StatusBadge — shared reusable untuk Operator & Admin
 * Dipindahkan dari components/operator/StatusBadge agar bisa dipakai lintas zona
 */
export default function StatusBadge({ status = 'Draft', size = 'sm', showIcon = true, className = '' }) {
  const cfg = map[status] || map.Draft;
  const Icon = cfg.Icon;
  const sizeCls = size === 'sm' ? 'h-6 px-2.5 text-[11px]' : 'h-7 px-3 text-[12px]';
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border-2 font-black ${cfg.cls} ${sizeCls} ${className}`}>
      {showIcon && <Icon size={size === 'sm' ? 12 : 14} weight={status === 'Disetujui' || status === 'Menunggu' ? 'fill' : 'regular'} color={cfg.color} />}
      {cfg.label}
    </span>
  );
}
