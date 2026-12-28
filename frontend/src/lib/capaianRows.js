/**
 * Normalisasi baris SubmissionItem dari API → bentuk baris UI operator.
 * Dipakai bersama oleh Input Capaian dan Riwayat Submission.
 */

import { INDIKATORS, INDIKATOR_FIELDS } from '../constants/indikator';
import { apiFetch } from './api';

const TINGKAT_LABEL = { kecamatan: 'Kecamatan', kabupaten: 'Kabupaten', provinsi: 'Provinsi', nasional: 'Nasional', internasional: 'Internasional' };
const JENJANG_LABEL = { s1: 'S1', s2: 'S2', s3: 'S3' };
const STATUS_PEGAWAI_LABEL = { asn: 'ASN', non_asn: 'non-ASN' };

/** Persen ratio p/s (0 dari 0 = 0%), satu desimal tanpa ".0". */
export function ratioPct(p, s) {
  return (s > 0 ? (p / s) * 100 : 0).toFixed(1).replace(/\.0$/, '');
}

/** Ringkasan dinamis per baris untuk kolom "Kegiatan" (field berbeda per indikator). */
export function rowSummary(r) {
  const parts = [];
  if (r.namaKegiatan) parts.push(r.namaKegiatan);
  if (r.institusi) parts.push(r.institusi);
  if (r.namaPeserta) parts.push(r.namaPeserta);
  if (r.statusPegawai) parts.push(STATUS_PEGAWAI_LABEL[r.statusPegawai] || r.statusPegawai);
  if (r.tingkatWilayah) parts.push(TINGKAT_LABEL[r.tingkatWilayah] || r.tingkatWilayah);
  if (r.jp != null && r.jp !== '') parts.push(`${r.jp} JP`);
  if (r.akreditasi) parts.push('Akreditasi A');
  if (r.jenjangPendidikan) parts.push(JENJANG_LABEL[r.jenjangPendidikan] || r.jenjangPendidikan);
  if (r.jumlah != null && r.jumlah !== '') parts.push(`Jumlah Pendidik dan Tenaga Kependidikan Lulus Jenjang Lanjutan: ${r.jumlah}`);
  if (r.pembilang != null && r.penyebut != null && r.pembilang !== '' && r.penyebut !== '') {
    const p = Number(r.pembilang);
    const s = Number(r.penyebut);
    parts.push(`${p} dari ${s} = ${ratioPct(p, s)}%`);
  }
  return parts;
}

export function normalizeApiRows(apiData) {
  const arr = Array.isArray(apiData) ? apiData : (apiData?.data || apiData?.items || []);
  return arr.map((r, i) => ({
    id: r.id,
    indikatorId: r.indikator?.id ?? r.indikatorId ?? null,
    indikatorKode: r.indikator?.slug || r.indikatorKode || r.indikatorId || 'diklat',
    indikatorNama: r.indikator?.nama || r.indikatorNama || r.indikatorKode || '-',
    // field dinamis schema — dipakai ulang oleh form edit
    namaKegiatan: r.namaKegiatan || '',
    institusi: r.institusi || '',
    namaPeserta: r.namaPeserta || '',
    statusPegawai: r.statusPegawai || '',
    tingkatWilayah: r.tingkatWilayah || '',
    jenjangPendidikan: r.jenjangPendidikan || '',
    jumlah: r.jumlah ?? '',
    jp: r.jp ?? '',
    akreditasi: !!r.akreditasi,
    pembilang: r.pembilang ?? '',
    penyebut: r.penyebut ?? '',
    linkBukti: r.linkBukti || '',
    catatan: r.catatan || '',
    summary: rowSummary(r),
    status: r.status ? (r.status.charAt(0).toUpperCase() + r.status.slice(1)) : 'Draft',
    alasan: r.alasanPenolakan || r.alasan || null,
    updatedAt: r.updatedAt || r.createdAt || new Date().toISOString(),
    // permintaan hapus terbaru ({status: menunggu|disetujui|ditolak, alasan, alasanAdmin}) atau null
    hapusReq: r.deleteRequests?.[0] || null,
    _idx: i + 1,
    _error: {},
    _raw: r,
  }));
}

/** Status yang masih boleh diubah/dikirim operator. */
export const isEditable = (r) => r.status === 'Draft' || r.status === 'Ditolak';

/**
 * Error validasi server (`err.data.fields` = [{field, message}]) → map error per key form.
 * pembilang/penyebut digabung ke key 'ratio' (satu input ratio di form).
 */
export function serverFieldErrors(err) {
  const out = {};
  for (const f of err?.data?.fields || []) {
    const key = f.field === 'pembilang' || f.field === 'penyebut' ? 'ratio' : f.field;
    if (key && !out[key]) out[key] = f.message;
  }
  return out;
}

const noFor = (kode) => { const i = INDIKATORS.findIndex((x) => x.kode === kode); return i < 0 ? '' : String(i + 1).padStart(2, '0'); };

/** normalizeApiRows + dekorasi tampilan tabel (chip indikator bernomor, subjudul rasio). Dipakai Input Capaian & Arsip. */
export function normalizeCapaianRows(apiData) {
  return normalizeApiRows(apiData).map((r) => ({
    ...r,
    indikatorShort: INDIKATORS.find((i) => i.kode === r.indikatorKode)?.short || r.indikatorNama,
    indikatorNo: noFor(r.indikatorKode),
    subjudul: INDIKATOR_FIELDS[r.indikatorKode]?.find((f) => f.type === 'ratio')?.label,
  }));
}

/** Unduh file xlsx/pdf arsip satu periode dari server; simpan lewat tautan sementara. */
export async function unduhArsip(periode, format) {
  const blob = await apiFetch(`/api/operator/arsip/export?periodeId=${periode.id}&format=${format}`, { auth: true, as: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: `capaian-${periode.namaPeriode.replace(/[^\w-]+/g, '-')}.${format}` });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
