import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { WarningCircle, MagnifyingGlass } from 'phosphor-react';
import { apiFetch } from '../../lib/api';
import Pagination, { useClientPage, NO_CELL } from '../../components/shared/Pagination';

const umurHari = (d) => (d ? Math.floor((Date.now() - new Date(d).getTime()) / 86400000) : null);

/** Monitoring kinerja pengawas: binaan, antrean, waktu validasi, aktivitas (GET /api/admin/pengawas). */
export default function MonitoringPengawas() {
  const [res, setRes] = useState(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('menunggu');

  useEffect(() => {
    let ignore = false;
    apiFetch('/api/admin/pengawas', { auth: true })
      .then((r) => { if (!ignore) setRes(r); })
      .catch((e) => { if (!ignore) setErr(e.message || 'Gagal memuat data pengawas'); });
    return () => { ignore = true; };
  }, []);

  const rows = useMemo(() => {
    const kw = q.trim().toLowerCase();
    const list = (res?.data || []).filter((p) => !kw || p.name.toLowerCase().includes(kw) || (p.nip || '').includes(kw));
    const key = {
      menunggu: (p) => -p.menunggu,
      tertua: (p) => (p.antreanTertua ? new Date(p.antreanTertua).getTime() : Infinity),
      aktivitas: (p) => p.validasi30Hari,
      nama: () => 0,
    }[sort];
    return [...list].sort((a, b) => key(a) - key(b) || a.name.localeCompare(b.name));
  }, [res, q, sort]);
  const pg = useClientPage(rows, `${q}|${sort}`);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-black tracking-[-0.02em] text-[20px] lg:text-[24px] leading-none text-charcoal">Monitoring Pengawas</h1>
        <p className="text-[12px] font-medium text-pencil mt-1">Beban antrean dan aktivitas validasi tiap pengawas. Penugasan madrasah diubah lewat Manajemen Akun &amp; MA → edit madrasah.</p>
      </div>

      {res && (res.madrasahTanpaPengawas > 0) && (
        <div className="rounded-[12px] bg-amber-50 border-2 border-amber-200 text-amber-900 px-4 py-3 flex gap-2 text-[13px] font-bold">
          <WarningCircle size={18} weight="fill" className="shrink-0 mt-0.5" />
          <span>{res.madrasahTanpaPengawas} madrasah belum punya pengawas ({res.tanpaPengawasMenunggu} capaian menunggu) — divalidasi Admin. <Link to="/admin/akun" className="underline">Tugaskan pengawas</Link></span>
        </div>
      )}
      {err && <div className="rounded-[12px] bg-red-50 border-2 border-red-200 text-red-900 px-4 py-3 text-[13px] font-bold">{err}</div>}

      <div className="rounded-[16px] border-2 border-zinc-200 bg-white p-4 flex flex-wrap gap-3">
        <label className="flex-1 min-w-[200px] relative">
          <MagnifyingGlass size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-faded" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama / NIP..." aria-label="Cari pengawas"
            className="w-full h-9 pl-8 pr-4 rounded-full border-2 border-zinc-200 bg-white text-[13px] font-medium text-charcoal placeholder:text-faded focus:outline-none focus:border-ink" />
        </label>
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Urutkan" className="h-9 px-3 rounded-full border-2 border-zinc-200 bg-white text-[12px] font-black text-charcoal">
          <option value="menunggu">Antrean terbanyak</option>
          <option value="tertua">Antrean tertua</option>
          <option value="aktivitas">Paling tidak aktif</option>
          <option value="nama">Nama</option>
        </select>
      </div>

      <div className="rounded-[16px] border-2 border-zinc-200 bg-white overflow-hidden shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-zinc-50 border-b-2 border-zinc-100 text-[11px] font-black tracking-wide text-faded uppercase">
                <th className="px-4 py-3 text-center">No</th>
                <th className="px-4 py-3">Pengawas</th>
                <th className="px-4 py-3 text-right">Binaan</th>
                <th className="px-4 py-3 text-right">Menunggu</th>
                <th className="px-4 py-3">Antrean tertua</th>
                <th className="px-4 py-3 text-right">Hapus</th>
                <th className="px-4 py-3 text-right">Validasi 30 hr</th>
                <th className="px-4 py-3 text-right" title="Rata-rata jam sejak capaian diinput hingga divalidasi (90 hari terakhir)">Rata-rata (jam)</th>
                <th className="px-4 py-3">Terakhir validasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {pg.pageRows.map((p, i) => {
                const tertua = umurHari(p.antreanTertua);
                return (
                  <tr key={p.id}>
                    <td className={`px-4 py-3 ${NO_CELL}`}>{pg.offset + i + 1}</td>
                    <td className="px-4 py-3">
                      <div className="text-[12px] font-black text-charcoal leading-tight">{p.name}</div>
                      <div className="text-[11px] font-bold text-pencil">
                        NIP {p.nip || '-'}
                        {p.mustChangePassword && <span className="ml-1 text-amber-700">• belum pernah login</span>}
                        {p.status !== 'aktif' && <span className="ml-1 text-red-700">• {p.status}</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right text-[12px] font-black text-charcoal">{p.binaan}</td>
                    <td className="px-4 py-3 text-right text-[12px] font-black text-charcoal">{p.menunggu}</td>
                    <td className={`px-4 py-3 text-[11px] font-bold whitespace-nowrap ${tertua >= 7 ? 'text-red-700' : 'text-pencil'}`}>{tertua == null ? '—' : `${tertua} hari`}</td>
                    <td className="px-4 py-3 text-right text-[12px] font-bold text-charcoal">{p.pendingHapus}</td>
                    <td className="px-4 py-3 text-right text-[12px] font-bold text-charcoal">{p.validasi30Hari}</td>
                    <td className="px-4 py-3 text-right text-[12px] font-bold text-charcoal">{p.rataRataJamValidasi ?? '—'}</td>
                    <td className="px-4 py-3 text-[11px] font-bold text-pencil whitespace-nowrap">{p.terakhirValidasi ? new Date(p.terakhirValidasi).toLocaleDateString('id-ID') : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!res && !err && <div className="p-8 text-center text-[13px] font-bold text-faded">Memuat data pengawas...</div>}
        {res && rows.length === 0 && <div className="p-8 text-center text-[13px] font-bold text-faded">Belum ada akun pengawas. Jalankan impor binaan (npm run db:import-pengawas).</div>}
        {res && <Pagination page={pg.page} total={pg.total} onChange={pg.setPage} />}
      </div>
    </div>
  );
}
