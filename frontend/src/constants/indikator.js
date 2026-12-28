/**
 * Konstanta 10 Indikator Mutu — PRD Section 11 (bukan mock)
 * Dipakai sebagai skeleton mapping di UI; nilai skor riil dari backend.
 *
 * Revisi 2026-09-14 (spesifikasi baru user): nama indikator + label field + basis bukti TKA,
 * istilah "Murid" diseragamkan, dan penyebut ratio 0 diizinkan (0 dari 0 = 0%).
 * Slug/kode/tipeFormula TIDAK berubah — kontrak API & skor tetap sama.
 */
export const INDIKATORS = [
  { kode: 'diklat', nama: 'Diklat Pendidik dan Tenaga Kependidikan', short: 'Diklat' },
  { kode: 'penghargaan_individu', nama: 'Penghargaan Individu Pendidik dan Tenaga Kependidikan', short: 'Pengh. Individu' },
  { kode: 'penghargaan_institusi', nama: 'Penghargaan Institusi', short: 'Pengh. Institusi' },
  { kode: 'prestasi_siswa', nama: 'Prestasi Siswa', short: 'Prestasi Siswa' },
  { kode: 'lulus_jenjang_lanjutan', nama: 'Jumlah Pendidik dan Tenaga Kependidikan Lulus Jenjang Lanjutan', short: 'Lulus Jenjang' },
  { kode: 'rapor_rata_rata', nama: 'Nilai Rata-rata Murid > 85', short: 'Nilai > 85' },
  { kode: 'siswa_lanjutan_unggulan', nama: 'Murid Lanjutan Unggulan Terakreditasi A', short: 'Lanjutan Unggulan A' },
  { kode: 'giat_inovatif', nama: 'Giat Inovatif dalam Pengembangan Mutu Madrasah', short: 'Giat Inovatif' },
  { kode: 'rasio_penerimaan', nama: 'Rasio Penerimaan Murid Baru', short: 'Rasio' },
  { kode: 'guru_bersertifikasi', nama: 'Jumlah Guru Bersertifikasi', short: 'Sertifikasi' },
];

export const KELOMPOKS = ['RA', 'MI', 'MTs', 'MA'];

export const kelompokLabel = (value) => value === 'MTs' ? 'MTS' : value;

export const JENJANG_OPTIONS = KELOMPOKS.map((value) => ({
  value,
  label: `${kelompokLabel(value)} — ${{ RA: 'Raudhatul Athfal', MI: 'Madrasah Ibtidaiyah', MTs: 'Madrasah Tsanawiyah', MA: 'Madrasah Aliyah' }[value]}`,
}));

export function normalizeKelompok(value) {
  if (typeof value !== 'string') return null;
  const match = /^(RA|MI|MTS|MA)(?:\s+(?:Negeri|Swasta))?$/i.exec(value.trim());
  return match ? KELOMPOKS.find((k) => k.toUpperCase() === match[1].toUpperCase()) : null;
}

/**
 * INDIKATOR_FIELDS — konfigurasi field dinamis per indikator (PRD §11).
 * key = nama field persis di schema SubmissionItem (backend/prisma/schema.prisma).
 * Nilai select memakai enum schema lowercase (tingkatWilayah, jenjangPendidikan, statusPegawai).
 * type: text | textarea | number | select | ratio
 */
const STATUS_PEGAWAI_OPTIONS = [
  { value: 'asn', label: 'ASN' },
  { value: 'non_asn', label: 'non-ASN' },
];

export const TINGKAT_WILAYAH_OPTIONS = [
  { value: 'kecamatan', label: 'Kecamatan' },
  { value: 'kabupaten', label: 'Kabupaten' },
  { value: 'provinsi', label: 'Provinsi' },
  { value: 'nasional', label: 'Nasional' },
  { value: 'internasional', label: 'Internasional' },
];

export const JENJANG_PENDIDIKAN_OPTIONS = [
  { value: 's1', label: 'S1' },
  { value: 's2', label: 'S2' },
  { value: 's3', label: 'S3' },
];

/** Teks kewajiban bukti tahun berjalan (dipakai form operator & halaman publik). */
export const BUKTI_TAHUN_BERJALAN = 'Wajib bukti tahun berjalan';

const F_NAMA_KEGIATAN = (label, placeholder) => ({ key: 'namaKegiatan', label, type: 'text', required: true, placeholder });
const F_INSTITUSI = (label = 'Nama Institusi Penerbit/Penyelenggara') => ({ key: 'institusi', label, type: 'text', required: true, placeholder: 'Contoh: Balai Diklat Keagamaan Surabaya' });
const F_LINK_BUKTI = { key: 'linkBukti', label: 'Link Bukti Fisik', type: 'text', required: true, placeholder: 'https://drive.google.com/...', help: `${BUKTI_TAHUN_BERJALAN} & akses publik (Anyone with link)` };
/** Field link bukti dengan contoh dokumen fisik per indikator (rapat Pengawas 18-12-2026). */
const F_BUKTI = (contoh) => ({ ...F_LINK_BUKTI, help: `${contoh} — ${F_LINK_BUKTI.help}` });
const BUKTI_PENGHARGAAN = 'Sertifikat, surat keterangan, piagam, atau foto trofi/medali';
const F_TINGKAT = { key: 'tingkatWilayah', label: 'Tingkat Wilayah Prestasi', type: 'select', required: true, options: TINGKAT_WILAYAH_OPTIONS, placeholder: 'Pilih tingkat wilayah' };
const F_CATATAN = { key: 'catatan', label: 'Catatan Tambahan', type: 'textarea', required: false, placeholder: 'Catatan...' };

export const INDIKATOR_FIELDS = {
  guru_bersertifikasi: [
    {
      key: 'ratio',
      label: 'Jumlah guru bersertifikasi dari jumlah total guru',
      type: 'ratio',
      required: true,
      pembilangLabel: 'Jumlah guru bersertifikasi',
      penyebutLabel: 'Jumlah total guru',
      help: 'Guru aktif pemilik sertifikat pendidik dari seluruh guru aktif ASN dan non-ASN. Dihitung otomatis (0 dari 0 = 0%). Jika beberapa baris, gunakan kelompok guru yang tidak tumpang tindih.',
    },
    F_BUKTI('Sertifikat pendidik'),
    F_CATATAN,
  ],
  diklat: [
    F_NAMA_KEGIATAN('Nama Diklat', 'Contoh: Diklat Kurikulum Merdeka Angkatan 3'),
    F_INSTITUSI('Nama Institusi Penyelenggara Diklat'),
    { key: 'namaPeserta', label: 'Nama ASN/non-ASN Pelaksana Diklat', type: 'text', required: true, placeholder: 'Nama lengkap pelaksana' },
    { key: 'statusPegawai', label: 'Status Pegawai', type: 'select', required: true, options: STATUS_PEGAWAI_OPTIONS, placeholder: 'Pilih status pegawai' },
    { key: 'jp', label: 'Total JP', type: 'number', required: true, min: 20, placeholder: 'Contoh: 32', help: 'Minimal 20 JP. Boleh gabungan webinar: jumlahkan JP-nya.' },
    F_BUKTI('Sertifikat diklat (gabungan: satu folder berisi semua)'),
    F_CATATAN,
  ],
  penghargaan_individu: [
    { ...F_NAMA_KEGIATAN('Nama Penghargaan', 'Contoh: Guru Berprestasi Kab. Pasuruan'), help: 'Penghargaan harus di bidang pendidikan' },
    F_INSTITUSI('Nama Institusi Penyelenggara Penghargaan'),
    { key: 'namaPeserta', label: 'Nama ASN/non-ASN Penerima Penghargaan', type: 'text', required: true, placeholder: 'Nama lengkap penerima' },
    { key: 'statusPegawai', label: 'Status Pegawai', type: 'select', required: true, options: STATUS_PEGAWAI_OPTIONS, placeholder: 'Pilih status pegawai' },
    F_TINGKAT,
    F_BUKTI(`${BUKTI_PENGHARGAAN} bersama yang bersangkutan`),
    F_CATATAN,
  ],
  penghargaan_institusi: [
    F_NAMA_KEGIATAN('Nama Penghargaan', 'Contoh: Madrasah Adiwiyata Tingkat Provinsi'),
    F_INSTITUSI('Institusi Penerbit Penghargaan'),
    { key: 'akreditasi', label: 'Ini akreditasi madrasah (minimal A)', type: 'checkbox', help: 'Masih berlaku pada tahun berjalan, satu kali per periode, dinilai tingkat Nasional.' },
    F_TINGKAT,
    F_BUKTI(BUKTI_PENGHARGAAN),
    F_CATATAN,
  ],
  prestasi_siswa: [
    { ...F_NAMA_KEGIATAN('Nama Penghargaan atau Prestasi', 'Contoh: Juara 1 Olimpiade Matematika'), help: 'Akademik atau non-akademik, hasil binaan lembaga' },
    F_INSTITUSI('Nama Institusi Penerbit Penghargaan'),
    { key: 'namaPeserta', label: 'Nama Murid', type: 'text', required: true, placeholder: 'Nama lengkap murid' },
    F_TINGKAT,
    F_BUKTI(`${BUKTI_PENGHARGAAN} bersama murid`),
    F_CATATAN,
  ],
  lulus_jenjang_lanjutan: [
    { key: 'jenjangPendidikan', label: 'Jenjang Pendidikan', type: 'select', required: true, options: JENJANG_PENDIDIKAN_OPTIONS, placeholder: 'Pilih jenjang (S1/S2/S3)' },
    { key: 'jumlah', label: 'Jumlah Pendidik dan Tenaga Kependidikan Lulus Jenjang Lanjutan', type: 'number', required: true, min: 1, placeholder: 'Contoh: 2', help: 'Integer lebih dari 0. Hanya jenjang di bidang pendidikan.' },
    F_BUKTI('Ijazah dan transkrip nilai'),
    F_CATATAN,
  ],
  rapor_rata_rata: [
    {
      key: 'ratio',
      label: 'Hasil TKA Murid > 85',
      type: 'ratio',
      required: true,
      pembilangLabel: 'Murid > 85',
      penyebutLabel: 'Total murid',
      help: 'Format X dari Y = Z% — dihitung otomatis (0 dari 0 = 0%)',
    },
    F_BUKTI('Dokumen resmi hasil TKA'),
    F_CATATAN,
  ],
  siswa_lanjutan_unggulan: [
    F_NAMA_KEGIATAN('Nama Universitas atau Sekolah Unggulan', 'Contoh: Universitas Airlangga'),
    { key: 'namaPeserta', label: 'Nama Murid', type: 'text', required: true, placeholder: 'Nama lengkap murid', help: 'Bukti kelulusan tahun berjalan' },
    { ...F_LINK_BUKTI, label: 'Link bukti kelulusan dan akreditasi A', help: 'Wajib satu tautan publik (Anyone with link) berisi bukti kelulusan tahun berjalan dan bukti akreditasi A universitas atau sekolah tujuan (institusi, bukan program studi). Kedua bukti diperiksa admin.' },
    F_CATATAN,
  ],
  giat_inovatif: [
    { ...F_NAMA_KEGIATAN('Nama Giat Inovatif', 'Contoh: Gerakan Literasi Digital Madrasah'), help: 'Lampirkan proposal program unggulan dan dokumentasi (bukti tahun berjalan)' },
    F_BUKTI('Proposal program unggulan dan dokumentasi kegiatan'),
    F_CATATAN,
  ],
  rasio_penerimaan: [
    {
      key: 'ratio',
      label: 'Murid diterima dari jumlah pendaftar tahun berjalan',
      type: 'ratio',
      required: true,
      pembilangLabel: 'Murid diterima',
      penyebutLabel: 'Jumlah pendaftar',
      help: 'Format X dari Y = Z% — dihitung otomatis (0 dari 0 = 0%)',
    },
    F_BUKTI('Rekapitulasi pendaftar dan SK penetapan siswa baru'),
    F_CATATAN,
  ],
};

/** Cermin JENJANG_DIIZINKAN di backend/src/services/submissionService.js. */
const JENJANG_DIIZINKAN = {
  rapor_rata_rata: ['MI', 'MTs', 'MA'],
  siswa_lanjutan_unggulan: ['MA'],
};

/** Jenjang belum diketahui → jangan sembunyikan apa pun (server tetap memvalidasi). */
export function bolehDiisi(kode, jenjang) {
  const k = normalizeKelompok(jenjang);
  return !k || !JENJANG_DIIZINKAN[kode] || JENJANG_DIIZINKAN[kode].includes(k);
}

/** Nomor tetap indikator (01–10), tidak bergeser saat sebagian disembunyikan. */
export function nomorIndikator(kode) {
  const i = INDIKATORS.findIndex((x) => x.kode === kode);
  return i < 0 ? '' : String(i + 1).padStart(2, '0');
}

/** Field keys yang boleh dikirim ke API per indikator (whitelist payload). */
export function fieldKeysFor(kode) {
  const fields = INDIKATOR_FIELDS[kode] || [];
  const keys = new Set();
  for (const f of fields) {
    if (f.type === 'ratio') {
      keys.add('pembilang');
      keys.add('penyebut');
    } else {
      keys.add(f.key);
    }
  }
  return keys;
}

/** Baris kosong sesuai config — hanya berisi key yang relevan untuk indikator tsb. */
export function emptyRowFor(kode) {
  const row = {};
  for (const f of INDIKATOR_FIELDS[kode] || []) {
    if (f.type === 'ratio') {
      row.pembilang = '';
      row.penyebut = '';
    } else if (f.type === 'checkbox') {
      row[f.key] = false;
    } else if (f.type === 'number') {
      row[f.key] = '';
    } else {
      row[f.key] = '';
    }
  }
  return row;
}

/**
 * Validasi baris capaian (client-side, rule config-driven) → object error per key (kosong jika valid).
 *
 * @param {string} kode  slug indikator
 * @param {object} row   baris yang sedang diedit
 * @param {object} [opts]
 * @param {'submit'|'draft'} [opts.mode='submit'] — 'draft' hanya memeriksa
 *   field yang sudah diisi (bentuk/tipe), tidak mewajibkan kolom kosong.
 *   Backend punya aturan yang sama: validateItem(kode, payload, mode) —
 *   'draft' meloloskan field kosong, 'submit' mewajibkannya. Tanpa mode ini,
 *   UI memblokir Simpan Draft lebih dulu dan fitur draft tidak pernah
 *   sampai ke server.
 */
export function validateRow(kode, row, { mode = 'submit' } = {}) {
  const isSubmit = mode === 'submit';
  const errors = {};
  for (const f of INDIKATOR_FIELDS[kode] || []) {
    if (f.type === 'ratio') {
      const p = Number(row.pembilang);
      const s = Number(row.penyebut);
      if (!isSubmit && (row.pembilang === '' || row.penyebut === '')) {
        continue; // draft: ratio kosong tidak dihitung
      }
      if (row.pembilang === '' || row.penyebut === '' || !Number.isFinite(p) || !Number.isFinite(s)) {
        errors.ratio = 'Pembilang dan penyebut wajib diisi angka.';
      } else if (!Number.isInteger(p) || !Number.isInteger(s)) {
        errors.ratio = 'Harus bilangan bulat.';
      } else if (p < 0 || s < 0) {
        errors.ratio = 'Angka tidak boleh negatif.';
      } else if (p > 1000000 || s > 1000000) {
        errors.ratio = 'Angka maksimal 1000000.';
      } else if (s === 0 && p > 0) {
        errors.ratio = 'Jika penyebut 0, pembilang harus 0.';
      } else if (p > s) {
        errors.ratio = 'Pembilang tidak boleh melebihi penyebut.';
      }
      continue;
    }
    if (f.type === 'checkbox') continue;
    const v = String(row[f.key] ?? '').trim();
    if (!v) {
      if (f.required && isSubmit) errors[f.key] = `${f.label} wajib diisi.`;
      continue; // draft: kolom kosong dilewati, tidak jadi error
    }
    if (f.key === 'linkBukti' && v && !/^https?:\/\//i.test(v)) {
      errors[f.key] = 'Link bukti harus URL http(s).';
      continue;
    }
    if (f.type === 'number') {
      const n = Number(v);
      if (!Number.isInteger(n) || n < (f.min ?? 1)) {
        errors[f.key] = `${f.label} harus integer minimal ${f.min ?? 1}.`;
      } else if (n > 10000) {
        errors[f.key] = `${f.label} maksimal 10000.`;
      }
    }
  }
  return errors;
}

/** Bangun payload API (field schema saja, enum lowercase) dari row state UI. */
export function buildPayload(kode, row) {
  const allowed = fieldKeysFor(kode);
  const payload = {};
  for (const key of allowed) {
    let v = row[key];
    if (key === 'jumlah') {
      v = v === '' ? undefined : Number(v);
      if (v !== undefined) payload[key] = v;
      continue;
    }
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      payload[key] = typeof v === 'string' ? v.trim() : v;
    }
  }
  return payload;
}

export default INDIKATORS;

/** Acuan bersama operator (saat mengisi) dan penilai (saat validasi). Sumber: docs/plan-kriteria-indikator.md. */
const BUKTI_FOTO = 'Sertifikat, surat keterangan, piagam, foto trofi/medali';
export const KRITERIA = {
  diklat: {
    deskripsi: 'Diklat yang diikuti pendidik atau tenaga kependidikan pada tahun berjalan, minimal 20 JP; boleh gabungan webinar yang jumlahnya minimal 20 JP; satu pengajuan dihitung satu capaian.',
    dokumen: 'Sertifikat diklat (gabungan: satu folder).',
    verifikasi: 'Cocokkan total JP dengan sertifikat.',
  },
  penghargaan_individu: {
    deskripsi: 'Penghargaan di bidang pendidikan yang diterima pendidik atau tenaga kependidikan pada tahun berjalan, dinilai menurut tingkat wilayahnya.',
    dokumen: `${BUKTI_FOTO} bersama yang bersangkutan.`,
    verifikasi: 'Cocokkan tingkat wilayah dengan bukti.',
  },
  penghargaan_institusi: {
    deskripsi: 'Penghargaan yang diterima madrasah sebagai lembaga pada tahun berjalan, tanpa batasan bidang; akreditasi minimal A yang masih berlaku boleh diajukan satu kali per periode.',
    dokumen: `${BUKTI_FOTO}.`,
    verifikasi: 'Akreditasi: masih berlaku, dinilai tingkat Nasional, satu kali.',
  },
  prestasi_siswa: {
    deskripsi: 'Prestasi akademik atau non-akademik murid pada tahun berjalan yang merupakan hasil binaan lembaga, dinilai menurut tingkat wilayahnya.',
    dokumen: `${BUKTI_FOTO} bersama murid.`,
    verifikasi: 'Cocokkan nama murid dan tingkat wilayah.',
  },
  lulus_jenjang_lanjutan: {
    deskripsi: 'Pendidik dan tenaga kependidikan yang lulus jenjang S1, S2, atau S3 di bidang pendidikan pada tahun berjalan; dihitung per orang.',
    dokumen: 'Ijazah dan transkrip nilai.',
    verifikasi: 'Cocokkan jenjang dan jumlah orang.',
  },
  rapor_rata_rata: {
    deskripsi: 'Perbandingan murid dengan nilai TKA di atas 85 terhadap total murid peserta TKA tahun berjalan; RA tidak mengisi.',
    dokumen: 'Dokumen Resmi hasil TKA.',
    verifikasi: 'Cocokkan jumlah murid di atas 85 dan total murid.',
  },
  siswa_lanjutan_unggulan: {
    deskripsi: 'Murid yang diterima di universitas atau sekolah unggulan terakreditasi A (institusi, bukan program studi) pada tahun berjalan; hanya MA; satu murid dihitung satu capaian.',
    dokumen: 'Sertifikat akreditasi lembaga tujuan, pengumuman penerimaan, daftar bukti lulus seleksi.',
    verifikasi: 'Pastikan tujuan terakreditasi A.',
  },
  giat_inovatif: {
    deskripsi: 'Program unggulan madrasah untuk meningkatkan mutu, sudah dilaksanakan pada tahun berjalan, dibuktikan proposal dan dokumentasi; satu program dihitung satu capaian.',
    dokumen: 'Proposal program unggulan dan dokumentasi kegiatan.',
    verifikasi: 'Pastikan ada proposal dan dokumentasi.',
  },
  rasio_penerimaan: {
    deskripsi: 'Jumlah murid baru yang diterima dibanding jumlah pendaftar tahun pelajaran berjalan, sesuai rekapitulasi pendaftar dan SK penetapan.',
    dokumen: 'Rekapitulasi pendaftar dan SK penetapan siswa baru.',
    verifikasi: 'Cocokkan angka dengan rekapitulasi dan SK.',
  },
  guru_bersertifikasi: {
    deskripsi: 'Guru aktif yang memiliki sertifikat pendidik dibanding seluruh guru aktif ASN dan non-ASN pada tahun berjalan; satu guru dihitung satu kali.',
    dokumen: 'Sertifikat pendidik.',
    verifikasi: 'Cocokkan jumlah sertifikat dan total guru.',
  },
};

/** Kalimat peraturan penilaian dari bobot periode; angka tidak ditulis tetap. */
export function teksPoin(bobot) {
  const tipe = bobot?.tipeFormula;
  const daftar = (obj, opsi) => opsi.filter((o) => obj?.[o.value] != null).map((o) => `${o.value.charAt(0).toUpperCase()}${o.value.slice(1)} ${obj[o.value]}`).join(', ');
  let teks = '';
  if (bobot) {
    if (tipe === 'per_tingkat_wilayah') teks = daftar(bobot.bobotTingkatWilayah, TINGKAT_WILAYAH_OPTIONS);
    else if (tipe === 'per_jenjang') { const t = daftar(bobot.bobotJenjang, JENJANG_PENDIDIKAN_OPTIONS); teks = t && `${t} poin per orang`; }
    else if (bobot.nilaiBobot != null) teks = tipe === 'persentase' ? `Persentase × ${bobot.nilaiBobot}` : `${bobot.nilaiBobot} poin per capaian`;
  }
  return teks || 'Bobot periode belum tersedia.';
}
