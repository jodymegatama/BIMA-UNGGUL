import { kelompokLabel } from '../../constants/indikator';
import { NavLink, useNavigate } from 'react-router-dom';
import SidebarProfileCard from '../shared/SidebarProfileCard';
import { SquaresFour, PlusCircle, ClockCounterClockwise, UserCircle, SignOut, Trophy, Buildings, BookOpen } from 'phosphor-react';

const menu = [
  { to: '/operator', label: 'Dashboard', icon: SquaresFour, end: true },
  { to: '/operator/input', label: 'Input Capaian', icon: PlusCircle },
  { to: '/operator/arsip', label: 'Arsip Periode', icon: ClockCounterClockwise },
  { to: '/operator/profil', label: 'Profil Madrasah', icon: Buildings },
  { to: '/operator/akun', label: 'Akun Saya', icon: UserCircle },
  { to: '/operator/panduan', label: 'Panduan', icon: BookOpen },
];

/**
 * Sidebar — putih bersih, border tipis, tidak dot-pattern
 * Desktop: fixed 260px. Mobile: drawer overlay (controlled by parent)
 */
export default function Sidebar({ madrasah, operator, onNavigate, onLogout, adaPengumuman = false }) {
  const navigate = useNavigate();
  const handleLogout = () => {
    if (onLogout) onLogout();
    else navigate('/login');
  };

  return (
    <div className="flex flex-col h-full bg-white border-r-2 border-zinc-100">
      {/* logo */}
      <div className="h-[64px] flex items-center gap-3 px-5 border-b-2 border-zinc-100 shrink-0">
        <div className="w-9 h-9 rounded-[12px] bg-[#58CC02] border-2 border-[#58A700] shadow-[0_4px_0_#58A700] dark:bg-[#1D4ED8] dark:border-[#1E3A8A] dark:shadow-[0_4px_0_#1E3A8A] flex items-center justify-center shrink-0">
          <Trophy size={18} weight="fill" color="white" />
        </div>
        <div className="leading-none min-w-0">
          <div className="font-display font-black text-[13px] tracking-tight text-charcoal leading-none truncate">BIMA UNGGUL</div>
          <div className="text-[10px] font-bold tracking-wide text-faded uppercase truncate">Operator</div>
        </div>
      </div>

      {/* user info */}
      <div className="p-4 border-b-2 border-zinc-100">
        <SidebarProfileCard nama={operator.nama} peran="Operator" idLabel="NSM" idValue={operator.nsm} BlokIcon={Buildings} blokLabel="Madrasah" blokNilai={madrasah.nama} lencana={kelompokLabel(madrasah.kelompok)} />
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-auto">
        {menu.map((m) => (
          <NavLink
            key={m.to}
            to={m.to}
            end={m.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 h-10 px-3 rounded-[12px] border-2 text-[13px] font-black transition ${
                isActive ? 'bg-[#58CC02] text-white border-[#58A700] shadow-[0_4px_0_#58A700] dark:bg-[#1D4ED8] dark:border-[#1E3A8A] dark:shadow-[0_4px_0_#1E3A8A]' : 'bg-white border-transparent text-charcoal hover:bg-zinc-50 hover:border-zinc-100'
              }`
            }
          >
            <m.icon size={18} weight="regular" />
            {m.label}
            {adaPengumuman && m.to === '/operator/panduan' && (
              <span className="ml-auto h-5 px-2 rounded-full bg-red-600 text-white text-[10px] font-black flex items-center">Baru</span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* logout */}
      <div className="p-3 border-t-2 border-zinc-100">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 h-10 px-3 rounded-[12px] border-2 border-zinc-200 bg-white text-[13px] font-black text-charcoal hover:border-charcoal hover:bg-zinc-50 transition"
        >
          <SignOut size={18} weight="regular" />
          Keluar
        </button>
        <div className="text-[11px] font-medium text-faded text-center mt-2">© {new Date().getFullYear()} Kemenag Kab. Pasuruan</div>
      </div>
    </div>
  );
}
