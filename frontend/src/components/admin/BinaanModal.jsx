import { useCallback, useEffect, useRef, useState } from 'react';
import { X, Buildings, Hash, MagnifyingGlass, SpinnerGap, PlusCircle, MinusCircle, WarningCircle } from 'phosphor-react';
import { apiFetch } from '../../lib/api';

/**
 * BinaanModal — kelola madrasah binaan satu pengawas.
 * Tambah = PATCH madrasah.pengawasId ke pengawas ini (memindah bila sudah punya pengawas lain);
 * Lepas = PATCH pengawasId null. Memakai endpoint Data Madrasah yang sama.
 * Props: { pengawas: { id, nama, nip }, onClose, onChanged }
 */
export default function BinaanModal({ pengawas, onClose, onChanged }) {
  const [binaan, setBinaan] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [err, setErr] = useState('');
  const debounceRef = useRef(null);

  const loadBinaan = useCallback(async () => {
    try {
      const res = await apiFetch(`/api/admin/madrasah?pengawasId=${pengawas.id}&limit=1000`, { auth: true });
      setBinaan(res.data || []);
    } catch (e) {
      setErr(e.message || 'Gagal memuat binaan');
    } finally { setLoading(false); }
  }, [pengawas.id]);

  useEffect(() => { loadBinaan(); /* eslint-disable-line react-hooks/set-state-in-effect -- async fn; setState di promise callback */ }, [loadBinaan]);

  const search = useCallback((q) => {
    clearTimeout(debounceRef.current);
    if (q.trim().length < 2) { setResults([]); return; }
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await apiFetch(`/api/admin/madrasah?q=${encodeURIComponent(q.trim())}&limit=20`, { auth: true });
        setResults(res.data || []);
      } catch { setResults([]); } finally { setSearching(false); }
    }, 300);
  }, []);

  useEffect(() => () => clearTimeout(debounceRef.current), []);

  const assign = async (m, pengawasId) => {
    setBusyId(m.id);
    setErr('');
    try {
      await apiFetch(`/api/admin/madrasah/${m.id}`, { method: 'PATCH', body: { pengawasId }, auth: true });
      await loadBinaan();
      search(query);
      onChanged?.();
    } catch (e) {
      setErr(e.message || 'Gagal menyimpan');
    } finally { setBusyId(null); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative w-full max-w-[640px] max-h-[90dvh] flex flex-col rounded-[16px] border-2 border-zinc-200 bg-white shadow-float overflow-hidden">
        <div className="px-5 py-3 flex items-center justify-between border-b-2 border-zinc-100 bg-zinc-50/60">
          <div className="min-w-0">
            <h3 className="font-display font-black text-[15px] text-charcoal truncate">Madrasah Binaan — {pengawas.nama}</h3>
            <div className="text-[11px] font-mono font-medium text-pencil">NIP {pengawas.nip || '—'} • {binaan.length} madrasah</div>
          </div>
          <button onClick={onClose} aria-label="Tutup" className="w-8 h-8 shrink-0 rounded-full bg-white border-2 border-zinc-200 flex items-center justify-center hover:bg-zinc-50 hover:border-zinc-300 active:translate-y-[1px] transition"><X size={14} weight="bold" /></button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Tambah binaan */}
          <div>
            <label htmlFor="binaan-search" className="block text-[11px] font-black tracking-wide text-charcoal uppercase">Tambah madrasah binaan</label>
            <div className="relative mt-1.5">
              <MagnifyingGlass size={14} weight="regular" color="#777777" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="binaan-search" type="search" autoComplete="off"
                value={query}
                onChange={(e) => { setQuery(e.target.value); search(e.target.value); }}
                placeholder="Cari NSM atau nama madrasah..."
                className="w-full h-10 pl-9 pr-9 rounded-[12px] border-2 border-zinc-200 bg-white text-[13px] font-bold text-charcoal placeholder:text-faded focus:outline-none focus:border-ink"
              />
              {searching && <SpinnerGap size={14} weight="bold" className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-faded" />}
            </div>
            {results.length > 0 && (
              <div className="mt-2 rounded-[12px] border-2 border-zinc-200 divide-y divide-zinc-100 max-h-56 overflow-auto">
                {results.map((m) => {
                  const mine = m.pengawas?.id === pengawas.id;
                  return (
                    <div key={m.id} className="px-3 py-2 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[12px] font-bold text-charcoal truncate">{m.namaMadrasah}</div>
                        <div className="text-[11px] font-medium text-pencil truncate">
                          <span className="font-mono">{m.nsm}</span> • {m.pengawas ? `Pengawas: ${m.pengawas.name}` : 'Tanpa pengawas'}
                        </div>
                      </div>
                      {mine ? (
                        <span className="text-[11px] font-black text-faded shrink-0">Sudah binaan</span>
                      ) : (
                        <button
                          onClick={() => assign(m, pengawas.id)}
                          disabled={busyId === m.id}
                          className="shrink-0 inline-flex items-center gap-1 h-7 px-3 rounded-full bg-ink text-white border-2 border-black text-[11px] font-black hover:brightness-[1.03] active:translate-y-[1px] transition disabled:opacity-60"
                        >
                          <PlusCircle size={12} weight="bold" color="white" /> {m.pengawas ? 'Pindahkan ke sini' : 'Tambah'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            {!searching && query.trim().length >= 2 && results.length === 0 && (
              <div className="text-[11px] font-bold text-faded mt-1">Tidak ada madrasah yang cocok.</div>
            )}
            <div className="text-[11px] font-medium text-faded mt-1">Madrasah yang sudah punya pengawas lain akan dipindahkan ke pengawas ini.</div>
          </div>

          {err && (
            <div className="rounded-[12px] bg-red-50 border-2 border-red-200 text-red-900 px-4 py-3 text-[12px] font-bold flex gap-2">
              <WarningCircle size={16} weight="fill" color="#dc2626" className="shrink-0 mt-0.5" /><span>{err}</span>
            </div>
          )}

          {/* Daftar binaan */}
          <div>
            <div className="text-[11px] font-black tracking-wide text-charcoal uppercase">Binaan saat ini</div>
            {loading ? (
              <div className="mt-2 p-6 text-center text-[12px] font-bold text-faded flex items-center justify-center gap-2"><SpinnerGap size={14} weight="bold" className="animate-spin" /> Memuat...</div>
            ) : binaan.length === 0 ? (
              <div className="mt-2 rounded-[12px] border-2 border-dashed border-zinc-200 p-6 text-center text-[12px] font-bold text-faded">Belum ada madrasah binaan.</div>
            ) : (
              <div className="mt-2 rounded-[12px] border-2 border-zinc-200 divide-y divide-zinc-100">
                {binaan.map((m) => (
                  <div key={m.id} className="px-3 py-2 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[12px] font-bold text-charcoal truncate flex items-center gap-1"><Buildings size={12} weight="regular" /> {m.namaMadrasah}</div>
                      <div className="text-[11px] font-mono font-medium text-pencil flex items-center gap-1"><Hash size={10} weight="bold" /> {m.nsm} <span className="font-sans">• {m.kelompok}</span></div>
                    </div>
                    <button
                      onClick={() => assign(m, null)}
                      disabled={busyId === m.id}
                      aria-label={`Lepas ${m.namaMadrasah} dari binaan`}
                      className="shrink-0 inline-flex items-center gap-1 h-7 px-3 rounded-full bg-white border-2 border-zinc-200 text-[11px] font-black text-pencil hover:border-red-300 hover:text-red-600 active:translate-y-[1px] transition disabled:opacity-60"
                    >
                      <MinusCircle size={12} weight="regular" /> Lepas
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
