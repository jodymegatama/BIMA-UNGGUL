import { Link } from 'react-router-dom';
import { UserCircle, LockKey } from 'phosphor-react';
import { useAuth } from '../../context/AuthContext';

export default function ProfilPengawas() {
  const { user } = useAuth();
  return (
    <div className="space-y-5 max-w-[560px]">
      <div>
        <h1 className="font-display font-black tracking-[-0.02em] text-[20px] lg:text-[24px] leading-none text-charcoal">Profil</h1>
        <p className="text-[12px] font-medium text-pencil mt-1">Data akun pengawas. Perubahan nama/NIP atau madrasah binaan dilakukan Admin Seksi Pendma.</p>
      </div>
      <div className="rounded-[16px] border-2 border-zinc-200 bg-white p-5 shadow-card space-y-4">
        <div className="flex items-center gap-3">
          <span className="w-12 h-12 rounded-full bg-zinc-50 border-2 border-zinc-200 flex items-center justify-center"><UserCircle size={26} color="#000437" /></span>
          <div className="min-w-0">
            <div className="text-[15px] font-black text-charcoal truncate">{user?.name || '-'}</div>
            <div className="text-[12px] font-bold text-pencil">NIP {user?.nip || '-'}</div>
          </div>
        </div>
        <dl className="grid grid-cols-[120px_1fr] gap-y-2 text-[12px]">
          <dt className="font-black text-faded uppercase text-[11px]">Peran</dt><dd className="font-bold text-charcoal">Pengawas Madrasah</dd>
          <dt className="font-black text-faded uppercase text-[11px]">Email</dt><dd className="font-bold text-charcoal">{user?.email || '-'}</dd>
        </dl>
        <Link to="/ganti-password" className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-ink text-white border-2 border-black text-[13px] font-black shadow-[0_4px_0_0_#000437] active:translate-y-[2px] active:shadow-none transition">
          <LockKey size={16} color="white" /> Ganti password
        </Link>
      </div>
    </div>
  );
}
