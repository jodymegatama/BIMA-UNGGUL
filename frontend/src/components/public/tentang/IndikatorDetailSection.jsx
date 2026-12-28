import {
  GraduationCap,
  Medal,
  Buildings,
  Trophy,
  Student,
  ChartLineUp,
  PaperPlaneTilt,
  Lightbulb,
  UsersThree,
  Calculator,
  Stack,
  Info,
} from 'phosphor-react';
import { INDIKATORS } from '../../../constants/indikator';

/**
 * IndikatorDetailSection — 10 indikator versi LENGKAP (PRD §11)
 * Reuse card style dari Home IndikatorSection, ditambah: daftar field input + cara hitung per tipe formula
 * Revisi 2026-09-14: nama/label/deskripsi mengikuti spesifikasi baru (istilah "Murid", bukti tahun berjalan,
 * basis nilai TKA untuk indikator 6). Badge tingkat/jenjang tanpa angka pengali — bobot riil per periode.
 * Revisi 2026-09-25 (SEO + info bukti): deskripsi disinkronkan dengan section beranda — menjelaskan
 * bukti wajib tahun berjalan + chip nama field lampiran persis dari spesifikasi input Operator.
 */

/** Chip nama field lampiran — satu sumber teks dengan LampiranWajib di Home IndikatorSection. */
function LampiranWajib({ fields }) {
  return (
    <div className="mt-3">
      <div className="text-[11px] font-black tracking-wide text-faded uppercase flex items-center gap-1">
        Lampiran wajib — bukti tahun berjalan
      </div>
      <ul className="mt-1.5 flex flex-wrap gap-1.5">
        {fields.map((f) => (
          <li key={f} className="text-[11px] font-bold bg-white border border-zinc-200 rounded-full px-2.5 py-1 text-charcoal">
            {f}
          </li>
        ))}
      </ul>
    </div>
  );
}

const DETAILS = [
  {
    no: '01',
    icon: GraduationCap,
    iconBg: 'bg-eager border-eager-dark shadow-sticker',
    iconColor: 'white',
    nama: 'Diklat Pendidik dan Tenaga Kependidikan',
    kode: 'diklat',
    desc: 'Bukti diklat yang dilaksanakan pada tahun berjalan wajib dilampirkan: nama diklat, nama institusi penyelenggara, nama pelaksana ASN atau non-ASN, status kepegawaian, dan total JP (minimal 20, boleh gabungan webinar).',
    fields: [
      'Nama Diklat',
      'Nama Institusi Penyelenggara Diklat',
      'Nama Pelaksana ASN/Non-ASN',
      'Status Pegawai (ASN/Non-ASN)',
      'Link Bukti Fisik (tahun berjalan)',
      'Catatan Tambahan',
    ],
    hitung: 'Jumlah Approved × Bobot',
    badge: 'per capaian x bobot',
    tone: 'Bobot dinamis',
  },
  {
    no: '02',
    icon: Medal,
    iconBg: 'bg-spark border-spark-dark shadow-sticker-blue',
    iconColor: 'white',
    nama: 'Penghargaan Individu Pendidik dan Tenaga Kependidikan',
    kode: 'penghargaan_individu',
    desc: 'Bukti penghargaan yang diterima pada tahun berjalan wajib dilampirkan: nama penghargaan, nama institusi penyelenggara, nama penerima ASN atau non-ASN, status kepegawaian, dan tingkat wilayah (kecamatan, kabupaten, provinsi, nasional, atau internasional).',
    fields: [
      'Nama Penghargaan',
      'Nama Institusi Penyelenggara Penghargaan',
      'Nama Penerima ASN/Non-ASN',
      'Status Pegawai (ASN/Non-ASN)',
      'Tingkat Wilayah',
      'Link Bukti Fisik (tahun berjalan)',
      'Catatan Tambahan',
    ],
    hitung: 'Σ (jumlah per tingkat × bobot tingkat)',
    badge: 'per tingkat x bobot',
  },
  {
    no: '03',
    icon: Buildings,
    iconBg: 'bg-white border-zinc-200',
    iconColor: '#1cb0f6',
    nama: 'Penghargaan Institusi',
    kode: 'penghargaan_institusi',
    desc: 'Bukti fisik penghargaan pada tahun berjalan wajib dilampirkan: nama penghargaan, institusi penerbit, dan tingkat wilayah prestasi — kecamatan, kabupaten, provinsi, nasional, atau internasional. Akreditasi minimal A yang masih berlaku dapat diajukan satu kali.',
    fields: [
      'Nama Penghargaan',
      'Institusi Penerbit Penghargaan',
      'Tingkat Wilayah Prestasi (Kabupaten/Provinsi/Nasional/Internasional)',
      'Link Bukti Fisik (tahun berjalan)',
      'Catatan Tambahan',
    ],
    hitung: 'Σ(Jumlah per tingkat × Bobot tingkat)',
    badges: ['Kabupaten', 'Provinsi', 'Nasional'],
    cardBg: 'bg-[#f0f9ff]',
  },
  {
    no: '04',
    icon: Trophy,
    iconBg: 'bg-[#ffb800] border-[#e6a600] shadow-[0_4px_0_0_#e6a600]',
    iconColor: 'white',
    nama: 'Prestasi Siswa',
    kode: 'prestasi_siswa',
    desc: 'Bukti prestasi yang diterima pada tahun berjalan wajib dilampirkan: nama penghargaan atau prestasi, institusi penerbit, nama murid, dan tingkat wilayah prestasi (kecamatan, kabupaten, provinsi, nasional, internasional).',
    fields: [
      'Nama Penghargaan atau Prestasi',
      'Institusi Penerbit Penghargaan',
      'Nama Murid',
      'Tingkat Wilayah Prestasi (Kab/Prov/Nas/Internasional)',
      'Link Bukti Fisik (tahun berjalan)',
      'Catatan Tambahan',
    ],
    hitung: 'Σ(Jumlah per tingkat × Bobot tingkat)',
    badge: 'per tingkat x bobot',
  },
  {
    no: '05',
    icon: Student,
    iconBg: 'bg-white border-[#b8eb8a]',
    iconColor: '#58cc02',
    nama: 'Jumlah Pendidik dan Tenaga Kependidikan Lulus Jenjang Lanjutan',
    kode: 'lulus_jenjang_lanjutan',
    desc: 'Bukti ijazah jenjang lanjutan pendidik dan tenaga kependidikan pada tahun berjalan wajib dilampirkan: jenjang pendidikan S1, S2, atau S3 beserta jumlah pendidik dan tenaga kependidikan yang lulus.',
    fields: [
      'Jenjang Pendidikan (S1/S2/S3)',
      'Jumlah Pendidik dan Tenaga Kependidikan Lulus Jenjang Lanjutan',
      'Link Bukti Fisik (tahun berjalan)',
      'Catatan Tambahan',
    ],
    hitung: 'Σ(Jumlah × Bobot per jenjang)',
    jenjang: ['S1', 'S2', 'S3'],
    cardBg: 'bg-story',
  },
  {
    no: '06',
    icon: ChartLineUp,
    iconBg: 'bg-ink border-black',
    iconColor: 'white',
    nama: 'Nilai Rata-rata Murid Lebih dari 85',
    kode: 'rapor_rata_rata',
    desc: 'Bukti hasil TKA tahun berjalan wajib dilampirkan (tidak diisi RA), berupa perhitungan murid dengan nilai lebih dari 85 terhadap total murid (format X dari Y = Z persen).',
    fields: [
      'Hasil TKA Murid > 85 (0 dari 0 = 0%)',
      'Link Bukti Fisik (tahun berjalan)',
      'Catatan Tambahan',
    ],
    hitung: 'Persentase × Bobot',
    badge: 'persentase x bobot',
  },
  {
    no: '07',
    icon: PaperPlaneTilt,
    iconBg: 'bg-[#ffe4e6] border-[#fecdd3]',
    iconColor: '#e11d48',
    nama: 'Murid Lanjutan Unggulan Terakreditasi A',
    kode: 'siswa_lanjutan_unggulan',
    desc: 'Khusus MA. Murid diterima di universitas atau sekolah unggulan tujuan yang terakreditasi A. Lampirkan satu tautan publik berisi bukti kelulusan tahun berjalan dan bukti akreditasi A institusi tujuan. Kedua bukti diperiksa admin.',
    fields: [
      'Nama Universitas atau Sekolah Unggulan',
      'Nama Murid',
      'Link bukti kelulusan dan akreditasi A',
      'Catatan Tambahan',
    ],
    hitung: 'Jumlah Approved × Bobot',
    badge: 'per capaian x bobot',
  },
  {
    no: '08',
    icon: Lightbulb,
    iconBg: 'bg-[#fef9c3] border-[#fde68a]',
    iconColor: '#ca8a04',
    nama: 'Giat Inovatif dalam Pengembangan Mutu Madrasah',
    kode: 'giat_inovatif',
    desc: 'Bukti laporan kegiatan tahun berjalan wajib dilampirkan, memuat nama giat inovatif pengembangan mutu madrasah.',
    fields: [
      'Nama Giat Inovatif',
      'Link Bukti Fisik (laporan kegiatan)',
      'Catatan Tambahan',
    ],
    hitung: 'Jumlah Approved × Bobot',
    badge: 'per giat x bobot',
  },
  {
    no: '09',
    icon: UsersThree,
    iconBg: 'bg-[#e0e7ff] border-[#c7d2fe]',
    iconColor: '#4f46e5',
    nama: 'Rasio Penerimaan Murid Baru',
    kode: 'rasio_penerimaan',
    desc: 'Bukti penerimaan murid baru tahun berjalan wajib dilampirkan: jumlah murid diterima dari total pendaftar (format X dari Y = Z persen).',
    fields: [
      'Murid diterima dari jumlah pendaftar tahun berjalan (0 dari 0 = 0%)',
      'Link Bukti Fisik (tahun berjalan)',
      'Catatan Tambahan',
    ],
    hitung: 'Persentase × Bobot',
    badge: 'persentase x bobot',
    badgeTone: 'bg-[#e0e7ff] border-[#c7d2fe] text-[#4f46e5]',
  },
  {
    no: '10',
    icon: UsersThree,
    iconBg: 'bg-[#e0e7ff] border-[#c7d2fe]',
    iconColor: '#4f46e5',
    nama: 'Jumlah Guru Bersertifikasi',
    kode: 'guru_bersertifikasi',
    desc: 'Persentase guru aktif pemilik sertifikat pendidik dari seluruh guru aktif ASN dan non-ASN. Lampirkan bukti sertifikasi dan rekap jumlah guru aktif tahun berjalan. Beberapa baris dihitung dari total pembilang dibagi total penyebut, bukan rata-rata persentase.',
    fields: ['Jumlah guru bersertifikasi', 'Jumlah total guru (0 dari 0 = 0%)', 'Link Bukti Fisik (sertifikasi dan rekap guru aktif)', 'Catatan Tambahan (opsional)'],
    hitung: '(Total guru bersertifikasi ÷ total guru) × Bobot. Contoh: 8/10 × bobot 10 = 8 poin.',
    badge: 'persentase x bobot',
    badgeTone: 'bg-[#e0e7ff] border-[#c7d2fe] text-[#4f46e5]',
  },
];

export default function IndikatorDetailSection() {
  return (
    <section className="py-10 lg:py-14 bg-transparent border-y-2 border-zinc-100">
      <div className="max-w-[1200px] mx-auto px-4 lg:px-6">
        <div className="max-w-[760px]">
          <div className="inline-flex items-center gap-2 h-7 px-3 rounded-full bg-story border-2 border-[#b8eb8a] text-[11px] font-black text-eager-dark">
            <Stack size={14} weight="fill" color="#4caf00" /> {INDIKATORS.length} Indikator Mutu — versi lengkap
          </div>
          <h2 className="font-display font-black tracking-[-0.02em] text-[28px] lg:text-[36px] leading-none text-charcoal mt-4">Apa yang dinilai & bagaimana skor dihitung</h2>
          <p className="text-[13px] leading-6 text-pencil font-medium mt-3 max-w-[68ch]">
            Daftar lengkap {INDIKATORS.length} indikator mutu madrasah beserta bukti wajib tahun berjalan yang dilampirkan Operator. Tiap baris capaian diinput
            per indikator dengan field sesuai daftar, dilengkapi link bukti fisik, dan dihitung <b>tanpa batas jumlah</b>.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-5 stagger">
          {DETAILS.map((it) => {
            const Icon = it.icon;
            return (
              <article key={it.kode} className={`group relative rounded-[16px] border-2 border-zinc-200 p-5 hover:shadow-card transition ${it.cardBg || 'bg-white'} ${it.kode === 'diklat' ? 'lg:col-span-2' : ''}`}>
                <div className="absolute top-4 right-4 w-8 h-8 rounded-full bg-story border-2 border-[#b8eb8a] flex items-center justify-center text-[11px] font-black text-eager-dark">
                  {it.no}
                </div>
                <div className={`w-11 h-11 rounded-[12px] border-2 flex items-center justify-center group-hover:rotate-3 transition ${it.iconBg}`}>
                  <Icon size={20} weight="fill" color={it.iconColor} />
                </div>
                <h3 className="font-display font-black text-[15px] text-charcoal mt-4 leading-tight pr-8">{it.nama}</h3>
                <div className="text-[11px] font-bold text-pencil mt-1 font-mono">{it.kode}</div>
                <p className="text-[12px] leading-5 text-pencil font-medium mt-2">{it.desc}</p>

                {/* field list + bukti wajib */}
                <LampiranWajib fields={it.fields} />

                {/* cara hitung */}
                <div className="mt-4 rounded-[12px] bg-white border-2 border-zinc-100 p-3">
                  <div className="text-[11px] font-black tracking-wide text-faded uppercase flex items-center gap-1">
                    <Calculator size={12} weight="regular" color="#afafaf" /> Cara hitung
                  </div>
                  <div className="text-[12px] font-black text-charcoal mt-1">{it.hitung}</div>
                  {it.badge && (
                    <span className={`mt-2 inline-flex h-6 px-2.5 rounded-full border-2 text-[11px] font-black ${it.badgeTone || 'bg-zinc-50 border-zinc-200 text-charcoal'}`}>
                      {it.badge}
                    </span>
                  )}
                  {it.badges && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {it.badges.map((b, idx) => (
                        <span key={b} className={`h-6 px-2 rounded-full border-2 text-[11px] font-black ${idx === 2 ? 'bg-eager text-white border-eager-dark' : 'bg-white border-zinc-200'}`}>
                          {b}
                        </span>
                      ))}
                    </div>
                  )}
                  {it.jenjang && (
                    <div className="mt-2 flex gap-1.5">
                      {it.jenjang.map((j, idx) => (
                        <span key={j} className={`flex-1 h-7 rounded-full border-2 flex items-center justify-center text-[11px] font-black ${idx === 2 ? 'bg-eager text-white border-eager-dark' : 'bg-white border-zinc-200'}`}>
                          {j}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-6 rounded-[12px] bg-zinc-50 border-2 border-zinc-200 p-4 flex items-start gap-2">
          <Info size={16} weight="regular" color="#1cb0f6" className="mt-0.5 shrink-0" />
          <p className="text-[12px] leading-5 font-medium text-pencil">
            <b className="text-charcoal">Catatan PRD:</b> Tidak ada skor maksimum. Semua indikator diakumulasi, lalu dijumlah menjadi total skor. Bobot memiliki histori per
            periode dan terkunci setelah finalisasi. Untuk detail bobot per periode, lihat halaman Bobot Penilaian (admin).
          </p>
        </div>
      </div>
    </section>
  );
}
