import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardText, CheckCircle, XCircle, Buildings, Trash, Clock, ArrowRight, Calendar } from 'phosphor-react';
import { apiFetch } from '../../lib/api';
import { sharedFlight, getKey } from '../../lib/singleFlight';
import { useAuth } from '../../context/AuthContext';
import { kelompokLabel } from '../../constants/indikator';

function Stat({ icon: Icon, tone, value, label, sub }) {
  return (
    <div className="rounded-[16px] border-2 border-zinc-200 bg-white p-4 shadow-card">
      <span className={`w-9 h-9 rounded-[12px] border-2 flex items-center justify-center ${tone}`}>
        <Icon size={18} weight="fill" color="currentColor" />
      </span>
      <div className="font-display font-black text-[28px] leading-none text-charcoal mt-3">{value ?? '—'}</div>
      <div className="text-[11px] font-black tracking-wide text-faded uppercase">{label}</div>
      {sub && <div className="text-[11px] font-bold text-pencil mt-1">{sub}</div>}
    </div>
  );
}

const umur = (d) => {
  if (!d) return null;
  const hari = Math.floor((Date.now() - new Date(d).getTime()) / 86400000);
  return hari < 1 ? 'kurang dari 1 hari' : `${hari} hari`;
};

export default function PengawasDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    let ignore = false;
    const url = '/api/pengawas/dashboard';
    sharedFlight.run(getKey(url), () => apiFetch(url, { auth: true }))
      .then((res) => { if (!ignore) setData(res); })
      .catch((e) => { if (!ignore) setErr(e.message || 'Gagal memuat dashboard'); });
    return () => { ignore = true; };
  }, []);

  const s = data?.submission || {};
  const p = data?.periode;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display font-black tracking-[-0.02em] text-[20px] lg:text-[24px] leading-none text-charcoal">Halo, {user?.name || 'Pengawas'}</h1>
          <p className="text-[12px] font-medium text-pencil mt-1">Ringkasan capaian madrasah binaan Anda pada periode aktif.</p>
        </div>
        <Link to="/pengawas/validasi" className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-ink text-white border-2 border-black text-[13px] font-black shadow-[0_4px_0_0_#000437] active:translate-y-[2px] active:shadow-none transition">
          Antrian Validasi <ArrowRight size={14} weight="bold" color="white" />
        </Link>
      </div>

      {err && <div className="rounded-[12px] bg-red-50 border-2 border-red-200 text-red-900 px-4 py-3 text-[13px] font-bold">{err}</div>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat icon={ClipboardText} tone="bg-spark border-spark-dark text-white" value={s.menunggu} label="Menunggu validasi" sub={data?.antreanTertua ? `Tertua ${umur(data.antreanTertua)}` : 'Antrean kosong'} />
        <Stat icon={CheckCircle} tone="bg-eager border-eager-dark text-white" value={s.disetujui} label="Disetujui" sub="Masuk skor" />
        <Stat icon={XCircle} tone="bg-zinc-50 border-zinc-200 text-pencil" value={s.ditolak} label="Ditolak" sub="Menunggu revisi operator" />
        <Stat icon={Trash} tone="bg-ink border-black text-white" value={data?.pendingHapus} label="Permintaan hapus" sub="Menunggu keputusan" />
      </div>

      <div className="grid lg:grid-cols-[1.3fr_0.7fr] gap-4">
        <div className="rounded-[16px] border-2 border-zinc-200 bg-white overflow-hidden shadow-card">
          <div className="px-5 h-12 flex items-center justify-between border-b-2 border-zinc-100 bg-zinc-50/60">
            <h2 className="font-display font-black text-[14px] text-charcoal flex items-center gap-2">
              <Clock size={16} weight="regular" color="#777777" /> Antrean terbanyak
            </h2>
            <Link to="/pengawas/validasi" className="text-[11px] font-black text-spark hover:underline">Lihat antrian →</Link>
          </div>
          <div className="divide-y divide-zinc-100">
            {(data?.antreanTerbanyak || []).length === 0 ? (
              <div className="px-5 py-6 text-center text-[12px] font-bold text-faded">Tidak ada capaian menunggu validasi.</div>
            ) : data.antreanTerbanyak.map((m) => (
              <div key={m.id} className="flex items-center justify-between px-5 py-3">
                <div className="min-w-0">
                  <div className="text-[13px] font-black text-charcoal truncate">{m.namaMadrasah}</div>
                  <div className="text-[11px] font-bold text-pencil">{kelompokLabel(m.kelompok)}</div>
                </div>
                <span className="inline-flex h-6 px-2 rounded-full bg-spark text-white text-[11px] font-black items-center">{m.menunggu} menunggu</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-[16px] border-2 border-zinc-200 bg-white p-5 shadow-card">
            <h3 className="font-display font-black text-[14px] text-charcoal flex items-center gap-2">
              <Buildings size={16} weight="regular" color="#777777" /> Madrasah binaan
            </h3>
            <div className="font-display font-black text-[28px] leading-none text-charcoal mt-3">{data?.jumlahBinaan ?? '—'}</div>
            <div className="mt-3 flex gap-2">
              <Link to="/pengawas/binaan" className="flex-1 h-9 rounded-full bg-white border-2 border-zinc-200 flex items-center justify-center text-[12px] font-black hover:border-charcoal">Daftar binaan</Link>
              <Link to="/pengawas/belum-aktif" className="flex-1 h-9 rounded-full bg-white border-2 border-zinc-200 flex items-center justify-center text-[12px] font-black hover:border-charcoal">Belum aktif</Link>
            </div>
          </div>
          <div className="rounded-[16px] border-2 border-zinc-200 bg-white p-5 shadow-card">
            <h3 className="font-display font-black text-[14px] text-charcoal flex items-center gap-2">
              <Calendar size={16} weight="regular" color="#777777" /> Periode saat ini
            </h3>
            <div className="mt-3 rounded-[12px] bg-story border-2 border-[#b8eb8a] p-3">
              <div className="text-[15px] font-black text-charcoal">{p?.namaPeriode || '—'}</div>
              <div className="text-[11px] font-bold text-pencil">
                {p ? `Cut-off ${new Date(p.tanggalCutoff).toLocaleDateString('id-ID')}` : 'Belum ada periode aktif'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
