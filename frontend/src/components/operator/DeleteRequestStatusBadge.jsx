import { FileText, Clock, CheckCircle, XCircle } from 'phosphor-react';

const map = {
  'Belum Diajukan': { label: 'Belum Diajukan', cls: 'bg-white border-zinc-200 text-faded', Icon: FileText, color: '#afafaf' },
  'Menunggu Persetujuan': { label: 'Menunggu Persetujuan', cls: 'bg-sky-50 border-sky-200 text-spark-dark', Icon: Clock, color: 'currentColor' },
  Disetujui: { label: 'Disetujui', cls: 'bg-story border-[#b8eb8a] text-eager-dark', Icon: CheckCircle, color: 'currentColor' },
  Ditolak: { label: 'Ditolak', cls: 'bg-red-50 border-red-200 text-red-700', Icon: XCircle, color: 'currentColor' },
};

export default function DeleteRequestStatusBadge({ status = 'Belum Diajukan', size = 'sm' }) {
  const cfg = map[status] || map['Belum Diajukan'];
  const Icon = cfg.Icon;
  const sizeCls = size === 'sm' ? 'h-6 px-2.5 text-[11px]' : 'h-7 px-3 text-[12px]';
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border-2 font-black ${cfg.cls} ${sizeCls}`}>
      <Icon size={size === 'sm' ? 12 : 14} weight={status === 'Disetujui' || status === 'Menunggu Persetujuan' ? 'fill' : 'regular'} color={cfg.color} className="shrink-0" />
      <span className="whitespace-nowrap">{cfg.label}</span>
    </span>
  );
}
