import { Trophy, TrendUp, Info } from 'phosphor-react';
import Tooltip from '../shared/Tooltip';
import { formatSkor } from '../../lib/format';

/**
 * SkorCard — skor saat ini (capaian Disetujui) + simulasi bila Menunggu/Draft ikut disetujui.
 * Props: skor = respons /api/operator/skor (null = belum/gagal dimuat), final = periode sudah final.
 */
export default function SkorCard({ skor, final = false }) {
  const tanpaBobot = !!skor?.tanpaBobot;
  const total = skor?.total;
  const selisih = total ? Math.round((total.potensi - total.sekarang) * 100) / 100 : 0;
  const note = skor?.sertakanDraft === false
    ? 'Menghitung capaian Menunggu seolah disetujui. Draft tidak dihitung karena periode tidak lagi menerima kiriman.'
    : 'Menghitung capaian Menunggu dan Draft seolah disetujui. Capaian Ditolak tidak dihitung.';

  return (
    <div className="w-full lg:w-[300px] shrink-0 rounded-[20px] border-2 border-zinc-200 bg-white p-5 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-black tracking-[0.08em] uppercase text-pencil">
          <Trophy size={14} weight="fill" color="#f59e0b" /> Skor saat ini
        </div>
        <span className="h-5 px-2 rounded-full bg-zinc-50 border-2 border-zinc-100 text-[10px] font-black text-pencil inline-flex items-center">{final ? 'Final' : 'Sementara'}</span>
      </div>
      <div className="mt-2 font-display font-black text-[36px] leading-none text-eager tabular-nums">{!skor || tanpaBobot ? '-' : formatSkor(total.sekarang)}</div>
      {tanpaBobot ? (
        <p className="mt-2 text-[12px] font-medium text-pencil">Bobot periode belum diatur admin, skor belum bisa dihitung.</p>
      ) : !skor ? (
        <p className="mt-2 text-[12px] font-medium text-faded">Skor belum dapat dimuat.</p>
      ) : (
        <div className="mt-2 flex items-center gap-1.5 text-[12px] font-bold text-charcoal">
          <TrendUp size={14} weight="bold" className="text-eager-dark shrink-0" />
          <span>Jika semua terverifikasi: <b className="font-black tabular-nums">{formatSkor(total.potensi)}</b>{selisih !== 0 && <span className={`ml-1 font-black tabular-nums ${selisih > 0 ? 'text-eager-dark' : 'text-red-600'}`}>({selisih > 0 ? '+' : ''}{formatSkor(selisih)})</span>}</span>
          <Tooltip label={note} align="end"><span tabIndex={0} aria-label="Cara menghitung simulasi" className="text-faded"><Info size={14} weight="bold" /></span></Tooltip>
        </div>
      )}
    </div>
  );
}
