import { ShieldCheck } from 'phosphor-react';

/**
 * Kartu profil sidebar (Operator/Admin/Pengawas) — murni tampilan.
 * Gaya flat ala Duolingo (hijau #58CC02 + tepi bawah 3D). Warna sengaja hardcode (arbitrary value): kartu tetap hijau/putih di mode gelap,
 * tidak ikut override `.dark .bg-white` di index.css.
 */
export default function SidebarProfileCard({ nama, peran, idLabel, idValue, BlokIcon, blokLabel, blokNilai, lencana }) {
  const inisial = (nama || '?').trim().charAt(0).toUpperCase() || '?';
  return (
    <div className="relative overflow-hidden rounded-[20px] p-3.5 text-white bg-[#58CC02] border-2 border-[#58A700] shadow-[0_4px_0_#58A700] dark:bg-[#1E3A8A] dark:border-[#172A6B] dark:shadow-[0_4px_0_#172A6B]">
      <div className="relative">
        <div className="flex items-center gap-3">
          <div className="relative w-12 h-12 shrink-0 rounded-full bg-[#ffffff] text-[#58A700] dark:text-[#1E3A8A] ring-4 ring-[rgba(255,255,255,0.35)] flex items-center justify-center font-display font-black text-[22px]">
            {inisial}
            <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#89E219] dark:bg-[#60a5fa] border-2 border-[#ffffff]" />
          </div>
          <div className="min-w-0">
            <div className="font-display font-black text-[17px] leading-tight truncate" title={nama}>{nama}</div>
            <span className="mt-1 inline-flex items-center gap-1 h-6 px-2.5 rounded-full bg-[rgba(255,255,255,0.2)] text-[11px] font-black tracking-wide uppercase">
              <ShieldCheck size={12} weight="fill" /> {peran}
            </span>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2 h-9 px-3 rounded-[12px] bg-[#58A700] dark:bg-[#172A6B]">
          <span className="text-[11px] font-black tracking-wide uppercase text-[#d7ffb8] dark:text-[#bfdbfe]">{idLabel}</span>
          <span className="font-mono text-[13px] font-bold tracking-wider truncate">{idValue}</span>
        </div>
        <div className="mt-2.5 flex items-center gap-3 p-2.5 rounded-[14px] bg-[#ffffff] text-[#3c3c3c] border-2 border-[#e5e5e5] shadow-[0_3px_0_#d4d4d4] dark:bg-[#0f1630] dark:text-[#e7eaf8] dark:border-[#2b3563] dark:shadow-[0_3px_0_#070b1e]">
          <span className="w-10 h-10 shrink-0 rounded-[12px] bg-[#d7ffb8] text-[#58A700] dark:bg-[#1E3A8A] dark:text-[#bfdbfe] flex items-center justify-center"><BlokIcon size={20} weight="regular" /></span>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-black tracking-[0.1em] uppercase text-[#8a8f98] dark:text-[#8f9acb]">{blokLabel}</div>
            <div className="text-[14px] font-black leading-tight truncate" title={blokNilai}>{blokNilai}</div>
          </div>
          {lencana && <span className="shrink-0 h-7 px-2.5 rounded-full bg-[#d7ffb8] border-2 border-[#89E219] text-[12px] font-black text-[#58A700] dark:bg-[#1E3A8A] dark:border-[#2b4fb8] dark:text-[#bfdbfe] inline-flex items-center">{lencana}</span>}
        </div>
      </div>
    </div>
  );
}
