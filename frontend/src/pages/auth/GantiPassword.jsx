import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Trophy, ShieldCheck } from 'phosphor-react';
import { useAuth } from '../../context/AuthContext';
import PasswordChangeForm from '../../components/auth/PasswordChangeForm';

/**
 * GantiPassword — /ganti-password
 * Dipakai untuk kewajiban ganti password awal (= NSM) sebelum memakai aplikasi.
 * Operator yang tidak wajib ganti diarahkan ke /operator/akun (di dalam layout operator).
 */
export default function GantiPassword() {
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();
  // Dikunci saat mount: setelah sukses, user.mustChangePassword jadi false dan jangan sampai
  // redirect ke /operator/akun mendahului pengalihan ke dashboard.
  const [forced] = useState(() => Boolean(user?.mustChangePassword));

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  if (!forced && user?.role === 'operator') return <Navigate to="/operator/akun" replace />;
  const homePath = { admin: '/admin', pengawas: '/pengawas' }[user?.role] || '/operator';
  // Password awal: operator = NSM, pengawas = NIP (import-pengawas-binaan)
  const idAwal = user?.role === 'pengawas' ? 'NIP' : 'NSM';

  return (
    <div className="min-h-[100dvh] bg-transparent flex flex-col">
      <div className="max-w-[720px] mx-auto w-full px-4 py-8 flex-1">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-[10px] bg-eager border-2 border-eager-dark shadow-sticker flex items-center justify-center">
            <Trophy size={16} weight="fill" color="white" />
          </span>
          <span className="font-display font-black text-[14px] tracking-tight text-charcoal">BIMA UNGGUL</span>
        </Link>

        <div className="mt-6 inline-flex items-center gap-1.5 h-7 px-3 rounded-full bg-story border-2 border-[#b8eb8a] text-[11px] font-black text-eager-dark">
          <ShieldCheck size={12} weight="fill" color="#4caf00" />
          {forced ? 'Wajib ganti password' : 'Ubah password'}
        </div>
        <h1 className="font-display font-black tracking-[-0.02em] text-[26px] leading-none text-charcoal mt-3">
          {forced ? 'Ganti password awal Anda' : 'Ubah password'}
        </h1>
        <p className="text-[13px] leading-5 font-medium text-pencil mt-2">
          {forced
            ? `Password awal akun ${user?.role === 'pengawas' ? 'pengawas' : 'operator'} sama dengan ${idAwal}. Demi keamanan, ganti dulu sebelum melanjutkan.`
            : 'Masukkan password saat ini lalu password baru.'}
          {user?.nsm ? (
            <>
              {' '}NSM Anda: <span className="font-mono font-black text-charcoal">{user.nsm}</span>
              {user?.namaMadrasah ? ` — ${user.namaMadrasah}` : ''}
            </>
          ) : null}
        </p>

        <div className="mt-6 rounded-[16px] border-2 border-zinc-200 bg-white p-5 lg:p-6 shadow-card space-y-4">
          <PasswordChangeForm
            forced={forced}
            idAwal={idAwal}
            successMessage={forced ? 'Password berhasil diganti - mengalihkan...' : 'Password berhasil diubah.'}
            onSuccess={forced ? () => setTimeout(() => navigate(homePath, { replace: true }), 400) : undefined}
          />

          <div className="flex items-center justify-between text-[12px] font-bold text-pencil">
            <button type="button" onClick={async () => { await logout(); navigate('/login', { replace: true }); }} className="hover:text-charcoal underline">
              Keluar
            </button>
            {!forced && (
              <Link to={homePath} className="hover:text-charcoal underline">Kembali ke dashboard</Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
