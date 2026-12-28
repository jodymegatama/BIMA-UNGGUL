# Plan: Informasi kriteria per indikator (Operator dan Pengawas)

Status: diterapkan (belum dirilis).
Sumber: Catatan Rapat Sosialisasi Pengawas, 18 Desember 2026, bagian C dan D.

## Tujuan

Operator melihat ketentuan saat mengisi capaian, dan pengawas melihat ketentuan yang sama saat memvalidasi, sehingga keduanya memakai satu acuan.

## Tampilan

Satu panel "Kriteria indikator" berisi empat bagian: **Deskripsi / ketentuan**, **Contoh dokumen fisik**, **Peraturan penilaian**, dan **Catatan verifikasi**.

| Tempat | Letak | Keadaan awal |
|---|---|---|
| Operator, form Tambah/Edit Capaian | Di bawah pilihan indikator | Terbuka |
| Pengawas dan Admin, panel validasi | Di atas detail capaian | Terbuka |

## Perubahan

1. `frontend/src/constants/indikator.js`: tambah `KRITERIA` per indikator (satu sumber untuk kedua layar).
2. `frontend/src/components/shared/KriteriaIndikator.jsx`: panel baru.
3. `CapaianFormModal.jsx` dan `ValidasiDrawer.jsx`: memasang panel.
4. Poin penilaian diambil dari bobot periode aktif, bukan ditulis tetap, supaya tidak berbeda bila admin mengubah bobot. Operator dan pengawas belum punya akses baca bobot, jadi perlu satu endpoint baca.
5. Test: setiap indikator punya kriteria; panel tampil di form dan di panel validasi.

## Draf isi

| No | Indikator | Deskripsi / ketentuan | Contoh dokumen fisik | Peraturan penilaian | Catatan verifikasi |
|---|---|---|---|---|---|
| 01 | Diklat | Diklat yang diikuti pendidik atau tenaga kependidikan pada tahun berjalan, minimal 20 JP; boleh gabungan webinar yang jumlahnya minimal 20 JP; satu pengajuan dihitung satu capaian | Sertifikat diklat (gabungan: satu folder) | 10 poin per capaian | Cocokkan total JP dengan sertifikat |
| 02 | Penghargaan Individu | Penghargaan di bidang pendidikan yang diterima pendidik atau tenaga kependidikan pada tahun berjalan, dinilai menurut tingkat wilayahnya | Sertifikat, surat keterangan, piagam, foto trofi/medali bersama yang bersangkutan | Kecamatan 5, Kabupaten 10, Provinsi 15, Nasional 20, Internasional 25 | Cocokkan tingkat wilayah dengan bukti |
| 03 | Penghargaan Institusi | Penghargaan yang diterima madrasah sebagai lembaga pada tahun berjalan, tanpa batasan bidang; akreditasi minimal A yang masih berlaku boleh diajukan satu kali per periode | Sertifikat, surat keterangan, piagam, foto trofi/medali | Sama dengan 02 | Akreditasi: masih berlaku, dinilai Nasional, satu kali |
| 04 | Prestasi Siswa | Prestasi akademik atau non-akademik murid pada tahun berjalan yang merupakan hasil binaan lembaga, dinilai menurut tingkat wilayahnya | Sertifikat, surat keterangan, piagam, foto trofi/medali bersama murid | Sama dengan 02 | Cocokkan nama murid dan tingkat wilayah |
| 05 | Lulus Jenjang Lanjutan | Pendidik dan tenaga kependidikan yang lulus jenjang S1, S2, atau S3 di bidang pendidikan pada tahun berjalan; dihitung per orang | Ijazah dan transkrip nilai | S1 10, S2 20, S3 30 poin per orang | Cocokkan jenjang dan jumlah orang |
| 06 | Nilai Rata-rata Murid > 85 | Perbandingan murid dengan nilai TKA di atas 85 terhadap total murid peserta TKA tahun berjalan; RA tidak mengisi | Dokumen Resmi hasil TKA | Persentase × 100 | Cocokkan jumlah murid di atas 85 dan total murid |
| 07 | Murid Lanjutan Unggulan | Murid yang diterima di universitas atau sekolah unggulan terakreditasi A (institusi, bukan program studi) pada tahun berjalan; hanya MA; satu murid dihitung satu capaian | Sertifikat akreditasi lembaga tujuan, pengumuman penerimaan, daftar bukti lulus seleksi | 10 poin per capaian | Tujuan terakreditasi A |
| 08 | Giat Inovatif | Program unggulan madrasah untuk meningkatkan mutu, sudah dilaksanakan pada tahun berjalan, dibuktikan proposal dan dokumentasi; satu program dihitung satu capaian | Proposal program unggulan, dokumentasi kegiatan | 10 poin per capaian | Ada proposal dan dokumentasi |
| 09 | Rasio Penerimaan Murid Baru | Jumlah murid baru yang diterima dibanding jumlah pendaftar tahun pelajaran berjalan, sesuai rekapitulasi pendaftar dan SK penetapan | Rekapitulasi pendaftar, SK penetapan siswa baru | Persentase × 10 | Cocokkan angka dengan rekapitulasi dan SK |
| 10 | Guru Bersertifikasi | Guru aktif yang memiliki sertifikat pendidik dibanding seluruh guru aktif ASN dan non-ASN pada tahun berjalan; satu guru dihitung satu kali | Sertifikat pendidik | Persentase × 50 | Cocokkan jumlah sertifikat dan total guru |

Semua bukti berasal dari tahun berjalan dan tautannya dapat dibuka publik.

Poin pada tabel mengikuti catatan rapat; di aplikasi angkanya dibaca dari bobot periode.

## Perlu dikonfirmasi

- Catatan verifikasi indikator 04, 05, 08, 09, dan 10 tidak ada di catatan rapat; teks di tabel adalah usulan.

## Di luar lingkup

Admin mengubah teks kriteria lewat menu (saat ini teks tetap di kode; perubahan memerlukan rilis).
