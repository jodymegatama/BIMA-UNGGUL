import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../../lib/api';
import { kelompokLabel } from '../../constants/indikator';

const AKSI = {
  approve: { text: 'Disetujui', cls: 'bg-story border-[#b8eb8a] text-eager-dark' },
  reject: { text: 'Ditolak', cls: 'bg-red-50 border-red-200 text-red-900' },
  revoke: { text: 'Dicabut', cls: 'bg-zinc-50 border-zinc-300 text-charcoal' },
};

/** Riwayat keputusan validasi pengawas login (tabel Validation, validatorId = user). */
export default function RiwayatValidasi() {
  const [aksi, setAksi] = useState('');
  const [page, setPage] = useState(1);
  const [res, setRes] = useState(null);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const q = new URLSearchParams({ page: String(page), limit: '20' });
    if (aksi) q.set('aksi', aksi);
    try {
      setRes(await apiFetch(`/api/pengawas/riwayat?${q.toString()}`, { auth: true }));
      setErr('');
    } catch (e) {
      setErr(e.message || 'Gagal memuat riwayat');
    }
  }, [aksi, page]);

  useEffect(() => { load(); /* eslint-disable-line react-hooks/set-state-in-effect -- async fn; setState di promise callback (docs: eslint-react) */ }, [load]);

  const rows = res?.data || [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-black tracking-[-0.02em] text-[20px] lg:text-[24px] leading-none text-charcoal">Riwayat Validasi</h1>
        <p className="text-[12px] font-medium text-pencil mt-1">Semua keputusan approve, reject, dan revoke yang pernah Anda ambil.</p>
      </div>

      <div className="rounded-[16px] border-2 border-zinc-200 bg-white p-4">
        <select value={aksi} onChange={(e) => { setAksi(e.target.value); setPage(1); }} aria-label="Filter aksi" className="h-9 px-3 rounded-full border-2 border-zinc-200 bg-white text-[12px] font-black text-charcoal">
          <option value="">Semua aksi</option>
          <option value="approve">Disetujui</option>
          <option value="reject">Ditolak</option>
          <option value="revoke">Dicabut</option>
        </select>
      </div>

      {err && <div className="rounded-[12px] bg-red-50 border-2 border-red-200 text-red-900 px-4 py-3 text-[13px] font-bold">{err}</div>}

      <div className="rounded-[16px] border-2 border-zinc-200 bg-white overflow-hidden shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-zinc-50 border-b-2 border-zinc-100 text-[11px] font-black tracking-wide text-faded uppercase">
                <th className="px-4 py-3">Waktu</th>
                <th className="px-4 py-3">Madrasah</th>
                <th className="px-4 py-3">Capaian</th>
                <th className="px-4 py-3">Keputusan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {rows.map((v) => {
                const a = AKSI[v.aksi] || AKSI.approve;
                const si = v.submissionItem || {};
                return (
                  <tr key={v.id}>
                    <td className="px-4 py-3 text-[11px] font-bold text-pencil whitespace-nowrap">{new Date(v.createdAt).toLocaleString('id-ID')}</td>
                    <td className="px-4 py-3">
                      <div className="text-[12px] font-black text-charcoal leading-tight">{si.madrasah?.namaMadrasah || '-'}</div>
                      <div className="text-[11px] font-bold text-pencil">{kelompokLabel(si.madrasah?.kelompok)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-[12px] font-bold text-charcoal">{si.namaKegiatan || 'tanpa judul'}</div>
                      <div className="text-[11px] font-mono text-faded">{si.indikator?.nama}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center h-6 px-2 rounded-full border-2 text-[10px] font-black ${a.cls}`}>{a.text}</span>
                      {v.alasan && <div className="text-[11px] font-medium text-pencil mt-1 max-w-[260px]">{v.alasan}</div>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {res && rows.length === 0 && <div className="p-8 text-center text-[13px] font-bold text-faded">Belum ada riwayat validasi.</div>}
        {!res && !err && <div className="p-8 text-center text-[13px] font-bold text-faded">Memuat riwayat...</div>}
        <div className="px-4 py-3 flex items-center justify-between text-[11px] font-bold text-faded border-t-2 border-zinc-100">
          <span>Total {res?.total ?? 0} • Hal {page}</span>
          <div className="flex gap-2">
            <button disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="h-7 px-3 rounded-full border-2 border-zinc-200 text-[11px] font-black text-charcoal hover:border-charcoal disabled:opacity-50">Prev</button>
            <button disabled={rows.length < 20} onClick={() => setPage((p) => p + 1)} className="h-7 px-3 rounded-full border-2 border-zinc-200 text-[11px] font-black text-charcoal hover:border-charcoal disabled:opacity-50">Next</button>
          </div>
        </div>
      </div>
    </div>
  );
}
