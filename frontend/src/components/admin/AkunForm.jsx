import { useEffect, useRef, useState } from 'react';
import { X, Buildings, ShieldCheck, Hash, MagnifyingGlass, SpinnerGap } from 'phosphor-react';
import { apiFetch } from '../../lib/api';

// kelas input shared (error-state ternary — satu sumber styling)
const inputCls = (hasErr) => `mt-1.5 w-full h-10 px-3 rounded-[12px] border-2 bg-white text-[13px] font-bold text-charcoal placeholder:text-faded focus:outline-none focus:ring-2 ${hasErr ? 'border-red-300 focus:border-red-400 focus:ring-red-200' : 'border-zinc-200 focus:border-ink focus:ring-zinc-200'}`;

/**
 * AkunForm — modal create/edit akun operator/pengawas/admin.
 * Admin & pengawas: NIP wajib (pengawas: password awal = NIP). Operator: wajib terhubung ke madrasah (NSM), password awal = NSM.
 * Madrasah dipilih lewat pencarian NSM/nama (server-side) — bukan dropdown terbatas.
 * Props: { onClose, onSubmit, initial = null, defaultRole = 'operator', submitLabel }
 */
export default function AkunForm({ onClose, onSubmit, initial = null, defaultRole = 'operator', submitLabel = 'Buat Akun' }) {
  const isEdit = Boolean(initial);
  const initialMadrasah = initial?._raw?.madrasah || null;
  const [nip, setNip] = useState(initial?.nip ?? '');
  const [name, setName] = useState(initial?.nama ?? '');
  const [email, setEmail] = useState(initial?._raw?.email ?? '');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState(initial?._raw?.role ?? (defaultRole === 'madrasah' ? 'operator' : defaultRole))
  const usesNip = role === 'admin' || role === 'pengawas';;
  const [madrasahId, setMadrasahId] = useState(initial?.madrasahId ? String(initial.madrasahId) : '');
  const [picked, setPicked] = useState(
    initialMadrasah
      ? { id: initialMadrasah.id, nsm: initialMadrasah.nsm, namaMadrasah: initialMadrasah.namaMadrasah }
      : null,
  );
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const debounceRef = useRef(null);
  const [status, setStatus] = useState(initial?.status === 'Menunggu' ? 'menunggu' : initial?.status === 'Nonaktif' ? 'nonaktif' : 'aktif');
  const [err, setErr] = useState({});

  // Cari madrasah by NSM / nama / alamat (server-side, bukan daftar terbatas)
  useEffect(() => {
    const q = query.trim();
    if (picked || q.length < 2) {
      setResults([]);
      return;
    }
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await apiFetch(`/api/admin/madrasah?q=${encodeURIComponent(q)}&limit=20`, { auth: true });
        const list = Array.isArray(res) ? res : (res.data || []);
        setResults(list);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(debounceRef.current);
  }, [query, picked]);

  const pick = (m) => {
    setPicked({ id: m.id, nsm: m.nsm, namaMadrasah: m.namaMadrasah });
    setMadrasahId(String(m.id));
    setQuery('');
    setResults([]);
    setErr((e) => ({ ...e, madrasahId: undefined }));
  };

  const clearPick = () => {
    setPicked(null);
    setMadrasahId('');
  };

  const handle = () => {
    const e = {};
    if (usesNip) {
      if (!nip.trim()) e.nip = 'NIP wajib (login via NIP)';
      else if (!/^[0-9]{8,18}$/.test(nip.trim())) e.nip = 'NIP harus 8-18 digit angka';
    }
    if (!name.trim()) e.name = 'Nama wajib';
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) e.email = 'Format email tidak valid';
    if (role === 'operator' && !madrasahId) e.madrasahId = 'Operator wajib memilih madrasah (NSM)';
    if (role === 'admin' && !isEdit && !password) e.password = 'Password wajib (min 8 karakter)';
    else if (password && password.length < 8) e.password = 'Password minimal 8 karakter';
    setErr(e);
    if (Object.keys(e).length) return;

    const payload = { name: name.trim(), role, status };
    if (email.trim()) payload.email = email.trim().toLowerCase();
    if (usesNip) payload.nip = nip.trim();
    if (password) payload.password = password;
    if (madrasahId) payload.madrasahId = String(madrasahId);
    onSubmit(payload);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative w-full max-w-[540px] rounded-[16px] border-2 border-zinc-200 bg-white shadow-float overflow-hidden">
        <div className="h-12 px-5 flex items-center justify-between border-b-2 border-zinc-100 bg-zinc-50/60">
          <h3 className="font-display font-black text-[15px] text-charcoal">{isEdit ? 'Edit Akun' : 'Tambah Akun'}</h3>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white border-2 border-zinc-200 flex items-center justify-center hover:bg-zinc-50 hover:border-zinc-300 active:translate-y-[1px] transition"><X size={14} weight="bold" /></button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
{usesNip && (
            <div>
              <label htmlFor="akun-nip" className="block text-[11px] font-black tracking-wide text-charcoal uppercase">NIP <span className="text-red-600">*</span></label>
              <input
                id="akun-nip" name="nip" type="text" inputMode="numeric" autoComplete="off"
                value={nip}
                onChange={(e) => setNip(e.target.value.replace(/\D/g, '').slice(0, 18))}
                placeholder="197812345678900001"
                className={inputCls(Boolean(err.nip))}
              />
              {err.nip && <div className="text-[11px] font-bold text-red-600 mt-1">{err.nip}</div>}
            </div>
)}
            <div>
              <label htmlFor="akun-name" className="block text-[11px] font-black tracking-wide text-charcoal uppercase">Nama <span className="text-red-600">*</span></label>
              <input
                id="akun-name" name="name" type="text" autoComplete="off"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama lengkap"
                className={inputCls(Boolean(err.name))}
              />
              {err.name && <div className="text-[11px] font-bold text-red-600 mt-1">{err.name}</div>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="akun-email" className="block text-[11px] font-black tracking-wide text-charcoal uppercase">Email <span className="text-faded">(opsional)</span></label>
              <input
                id="akun-email" name="email" type="email" autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@madrasah.sch.id"
                className={inputCls(Boolean(err.email))}
              />
              {err.email && <div className="text-[11px] font-bold text-red-600 mt-1">{err.email}</div>}
            </div>
            <div>
              <label htmlFor="akun-password" className="block text-[11px] font-black tracking-wide text-charcoal uppercase">Password {isEdit ? '(opsional)' : role === 'admin' ? <span className="text-red-600">*</span> : <span className="text-faded">(opsional)</span>}</label>
              <input
                id="akun-password" name="password" type="password" autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isEdit ? 'Kosongkan jika tidak diubah' : role === 'operator' ? 'Kosongkan = password awal NSM' : role === 'pengawas' ? 'Kosongkan = password awal NIP' : 'Minimal 8 karakter'}
                className={inputCls(Boolean(err.password))}
              />
              {err.password && <div className="text-[11px] font-bold text-red-600 mt-1">{err.password}</div>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="akun-role" className="block text-[11px] font-black tracking-wide text-charcoal uppercase flex items-center gap-1"><ShieldCheck size={12} /> Role</label>
              <select
                id="akun-role" name="role" value={role}
                onChange={(e) => setRole(e.target.value)}
                className="mt-1.5 w-full h-10 px-3 rounded-[12px] border-2 border-zinc-200 bg-white text-[13px] font-bold text-charcoal focus:outline-none focus:ring-2 focus:border-ink focus:ring-zinc-200"
              >
                <option value="operator">Operator Madrasah</option>
                <option value="pengawas">Pengawas Madrasah</option>
                <option value="admin">Admin Seksi Pendma</option>
              </select>
            </div>
            <div>
              <label htmlFor="akun-status" className="block text-[11px] font-black tracking-wide text-charcoal uppercase">Status</label>
              <select
                id="akun-status" name="status" value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="mt-1.5 w-full h-10 px-3 rounded-[12px] border-2 border-zinc-200 bg-white text-[13px] font-bold text-charcoal focus:outline-none focus:ring-2 focus:border-ink focus:ring-zinc-200"
              >
                <option value="aktif">Aktif</option>
                <option value="nonaktif">Nonaktif</option>
                {isEdit && <option value="menunggu">Menunggu</option>}
              </select>
            </div>
          </div>

          {/* Madrasah / NSM — pencarian server-side. Pengawas tidak terikat satu madrasah (binaan diatur di Data Madrasah). */}
          {role !== 'pengawas' && (
          <div>
            <label htmlFor="akun-madrasah" className="block text-[11px] font-black tracking-wide text-charcoal uppercase flex items-center gap-1">
              <Buildings size={12} /> Madrasah / NSM {role === 'operator' && <span className="text-red-600">*</span>}
            </label>
            {picked ? (
              <div className="mt-1.5 rounded-[12px] border-2 border-ink/20 bg-zinc-50 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[12px] font-mono font-black text-charcoal">{picked.nsm}</div>
                    <div className="text-[13px] font-black text-charcoal truncate">{picked.namaMadrasah}</div>
                  </div>
                  <button type="button" onClick={clearPick} aria-label="Ganti madrasah" className="w-7 h-7 rounded-full bg-white border-2 border-zinc-200 flex items-center justify-center text-pencil hover:border-charcoal">
                    <X size={12} weight="bold" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-pencil">
                  <MagnifyingGlass size={14} weight="regular" color="#777777" />
                </span>
                <input
                  id="akun-madrasah" name="madrasahSearch" type="search" autoComplete="off"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Ketik NSM 12 digit atau nama madrasah..."
                  className={`${inputCls(Boolean(err.madrasahId))} pl-9`}
                />
                {searching && <SpinnerGap size={14} weight="bold" className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-faded" />}
                {results.length > 0 && (
                  <div className="absolute z-20 left-0 right-0 mt-1 rounded-[12px] border-2 border-zinc-200 bg-white shadow-float max-h-60 overflow-auto">
                    {results.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => pick(m)}
                        className="w-full text-left px-3 py-2 hover:bg-zinc-50 border-b border-zinc-100 last:border-b-0"
                      >
                        <div className="text-[11px] font-mono font-black text-charcoal flex items-center gap-1"><Hash size={10} weight="bold" /> {m.nsm}</div>
                        <div className="text-[12px] font-bold text-charcoal truncate">{m.namaMadrasah}</div>
                        <div className="text-[11px] font-medium text-pencil">{m.jenjang} • {m.statusKepemilikan}{m.kecamatan ? ` • ${m.kecamatan}` : ''}</div>
                      </button>
                    ))}
                  </div>
                )}
                {!searching && query.trim().length >= 2 && results.length === 0 && (
                  <div className="text-[11px] font-bold text-faded mt-1">Tidak ada madrasah yang cocok.</div>
                )}
              </div>
            )}
            <div className="text-[11px] font-medium text-faded mt-1">Pencarian mencakup seluruh 1.014 NSM (bukan lagi dropdown terbatas).</div>
            {err.madrasahId && <div className="text-[11px] font-bold text-red-600 mt-1">{err.madrasahId}</div>}
          </div>
          )}

          <div className="rounded-[12px] bg-zinc-50 border-2 border-zinc-100 p-3 flex gap-2">
            <ShieldCheck size={16} weight="regular" color="#777777" className="shrink-0 mt-0.5" />
            <p className="text-[11px] leading-5 font-medium text-pencil">
              {isEdit
                ? 'NIP & email wajib unik. Password kosong = tetap. Operator login memakai NSM madrasahnya; pengawas & admin memakai NIP.'
                : role === 'pengawas'
                  ? 'Pengawas login dengan NIP. Password awal = NIP dan wajib diganti saat login pertama. Madrasah binaan diatur lewat tombol Binaan di tab Pengawas Madrasah.'
                  : 'Akun operator wajib terhubung ke NSM madrasah. Password awal = NSM dan wajib diganti saat login pertama. Akun langsung berstatus Aktif.'}
            </p>
          </div>

          <div className="flex gap-2">
            <button onClick={onClose} className="flex-1 h-10 rounded-full bg-white border-2 border-zinc-200 text-[13px] font-black hover:border-charcoal active:translate-y-[1px] transition">Batal</button>
            <button onClick={handle} className="flex-1 h-10 rounded-full bg-ink text-white border-2 border-black text-[13px] font-black shadow-[0_4px_0_0_#000437] hover:brightness-[1.03] active:translate-y-[2px] active:shadow-none transition">{submitLabel}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
