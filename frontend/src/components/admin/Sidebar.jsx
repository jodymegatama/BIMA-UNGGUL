import { NavLink, useNavigate } from 'react-router-dom';
import { SignOut, ShieldCheck, CalendarBlank } from 'phosphor-react';
import SidebarProfileCard from '../shared/SidebarProfileCard';
import { ADMIN_ZONE } from '../../constants/zones';

export default function Sidebar({ admin, periode, pendingValidasi = 0, onNavigate, onLogout, zone = ADMIN_ZONE, adaPengumuman = false }) {
  const navigate = useNavigate();
  const handleLogout = () => {
    if (onLogout) onLogout();
    else navigate('/login');
  };

  return (
    <div className="flex flex-col h-full bg-white border-r-2 border-zinc-100">
      <div className="h-[64px] flex items-center gap-3 px-5 border-b-2 border-zinc-100 shrink-0">
        <div className="w-9 h-9 rounded-[12px] bg-[#58CC02] border-2 border-[#58A700] shadow-[0_4px_0_#58A700] dark:bg-[#1D4ED8] dark:border-[#1E3A8A] dark:shadow-[0_4px_0_#1E3A8A] flex items-center justify-center shrink-0">
          <ShieldCheck size={18} weight="fill" color="white" />
        </div>
        <div className="leading-none min-w-0">
          <div className="font-display font-black text-[13px] tracking-tight text-charcoal leading-none truncate">BIMA UNGGUL</div>
          <div className="text-[10px] font-bold tracking-wide text-faded uppercase truncate">{zone.brandSub}</div>
        </div>
      </div>

      <div className="p-4 border-b-2 border-zinc-100">
        <SidebarProfileCard nama={admin.nama} peran={zone.label} idLabel="NIP" idValue={admin.nip} BlokIcon={CalendarBlank} blokLabel="Periode" blokNilai={periode} lencana="Aktif" />
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-auto">
        {zone.groups.map((g, gi) => (
          <div key={g.title}>
            <div className={`text-[10px] font-black tracking-wide text-faded uppercase px-2 mb-1 ${gi ? 'mt-3' : ''}`}>{g.title}</div>
            {g.items.map((m) => (
              <NavLink
                key={m.to}
                to={m.to}
                end={m.end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `flex items-center justify-between h-10 px-3 rounded-[12px] border-2 text-[13px] font-black transition ${
                    isActive ? 'bg-[#58CC02] text-white border-[#58A700] shadow-[0_4px_0_#58A700] dark:bg-[#1D4ED8] dark:border-[#1E3A8A] dark:shadow-[0_4px_0_#1E3A8A]' : 'bg-white border-transparent text-charcoal hover:bg-zinc-50 hover:border-zinc-100'
                  }`
                }
              >
                {({ isActive }) => (<>
                <span className="flex items-center gap-3">
                  <m.icon size={18} weight="regular" />
                  {m.label}
                </span>
                {m.baru && adaPengumuman && <span className="h-5 px-2 rounded-full bg-red-600 text-white text-[10px] font-black flex items-center">Baru</span>}
                {m.badge && pendingValidasi > 0 && <span className={`min-w-[20px] h-5 px-1 rounded-full flex items-center justify-center text-[10px] font-black ${isActive ? "bg-[#ffffff] text-[#58A700] dark:text-[#1D4ED8]" : "bg-eager text-white"}`}>{pendingValidasi}</span>}
                </>)}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="p-3 border-t-2 border-zinc-100">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 h-10 px-3 rounded-[12px] border-2 border-zinc-200 bg-white text-[13px] font-black text-charcoal hover:border-charcoal hover:bg-zinc-50 active:translate-y-[1px] transition"
        >
          <SignOut size={18} weight="regular" />
          Keluar
        </button>
        <div className="text-[11px] font-medium text-faded text-center mt-2">© {new Date().getFullYear()} Kemenag Kab. Pasuruan</div>
      </div>
    </div>
  );
}
