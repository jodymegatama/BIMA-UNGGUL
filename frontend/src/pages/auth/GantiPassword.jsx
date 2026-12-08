import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Trophy, Lock, Eye, EyeSlash, WarningCircle, CheckCircle, SpinnerGap, ShieldCheck, ArrowRight } from 'phosphor-react';
import { useAuth } from '../../context/AuthContext';

/**
 * GantiPassword — /ganti-password
 * Dipakai untuk kewajiban ganti password awal (= NSM) sebelum memakai aplikasi.
 */
export default function GantiPassword() {
  const navigate = useNavigate();
  const { user, isAuthenticated, changePassword, logout } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNext, setShowNext] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  const forced = Boolean(user?.mustChangePassword);
  const homePath = { admin: '/admin', pengawas: '/pengawas' }[user?.role] || '/operator';
  // Password awal: operator = NSM, pengawas = NIP (import-pengawas-binaan)
  const idAwal = user?.role === 'pengawas' ? 'NIP' : 'NSM';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!current) return setError('Password saat ini wajib diisi.');
    if (forced && current !== user?.nsm) {
      // petunjuk saja; verifikasi tetap di server
    }
    if (!next || next.length < 8) return setError('Password baru minimal 8 karakter.');
    if (!/[A-Za-z]/.test(next) || !/[0-9]/.test(next)) return setError('Password baru harus kombinasi huruf dan angka.');
    if (next !== confirm) return setError('Konfirmasi password tidak sama.');

    setLoading(true);
    try {
      await changePassword(current, next);
      setSuccess('Password berhasil diganti - mengalihkan...');
      setTimeout(() => navigate(homePath, { replace: true }), 400);
    } catch (err) {
      setError(err.message || 'Gagal mengganti password.');
    } finally {
      setLoading(false);
    }
  };

  const inputCls =
    'w-full h-11 pl-10 pr-10 rounded-[12px] border-2 border-zinc-200 bg-white text-[14px] font-bold text-charcoal placeholder:text-faded focus:outline-none focus:border-eager focus:ring-2 focus:ring-eager/20 transition';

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

        <form onSubmit={handleSubmit} noValidate className="mt-6 rounded-[16px] border-2 border-zinc-200 bg-white p-5 lg:p-6 shadow-card space-y-4">
          {error && (
            <div className="rounded-[12px] bg-red-50 border-2 border-red-200 text-red-900 px-4 py-3 flex gap-2.5 text-[13px] font-bold leading-5" role="alert">
              <WarningCircle size={18} weight="fill" color="#dc2626" className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="rounded-[12px] bg-emerald-50 border-2 border-emerald-200 text-emerald-900 px-4 py-3 flex gap-2.5 text-[13px] font-bold" role="status">
              <CheckCircle size={18} weight="fill" color="#059669" className="shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          <div>
            <label htmlFor="current" className="block text-[12px] font-black tracking-wide text-charcoal uppercase">
              {forced ? `Password awal (${idAwal})` : 'Password saat ini'}
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-pencil">
                <Lock size={18} weight="regular" color="#777777" />
              </span>
              <input
                id="current"
                type={showCurrent ? 'text' : 'password'}
                autoComplete="current-password"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
                placeholder={forced ? `Masukkan ${idAwal} Anda` : 'Password saat ini'}
                className={inputCls}
              />
              <button type="button" onClick={() => setShowCurrent((v) => !v)} aria-label="Tampilkan password" className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full hover:bg-zinc-50 flex items-center justify-center text-pencil">
                {showCurrent ? <EyeSlash size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="next" className="block text-[12px] font-black tracking-wide text-charcoal uppercase">Password baru</label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-pencil">
                <Lock size={18} weight="regular" color="#777777" />
              </span>
              <input
                id="next"
                type={showNext ? 'text' : 'password'}
                autoComplete="new-password"
                value={next}
                onChange={(e) => setNext(e.target.value)}
                placeholder="Minimal 8 karakter, huruf + angka"
                className={inputCls}
              />
              <button type="button" onClick={() => setShowNext((v) => !v)} aria-label="Tampilkan password baru" className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full hover:bg-zinc-50 flex items-center justify-center text-pencil">
                {showNext ? <EyeSlash size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="confirm" className="block text-[12px] font-black tracking-wide text-charcoal uppercase">Konfirmasi password baru</label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-pencil">
                <Lock size={18} weight="regular" color="#777777" />
              </span>
              <input
                id="confirm"
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Ulangi password baru"
                className={inputCls}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 h-11 rounded-[12px] bg-eager border-2 border-eager-dark text-white font-black text-[14px] shadow-sticker hover:brightness-[1.03] active:translate-y-[2px] active:shadow-none transition-all disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? (
              <>
                <SpinnerGap size={16} weight="bold" className="animate-spin" /> Menyimpan...
              </>
            ) : (
              <>
                Simpan password <ArrowRight size={16} weight="bold" />
              </>
            )}
          </button>

          <div className="flex items-center justify-between text-[12px] font-bold text-pencil">
            <button type="button" onClick={async () => { await logout(); navigate('/login', { replace: true }); }} className="hover:text-charcoal underline">
              Keluar
            </button>
            {!forced && (
              <Link to={homePath} className="hover:text-charcoal underline">Kembali ke dashboard</Link>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
