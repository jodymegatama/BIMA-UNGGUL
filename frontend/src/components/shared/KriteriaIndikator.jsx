import { useEffect, useState } from 'react';
import { apiFetch } from '../../lib/api';
import { KRITERIA, teksPoin } from '../../constants/indikator';

/** Panel acuan penilaian satu indikator — sama untuk operator dan penilai. */
export default function KriteriaIndikator({ kode, apiBase }) {
  const [bobot, setBobot] = useState(null);
  useEffect(() => {
    let batal = false;
    // gagal ambil bobot → panel tetap tampil, hanya poinnya yang kosong
    Promise.resolve(apiFetch(`${apiBase}/kriteria-bobot`))
      .then((res) => { if (!batal) setBobot(res?.data ?? []); })
      .catch(() => { if (!batal) setBobot([]); });
    return () => { batal = true; };
  }, [apiBase]);

  const k = KRITERIA[kode];
  if (!k) return null;
  const baris = [
    ['Deskripsi / ketentuan', k.deskripsi],
    ['Contoh dokumen fisik', k.dokumen],
    ['Peraturan penilaian', bobot ? teksPoin(bobot.find((b) => b.slug === kode)) : 'Memuat…'],
    ['Catatan verifikasi', k.verifikasi],
  ];

  return (
    <details open className="rounded-[14px] border-2 border-zinc-100 bg-zinc-50 px-4 py-3">
      <summary className="cursor-pointer text-[11px] font-black uppercase tracking-wide text-faded">Kriteria indikator</summary>
      <dl className="mt-2 space-y-2">
        {baris.map(([label, isi]) => (
          <div key={label}>
            <dt className="text-[11px] font-black text-charcoal">{label}</dt>
            <dd className="text-[12px] leading-snug font-medium text-pencil">{isi}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-[11px] font-bold text-faded">Bukti harus dari tahun berjalan dan tautannya dapat dibuka publik.</p>
    </details>
  );
}
