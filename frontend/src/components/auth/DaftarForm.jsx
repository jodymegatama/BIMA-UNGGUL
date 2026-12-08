import { useEffect, useMemo, useRef, useState } from 'react';
import { JENJANG_OPTIONS } from '../../constants/indikator';
import { Link } from 'react-router-dom';
import {
  Envelope,
  User,
  Phone,
  Lock,
  Eye,
  EyeSlash,
  Buildings,
  Hash,
  MagnifyingGlass,
  Users,
  WarningCircle,
  CheckCircle,
  SpinnerGap,
  X,
} from 'phosphor-react';
import { useAuth } from '../../context/AuthContext';
import { API_BASE } from '../../lib/api';

const jenjangLabel = (j) => JENJANG_OPTIONS.find((o) => o.value === j)?.label || j;

/**
 * DaftarForm — Data Akun + Data Madrasah (NSM dari data master Kemenag).
 * Operator mencari NSM / nama madrasah lalu memilihnya; email opsional (kontak);
 * password opsional (default = NSM, wajib diganti saat login pertama).
 */
export default function DaftarForm({ onSuccess }) {
  const [f, setF] = useState({
    nsm: '',
    namaLengkap: '',
    telepon: '',
    email: '',
    password: '',
    confirm: '',
    agree: false,
  });
  const [selected, setSelected] = useState(null); // madrasah terpilih
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errors, setErrors] = useState({});
  const [globalErr, setGlobalErr] = useState('');
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef(null);

  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));

  // Cari NSM / nama madrasah di data master (debounce 300ms)
  useEffect(() => {
    const q = f.nsm.trim();
    if (selected || q.length < 2) {
      setResults([]);
      return;
    }
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`${API_BASE}/api/master-madrasah?limit=8&q=${encodeURIComponent(q)}`);
        const data = await res.json().catch(() => ({}));
        setResults(Array.isArray(data.data) ? data.data : []);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(debounceRef.current);
  }, [f.nsm, selected]);

  const pick = (m) => {
    setSelected(m);
    setF((s) => ({ ...s, nsm: m.nsm }));
    setResults([]);
    setErrors((e) => ({ ...e, nsm: undefined }));
  };

  const clearPick = () => {
    setSelected(null);
    setF((s) => ({ ...s, nsm: '' }));
  };

  const validate = () => {
    const e = {};
    if (!selected) e.nsm = 'Pilih madrasah dari daftar NSM.';
    else if (selected.terdaftar) e.nsm = 'NSM ini sudah memiliki akun operator.';
    if (!f.namaLengkap.trim()) e.namaLengkap = 'Nama lengkap wajib diisi.';
    else if (f.namaLengkap.trim().length < 3) e.namaLengkap = 'Minimal 3 karakter.';
    if (!f.telepon.trim()) e.telepon = 'No. telepon/WhatsApp wajib diisi.';
    else if (!/^[0-9+]{10,15}$/.test(f.telepon.replace(/[\s-]/g, ''))) e.telepon = 'Format telepon 10–15 digit.';
    if (f.email.trim() && !/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+[.][A-Za-z]{2,}$/.test(f.email.trim())) e.email = 'Format email tidak valid.';
    if (f.password || f.confirm) {
      if (f.password.length < 8) e.password = 'Password minimal 8 karakter.';
      else if (!/[A-Za-z]/.test(f.password) || !/[0-9]/.test(f.password)) e.password = 'Password harus kombinasi huruf & angka.';
      if (f.confirm !== f.password) e.confirm = 'Konfirmasi tidak sama dengan password.';
    }
    if (!f.agree) e.agree = 'Anda harus menyetujui pernyataan.';
    return e;
  };

  const { register } = useAuth();
  const handleSubmit = async (e) => {
    e.preventDefault();
    setGlobalErr('');
    const eMap = validate();
    setErrors(eMap);
    if (Object.keys(eMap).length) return;

    setLoading(true);
    try {
      const payload = {
        name: f.namaLengkap.trim(),
        nsm: selected.nsm,
        password: f.password || undefined, // kosong = password awal NSM
        email: f.email.trim() ? f.email.trim().toLowerCase() : undefined,
        telepon: f.telepon.replace(/[\s-]/g, ''),
      };
      const res = await register(payload);
      onSuccess?.({
        nsm: selected.nsm,
        namaMadrasah: selected.namaMadrasah,
        jenjang: selected.jenjang,
        status: selected.statusKepemilikan,
        namaLengkap: f.namaLengkap.trim(),
        email: f.email.trim() || null,
        api: res,
      });
    } catch (err) {
      const msg = err.message || 'Registrasi gagal';
      if (err.code === 'INVALID_NSM' || /nsm/i.test(msg)) setErrors((s) => ({ ...s, nsm: msg }));
      if (err.code === 'DUPLICATE_EMAIL' || err.code === 'INVALID_EMAIL') setErrors((s) => ({ ...s, email: msg }));
      setGlobalErr(msg);
    } finally {
      setLoading(false);
    }
  };

  const fieldErr = (k) =>
    errors[k] ? (
      <div className="mt-1.5 flex items-center gap-1 text-[11px] font-bold text-red-600">
        <WarningCircle size={12} weight="fill" color="#dc2626" /> {errors[k]}
      </div>
    ) : null;

  const inputCls = (hasErr) =>
    `w-full h-11 pl-10 pr-4 rounded-[12px] border-2 bg-white text-[14px] font-bold text-charcoal placeholder:text-faded focus:outline-none focus:ring-2 transition ${
      hasErr ? 'border-red-300 focus:border-red-400 focus:ring-red-200' : 'border-zinc-200 focus:border-eager focus:ring-eager/20'
    }`;

  const hasResults = useMemo(() => results.length > 0, [results]);

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {globalErr && (
        <div className="rounded-[12px] bg-red-50 border-2 border-red-200 text-red-900 px-4 py-3 flex gap-2.5 text-[13px] font-bold leading-5" role="alert">
          <WarningCircle size={18} weight="fill" color="#dc2626" className="shrink-0 mt-0.5" />
          <span>{globalErr}</span>
        </div>
      )}

      {/* Section: Data Akun */}
      <div className="rounded-[16px] border-2 border-zinc-200 bg-white p-4 lg:p-5">
        <div className="flex items-center gap-2 text-[11px] font-black tracking-wide text-faded uppercase">
          <span className="w-6 h-6 rounded-full bg-eager text-white flex items-center justify-center text-[11px] font-black">1</span>
          Data Akun
        </div>

        <div className="mt-4 grid gap-4">
          {/* NSM */}
          <div>
            <label htmlFor="nsm" className="block text-[11px] font-black tracking-wide text-charcoal uppercase">
              NSM Madrasah <span className="text-red-600">*</span>
            </label>
            {selected ? (
              <div className="mt-1.5 rounded-[12px] border-2 border-eager/40 bg-story/30 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[12px] font-mono font-black text-charcoal">{selected.nsm}</div>
                    <div className="text-[13px] font-black text-charcoal truncate">{selected.namaMadrasah}</div>
                    <div className="text-[11px] font-bold text-pencil">
                      {jenjangLabel(selected.jenjang)} • {selected.statusKepemilikan} • {selected.kecamatan || '-'}
                    </div>
                  </div>
                  <button type="button" onClick={clearPick} aria-label="Ganti NSM" className="w-7 h-7 rounded-full bg-white border-2 border-zinc-200 flex items-center justify-center text-pencil hover:border-charcoal">
                    <X size={12} weight="bold" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="relative mt-1.5">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-pencil">
                  <Hash size={18} weight="regular" color="#777777" />
                </span>
                <input
                  id="nsm"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="Ketik NSM 12 digit atau nama madrasah"
                  value={f.nsm}
                  onChange={(e) => set('nsm', e.target.value.replace(/[^0-9A-Za-z .'-]/g, '').slice(0, 60))}
                  className={inputCls(!!errors.nsm)}
                />
                {searching && <SpinnerGap size={16} weight="bold" className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-faded" />}
                {hasResults && (
                  <div className="absolute z-20 left-0 right-0 mt-1 rounded-[12px] border-2 border-zinc-200 bg-white shadow-float max-h-64 overflow-auto">
                    {results.map((m) => (
                      <button
                        key={m.nsm}
                        type="button"
                        onClick={() => pick(m)}
                        className="w-full text-left px-3 py-2.5 hover:bg-zinc-50 border-b border-zinc-100 last:border-b-0"
                      >
                        <div className="text-[11px] font-mono font-black text-charcoal">{m.nsm}</div>
                        <div className="text-[12px] font-bold text-charcoal truncate">{m.namaMadrasah}</div>
                        <div className="text-[11px] font-medium text-pencil">
                          {jenjangLabel(m.jenjang)} • {m.statusKepemilikan}{m.kecamatan ? ` • ${m.kecamatan}` : ''}
                          {m.terdaftar ? ' • sudah terdaftar' : ''}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            <div className="text-[11px] font-medium text-faded mt-1.5">
              Data madrasah berasal dari daftar NSM Kemenag Kab. Pasuruan — nama, jenjang, dan status terisi otomatis.
            </div>
            {fieldErr('nsm')}
          </div>

          {/* Nama lengkap */}
          <div>
            <label htmlFor="namaLengkap" className="block text-[11px] font-black tracking-wide text-charcoal uppercase">
              Nama lengkap Operator <span className="text-red-600">*</span>
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-pencil">
                <User size={18} weight="regular" color="#777777" />
              </span>
              <input
                id="namaLengkap"
                placeholder="Nama penanggung jawab input"
                value={f.namaLengkap}
                onChange={(e) => set('namaLengkap', e.target.value)}
                className={inputCls(!!errors.namaLengkap)}
              />
            </div>
            {fieldErr('namaLengkap')}
          </div>

          {/* Telepon */}
          <div>
            <label htmlFor="telepon" className="block text-[11px] font-black tracking-wide text-charcoal uppercase">
              No. Telepon/WhatsApp <span className="text-red-600">*</span>
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-pencil">
                <Phone size={18} weight="regular" color="#777777" />
              </span>
              <input
                id="telepon"
                inputMode="tel"
                placeholder="08xxxxxxxxxx"
                value={f.telepon}
                onChange={(e) => set('telepon', e.target.value)}
                className={inputCls(!!errors.telepon)}
              />
            </div>
            {fieldErr('telepon')}
          </div>

          {/* Email opsional */}
          <div>
            <label htmlFor="email" className="block text-[11px] font-black tracking-wide text-charcoal uppercase">
              Email <span className="text-faded">(opsional)</span>
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-pencil">
                <Envelope size={18} weight="regular" color="#777777" />
              </span>
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="nama@madrasah.sch.id"
                value={f.email}
                onChange={(e) => set('email', e.target.value)}
                className={inputCls(!!errors.email)}
              />
            </div>
            <div className="text-[11px] font-medium text-faded mt-1.5">Hanya untuk kontak. Login memakai NSM, bukan email.</div>
            {fieldErr('email')}
          </div>

          {/* Password opsional */}
          <div>
            <label htmlFor="password" className="block text-[11px] font-black tracking-wide text-charcoal uppercase">
              Password <span className="text-faded">(opsional)</span>
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-pencil">
                <Lock size={18} weight="regular" color="#777777" />
              </span>
              <input
                id="password"
                type={showPw ? 'text' : 'password'}
                placeholder="Kosongkan = password awal NSM"
                value={f.password}
                onChange={(e) => set('password', e.target.value)}
                className={`w-full h-11 pl-10 pr-10 rounded-[12px] border-2 bg-white text-[14px] font-bold text-charcoal placeholder:text-faded focus:outline-none focus:ring-2 transition ${errors.password ? 'border-red-300 focus:border-red-400 focus:ring-red-200' : 'border-zinc-200 focus:border-eager focus:ring-eager/20'}`}
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full hover:bg-zinc-50 flex items-center justify-center text-pencil"
                aria-label={showPw ? 'Sembunyikan' : 'Tampilkan'}
              >
                {showPw ? <EyeSlash size={18} weight="regular" /> : <Eye size={18} weight="regular" />}
              </button>
            </div>
            <div className="text-[11px] font-medium text-faded mt-1.5">Jika dikosongkan, password awal = NSM dan wajib diganti saat login pertama.</div>
            {fieldErr('password')}
          </div>

          {/* Konfirmasi */}
          <div>
            <label htmlFor="confirm" className="block text-[11px] font-black tracking-wide text-charcoal uppercase">
              Konfirmasi Password
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-pencil">
                <Lock size={18} weight="regular" color="#777777" />
              </span>
              <input
                id="confirm"
                type={showConfirm ? 'text' : 'password'}
                placeholder="Ulangi password (jika diisi)"
                value={f.confirm}
                onChange={(e) => set('confirm', e.target.value)}
                className={`w-full h-11 pl-10 pr-10 rounded-[12px] border-2 bg-white text-[14px] font-bold text-charcoal placeholder:text-faded focus:outline-none focus:ring-2 transition ${errors.confirm ? 'border-red-300 focus:border-red-400 focus:ring-red-200' : 'border-zinc-200 focus:border-eager focus:ring-eager/20'}`}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full hover:bg-zinc-50 flex items-center justify-center text-pencil"
                aria-label={showConfirm ? 'Sembunyikan' : 'Tampilkan'}
              >
                {showConfirm ? <EyeSlash size={18} weight="regular" /> : <Eye size={18} weight="regular" />}
              </button>
            </div>
            {fieldErr('confirm')}
          </div>
        </div>
      </div>

      {/* Section: Data Madrasah (otomatis dari NSM) */}
      <div className="rounded-[16px] border-2 border-zinc-200 bg-white p-4 lg:p-5">
        <div className="flex items-center gap-2 text-[11px] font-black tracking-wide text-faded uppercase">
          <span className="w-6 h-6 rounded-full bg-ink text-white flex items-center justify-center text-[11px] font-black">2</span>
          Data Madrasah
        </div>
        <div className="mt-4 grid gap-3">
          <div>
            <div className="text-[11px] font-black tracking-wide text-charcoal uppercase">Nama madrasah</div>
            <div className="mt-1 flex items-center gap-2 text-[13px] font-bold text-charcoal">
              <Buildings size={16} weight="regular" color="#777777" />
              {selected ? selected.namaMadrasah : <span className="text-faded">Terisi otomatis setelah NSM dipilih</span>}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-black tracking-wide text-charcoal uppercase">Alamat</div>
            <div className="mt-1 text-[13px] font-bold text-charcoal">
              {selected ? selected.alamat || '-' : <span className="text-faded">—</span>}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="text-[11px] font-black tracking-wide text-charcoal uppercase">Jenjang</div>
              <div className="mt-1 text-[13px] font-bold text-charcoal">{selected ? jenjangLabel(selected.jenjang) : '—'}</div>
            </div>
            <div>
              <div className="text-[11px] font-black tracking-wide text-charcoal uppercase">Status</div>
              <div className="mt-1 text-[13px] font-bold text-charcoal">{selected ? selected.statusKepemilikan : '—'}</div>
            </div>
          </div>
          <div className="rounded-[12px] bg-zinc-50 border-2 border-zinc-100 p-3 flex gap-2">
            <CheckCircle size={16} weight="fill" color="#58cc02" className="shrink-0 mt-0.5" />
            <p className="text-[11px] leading-5 font-bold text-pencil">
              NSM <span className="font-mono font-black text-charcoal">12 digit</span> menjadi identitas login Anda. Data madrasah tidak perlu diisi manual.
            </p>
          </div>
        </div>
      </div>

      {/* Persetujuan */}
      <label className={`flex gap-3 p-3 rounded-[12px] border-2 cursor-pointer ${errors.agree ? 'bg-red-50 border-red-200' : 'bg-white border-zinc-200 hover:border-zinc-300'}`}>
        <input id="agree" name="agree" type="checkbox" checked={f.agree} onChange={(e) => set('agree', e.target.checked)} className="mt-0.5 w-4 h-4 rounded border-2 border-zinc-300 text-eager focus:ring-eager/20 shrink-0" />
        <span className="text-[12px] leading-5 font-bold text-charcoal">
          Saya menyatakan data yang diisi benar dan bertanggung jawab atas keakuratannya. <span className="text-red-600">*</span>
        </span>
      </label>
      {fieldErr('agree')}

      <button
        type="submit"
        disabled={loading}
        className="w-full inline-flex items-center justify-center gap-2 h-11 rounded-[12px] bg-eager border-2 border-eager-dark text-white font-black text-[14px] shadow-sticker hover:brightness-[1.03] active:translate-y-[2px] active:shadow-none transition-all disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {loading ? (
          <>
            <SpinnerGap size={16} weight="bold" className="animate-spin" /> Mengirim...
          </>
        ) : (
          'Daftar Sekarang'
        )}
      </button>

      <div className="text-center text-[13px] font-medium text-pencil">
        Sudah punya akun?{' '}
        <Link to="/login" className="font-black text-spark hover:underline">
          Masuk
        </Link>
      </div>
    </form>
  );
}
