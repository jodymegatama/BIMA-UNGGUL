import { useState, useEffect, useCallback } from 'react';
import { PlusCircle, PencilSimple, Trash, StopCircle, SpinnerGap } from 'phosphor-react';
import Modal from '../../components/shared/Modal';
import Select from '../../components/shared/Select';
import IsiPengumuman from '../../components/shared/IsiPengumuman';
import EditorIsi from '../../components/admin/EditorIsi';
import { tanggalTayang } from '../../components/shared/DaftarPengumuman';
import { apiFetch } from '../../lib/api';

const API = '/api/admin/pengumuman';
const HARI_BAWAAN = 3;
const PENERIMA = [
  { value: 'operator', label: 'Operator Madrasah' },
  { value: 'pengawas', label: 'Pengawas' },
  { value: 'semua', label: 'Operator dan Pengawas' },
];
const INPUT = 'mt-1.5 w-full px-3 rounded-[12px] border-2 border-zinc-200 bg-white text-[13px] font-bold text-charcoal focus:outline-none focus:border-eager';
const LABEL = 'block text-[11px] font-black tracking-wide text-charcoal uppercase';
const TOMBOL = 'inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-white border-2 border-zinc-200 text-[12px] font-black text-charcoal hover:border-charcoal transition';

// Date → nilai input datetime-local (waktu lokal perangkat)
const keLokal = (d) => {
  const x = new Date(d);
  const pad = (n) => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}T${pad(x.getHours())}:${pad(x.getMinutes())}`;
};
const tambahHari = (lokal) => keLokal(new Date(new Date(lokal).getTime() + HARI_BAWAAN * 86400000));

const status = (p, now = new Date()) => {
  if (new Date(p.mulaiTayang) > now) return 'Terjadwal';
  return new Date(p.selesaiTayang) > now ? 'Tayang' : 'Selesai';
};

function formBaru() {
  const mulai = keLokal(new Date());
  return { judul: '', isi: '', penerima: 'operator', mulaiTayang: mulai, selesaiTayang: tambahHari(mulai) };
}

export default function Pengumuman() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null); // { id?, judul, isi, penerima, mulaiTayang, selesaiTayang }
  const [hapus, setHapus] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const muat = useCallback(async () => {
    try {
      const res = await apiFetch(API, { auth: true });
      setRows(res?.data || []);
    } catch (e) { setErr(e.message || 'Gagal memuat pengumuman'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { muat(); /* eslint-disable-line react-hooks/set-state-in-effect -- async fn; setState setelah await */ }, [muat]);

  const kirim = async (path, opts) => {
    setBusy(true);
    setErr('');
    try {
      await apiFetch(path, { auth: true, ...opts });
      await muat();
      setForm(null);
      setHapus(null);
    } catch (e) { setErr(e.message || 'Gagal menyimpan'); }
    finally { setBusy(false); }
  };

  const simpan = () => {
    const { id, ...isian } = form;
    const iso = (v) => (v ? new Date(v).toISOString() : '');
    kirim(id ? `${API}/${id}` : API, {
      method: id ? 'PATCH' : 'POST',
      body: { ...isian, mulaiTayang: iso(isian.mulaiTayang), selesaiTayang: iso(isian.selesaiTayang) },
    });
  };

  const ubah = (key, value) => setForm((f) => ({
    ...f,
    [key]: value,
    // pengumuman baru: akhir tayang mengikuti awal + 3 hari
    ...(key === 'mulaiTayang' && !f.id && value ? { selesaiTayang: tambahHari(value) } : {}),
  }));

  const edit = (p) => { setErr(''); setForm({ id: p.id, judul: p.judul, isi: p.isi, penerima: p.penerima, mulaiTayang: keLokal(p.mulaiTayang), selesaiTayang: keLokal(p.selesaiTayang) }); };

  const galat = err && <div role="alert" className="rounded-[12px] bg-red-50 border-2 border-red-200 text-red-900 px-4 py-3 text-[12px] font-bold">{err}</div>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display font-black tracking-[-0.02em] text-[20px] lg:text-[24px] leading-none text-charcoal">Pengumuman</h1>
          <p className="text-[12px] font-medium text-pencil mt-1">Tampil sebagai popup dan tanda “Baru” selama masa tayang.</p>
        </div>
        <button type="button" onClick={() => { setErr(''); setForm(formBaru()); }} className="inline-flex items-center gap-1.5 h-10 px-5 rounded-[12px] bg-eager border-2 border-eager-dark text-white font-black text-[13px] shadow-sticker active:translate-y-[2px] active:shadow-none transition">
          <PlusCircle size={16} weight="bold" /> Buat Pengumuman
        </button>
      </div>

      {!form && !hapus && galat}
      {loading && <div className="flex items-center gap-2 text-[13px] font-bold text-faded"><SpinnerGap size={16} weight="bold" className="animate-spin" /> Memuat...</div>}
      {!loading && !rows.length && <div className="rounded-[16px] border-2 border-zinc-200 bg-white p-8 text-center text-[13px] font-bold text-faded">Belum ada pengumuman.</div>}

      {rows.map((p) => {
        const s = status(p);
        return (
          <article key={p.id} className="rounded-[16px] border-2 border-zinc-200 bg-white p-4 shadow-card">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display font-black text-[14px] text-charcoal">{p.judul}</h2>
              <span className={`px-2 py-0.5 rounded-full border-2 text-[10px] font-black ${s === 'Tayang' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-zinc-50 border-zinc-200 text-pencil'}`}>{s}</span>
            </div>
            <p className="mt-1 text-[11px] font-bold text-faded">
              {PENERIMA.find((o) => o.value === p.penerima)?.label} • {tanggalTayang(p.mulaiTayang)} sampai {tanggalTayang(p.selesaiTayang)}
            </p>
            <IsiPengumuman html={p.isi} className="mt-2 max-h-[5em] overflow-hidden !text-[12px]" />
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => edit(p)} className={TOMBOL}><PencilSimple size={14} weight="bold" /> Ubah</button>
              {s === 'Tayang' && (
                <button type="button" disabled={busy} onClick={() => kirim(`${API}/${p.id}`, { method: 'PATCH', body: { selesaiTayang: new Date().toISOString() } })} className={TOMBOL}>
                  <StopCircle size={14} weight="bold" /> Hentikan tayang
                </button>
              )}
              <button type="button" onClick={() => { setErr(''); setHapus(p); }} className={TOMBOL}><Trash size={14} weight="bold" /> Hapus</button>
            </div>
          </article>
        );
      })}

      <Modal
        open={!!form}
        onClose={() => setForm(null)}
        dismissible={!busy}
        size="lg"
        title={form?.id ? 'Ubah Pengumuman' : 'Buat Pengumuman'}
        footer={(
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setForm(null)} disabled={busy} className={TOMBOL}>Batal</button>
            <button type="button" onClick={simpan} disabled={busy} className="h-10 px-5 rounded-[12px] bg-eager border-2 border-eager-dark text-white font-black text-[13px] disabled:opacity-50">{busy ? 'Menyimpan...' : 'Simpan'}</button>
          </div>
        )}
      >
        {form && (
          <div className="space-y-3">
            <label className={LABEL}>Judul
              <input value={form.judul} maxLength={150} onChange={(e) => ubah('judul', e.target.value)} className={`${INPUT} h-10`} />
            </label>
            <div>
              <div className={LABEL}>Isi</div>
              <EditorIsi value={form.isi} onChange={(v) => ubah('isi', v)} />
            </div>
            <div>
              <div className={LABEL}>Penerima</div>
              <div className="mt-1.5"><Select variant="field" value={form.penerima} onChange={(v) => ubah('penerima', v)} options={PENERIMA} /></div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className={LABEL}>Mulai tayang
                <input type="datetime-local" value={form.mulaiTayang} onChange={(e) => ubah('mulaiTayang', e.target.value)} className={`${INPUT} h-10`} />
              </label>
              <label className={LABEL}>Selesai tayang
                <input type="datetime-local" value={form.selesaiTayang} onChange={(e) => ubah('selesaiTayang', e.target.value)} className={`${INPUT} h-10`} />
              </label>
            </div>
            <div className="rounded-[12px] border-2 border-zinc-200 bg-zinc-50 p-3">
              <div className="text-[10px] font-black uppercase text-faded">Pratinjau popup</div>
              <div className="mt-1 font-display font-black text-[15px] text-charcoal">{form.judul || 'Judul'}</div>
              <IsiPengumuman html={form.isi || '<p>Isi pengumuman</p>'} className="mt-1" />
            </div>
            {galat}
          </div>
        )}
      </Modal>

      <Modal
        open={!!hapus}
        onClose={() => setHapus(null)}
        dismissible={!busy}
        size="sm"
        accent="red"
        title="Hapus pengumuman?"
        footer={(
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setHapus(null)} disabled={busy} className={TOMBOL}>Batal</button>
            <button type="button" onClick={() => kirim(`${API}/${hapus.id}`, { method: 'DELETE' })} disabled={busy} className="h-10 px-5 rounded-[12px] bg-red-600 text-white font-black text-[13px] disabled:opacity-50">Hapus</button>
          </div>
        )}
      >
        <p className="text-[13px] font-medium text-charcoal">“{hapus?.judul}” hilang dari popup dan daftar semua penerima.</p>
        <div className="mt-3">{galat}</div>
      </Modal>
    </div>
  );
}
