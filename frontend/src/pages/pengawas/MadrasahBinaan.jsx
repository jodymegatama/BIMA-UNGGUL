import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MagnifyingGlass, X, Trophy, ArrowSquareOut } from 'phosphor-react';
import { apiFetch } from '../../lib/api';
import { sharedFlight, getKey } from '../../lib/singleFlight';
import { formatSkor } from '../../lib/format';
import { KELOMPOKS, kelompokLabel } from '../../constants/indikator';
import StatusBadge from '../../components/shared/StatusBadge';
import Pagination, { useClientPage, NO_CELL } from '../../components/shared/Pagination';

const AKUN_LABEL = {
  aktif: { text: 'Aktif', cls: 'bg-story border-[#b8eb8a] text-eager-dark' },
  belum_login: { text: 'Belum login', cls: 'bg-amber-50 border-amber-200 text-amber-900' },
  belum_ada: { text: 'Belum ada akun', cls: 'bg-red-50 border-red-200 text-red-900' },
  nonaktif: { text: 'Akun nonaktif', cls: 'bg-zinc-50 border-zinc-200 text-pencil' },
};

const VIEWS = {
  binaan: { title: 'Madrasah Binaan', desc: 'Semua madrasah binaan Anda beserta status akun, jumlah capaian, dan skor periode aktif.' },
  'belum-aktif': { title: 'Madrasah Belum Aktif', desc: 'Madrasah binaan yang belum punya akun operator, belum login, atau belum mengirim capaian di periode ini.' },
  leaderboard: { title: 'Leaderboard Binaan', desc: 'Peringkat madrasah binaan per kelompok. Peringkat = posisi di leaderboard kabupaten.' },
};

const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

function AkunBadge({ status }) {
  const a = AKUN_LABEL[status] || AKUN_LABEL.nonaktif;
  return <span className={`inline-flex items-center h-6 px-2 rounded-full border-2 text-[10px] font-black ${a.cls}`}>{a.text}</span>;
}

function DetailModal({ id, onClose }) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let ignore = false;
    apiFetch(`/api/pengawas/binaan/${id}`, { auth: true })
      .then((res) => { if (!ignore) setD(res); })
      .catch((e) => { if (!ignore) setErr(e.message || 'Gagal memuat detail'); });
    return () => { ignore = true; };
  }, [id]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Detail madrasah binaan">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative w-full max-w-[720px] max-h-[90dvh] overflow-auto rounded-[16px] border-2 border-zinc-200 bg-white shadow-float">
        <div className="sticky top-0 bg-white px-5 h-14 flex items-center justify-between border-b-2 border-zinc-100">
          <h2 className="font-display font-black text-[15px] text-charcoal truncate">{d?.madrasah?.namaMadrasah || 'Memuat...'}</h2>
          <button onClick={onClose} aria-label="Tutup" className="w-8 h-8 rounded-full border-2 border-zinc-200 flex items-center justify-center hover:border-charcoal"><X size={14} /></button>
        </div>
        <div className="p-5 space-y-4">
          {err && <div className="rounded-[12px] bg-red-50 border-2 border-red-200 text-red-900 px-4 py-3 text-[13px] font-bold">{err}</div>}
          {d && (
            <>
              <div className="flex flex-wrap gap-2 text-[11px] font-bold text-pencil">
                <span>NSM {d.madrasah.nsm}</span>•<span>{kelompokLabel(d.madrasah.kelompok)}</span>•<span>{d.madrasah.kecamatan || '-'}</span>
                <AkunBadge status={d.madrasah.akunOperator} />
                <Link to={`/madrasah/${d.madrasah.slug}`} target="_blank" className="inline-flex items-center gap-1 text-spark hover:underline">Profil publik <ArrowSquareOut size={12} /></Link>
              </div>
              {d.madrasah.operator?.length > 0 && (
                <div className="text-[12px] font-bold text-charcoal">
                  Operator: {d.madrasah.operator.map((o) => [o.name, o.telepon].filter(Boolean).join(' • ')).join(', ')}
                </div>
              )}
              <div className="rounded-[12px] bg-story border-2 border-[#b8eb8a] p-3 flex items-center justify-between">
                <span className="text-[12px] font-black text-eager-dark uppercase">Total skor {d.periode?.namaPeriode || ''}</span>
                <span className="font-display font-black text-[22px] text-charcoal">{d.skor == null ? '—' : formatSkor(d.skor)}</span>
              </div>
              <div className="rounded-[12px] border-2 border-zinc-100 divide-y divide-zinc-100">
                {d.indikator.map((i) => (
                  <div key={i.id} className="flex items-center justify-between px-3 py-2 text-[12px]">
                    <span className="font-bold text-charcoal">{i.nama}</span>
                    <span className="font-black text-charcoal">{formatSkor(i.skor)}</span>
                  </div>
                ))}
              </div>
              <div>
                <div className="text-[11px] font-black tracking-wide text-faded uppercase mb-2">Capaian terkirim (50 terbaru)</div>
                {d.submissions.length === 0 ? (
                  <div className="text-[12px] font-bold text-faded">Belum ada capaian dikirim pada periode ini.</div>
                ) : (
                  <div className="rounded-[12px] border-2 border-zinc-100 divide-y divide-zinc-100">
                    {d.submissions.map((s) => (
                      <div key={s.id} className="flex items-center justify-between gap-3 px-3 py-2">
                        <div className="min-w-0">
                          <div className="text-[12px] font-black text-charcoal truncate">{s.namaKegiatan || 'tanpa judul'}</div>
                          <div className="text-[11px] font-bold text-pencil">{s.indikator?.nama}</div>
                        </div>
                        <StatusBadge status={capitalize(s.status)} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <Link to="/pengawas/validasi" className="inline-flex items-center h-9 px-4 rounded-full bg-ink text-white border-2 border-black text-[12px] font-black">Buka antrian validasi</Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Satu halaman untuk tiga menu (view): binaan | belum-aktif | leaderboard — data dari GET /api/pengawas/binaan. */
export default function MadrasahBinaan({ view = 'binaan' }) {
  const [rows, setRows] = useState(null);
  const [periode, setPeriode] = useState(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [kelompok, setKelompok] = useState('Semua');
  const [detailId, setDetailId] = useState(null);

  useEffect(() => {
    let ignore = false;
    const url = '/api/pengawas/binaan';
    sharedFlight.run(getKey(url), () => apiFetch(url, { auth: true }))
      .then((res) => { if (!ignore) { setRows(res.data || []); setPeriode(res.periode); } })
      .catch((e) => { if (!ignore) { setRows([]); setErr(e.message || 'Gagal memuat madrasah binaan'); } });
    return () => { ignore = true; };
  }, []);

  const filtered = useMemo(() => {
    let list = rows || [];
    if (view === 'belum-aktif') list = list.filter((m) => m.akunOperator !== 'aktif' || m.totalSubmission === 0);
    if (kelompok !== 'Semua') list = list.filter((m) => m.kelompok === kelompok);
    const kw = q.trim().toLowerCase();
    if (kw) list = list.filter((m) => m.namaMadrasah.toLowerCase().includes(kw) || m.nsm.includes(kw) || (m.kecamatan || '').toLowerCase().includes(kw));
    if (view === 'leaderboard') {
      list = [...list].sort((a, b) => a.kelompok.localeCompare(b.kelompok) || (a.ranking ?? 1e9) - (b.ranking ?? 1e9));
    }
    return list;
  }, [rows, view, kelompok, q]);
  const pg = useClientPage(filtered, `${view}|${kelompok}|${q}`);

  const v = VIEWS[view] || VIEWS.binaan;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-black tracking-[-0.02em] text-[20px] lg:text-[24px] leading-none text-charcoal">{v.title}</h1>
        <p className="text-[12px] font-medium text-pencil mt-1">{v.desc} {periode ? `Periode ${periode.namaPeriode}.` : ''}</p>
      </div>

      <div className="rounded-[16px] border-2 border-zinc-200 bg-white p-4 flex flex-wrap gap-3">
        <select value={kelompok} onChange={(e) => setKelompok(e.target.value)} aria-label="Filter kelompok" className="h-9 px-3 rounded-full border-2 border-zinc-200 bg-white text-[12px] font-black text-charcoal">
          <option value="Semua">Semua kelompok</option>
          {KELOMPOKS.map((k) => <option key={k} value={k}>{kelompokLabel(k)}</option>)}
        </select>
        <label className="flex-1 min-w-[200px] relative">
          <MagnifyingGlass size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-faded" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama / NSM / kecamatan..." aria-label="Cari madrasah binaan"
            className="w-full h-9 pl-8 pr-4 rounded-full border-2 border-zinc-200 bg-white text-[13px] font-medium text-charcoal placeholder:text-faded focus:outline-none focus:border-ink" />
        </label>
      </div>

      {err && <div className="rounded-[12px] bg-red-50 border-2 border-red-200 text-red-900 px-4 py-3 text-[13px] font-bold">{err}</div>}

      {rows === null ? (
        <div className="rounded-[16px] border-2 border-zinc-200 bg-white p-8 text-center text-[13px] font-bold text-faded">Memuat madrasah binaan...</div>
      ) : (
        <div className="rounded-[16px] border-2 border-zinc-200 bg-white overflow-hidden shadow-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-zinc-50 border-b-2 border-zinc-100 text-[11px] font-black tracking-wide text-faded uppercase">
                  {view === 'leaderboard' ? <th className="px-4 py-3">Peringkat</th> : <th className="px-4 py-3 text-center">No</th>}
                  <th className="px-4 py-3">Madrasah</th>
                  <th className="px-4 py-3">Akun operator</th>
                  <th className="px-4 py-3">Capaian</th>
                  <th className="px-4 py-3 text-right">Skor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {pg.pageRows.map((m, i) => (
                  <tr key={m.id} className="hover:bg-zinc-50/70 cursor-pointer" onClick={() => setDetailId(m.id)}>
                    {view === 'leaderboard' ? (
                      <td className="px-4 py-3 text-[13px] font-black text-charcoal whitespace-nowrap">
                        {m.ranking ? <span className="inline-flex items-center gap-1">{m.ranking <= 3 && <Trophy size={14} weight="fill" color="#ffc800" />}#{m.ranking}<span className="text-[11px] font-bold text-faded">/{m.jumlahDiKelompok}</span></span> : '—'}
                      </td>
                    ) : <td className={`px-4 py-3 ${NO_CELL}`}>{pg.offset + i + 1}</td>}
                    <td className="px-4 py-3">
                      <div className="text-[12px] font-black text-charcoal leading-tight">{m.namaMadrasah}</div>
                      <div className="text-[11px] font-bold text-pencil">{kelompokLabel(m.kelompok)} • {m.kecamatan || '-'} • NSM {m.nsm}</div>
                    </td>
                    <td className="px-4 py-3"><AkunBadge status={m.akunOperator} /></td>
                    <td className="px-4 py-3 text-[11px] font-bold text-pencil whitespace-nowrap">
                      {m.totalSubmission === 0 ? <span className="text-faded">Belum ada</span> : `${m.submission.menunggu} menunggu • ${m.submission.disetujui} disetujui • ${m.submission.ditolak} ditolak`}
                    </td>
                    <td className="px-4 py-3 text-right text-[13px] font-black text-charcoal">{m.skor == null ? '—' : formatSkor(m.skor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && <div className="p-8 text-center text-[13px] font-bold text-faded">{view === 'belum-aktif' ? 'Semua madrasah binaan sudah aktif.' : 'Tidak ada madrasah sesuai filter.'}</div>}
          <Pagination page={pg.page} total={pg.total} onChange={pg.setPage} />
        </div>
      )}

      {detailId && <DetailModal id={detailId} onClose={() => setDetailId(null)} />}
    </div>
  );
}
