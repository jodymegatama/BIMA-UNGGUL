# Plan: Perubahan aturan dari masukan Pengawas (periode 2026/2027)

Status: sudah diimplementasikan di branch `feat/masukan-pengawas` (belum di-commit, belum dirilis).
Sumber: Catatan Rapat Sosialisasi Pengawas, 18 Desember 2026. Angka di bawah dari data produksi per 28 Desember 2026.

## Keputusan

| Topik | Keputusan |
|---|---|
| Berlaku | Periode 2026/2027 |
| Cutoff baru | 15 Januari 2027 |
| Rilis | Satu kali, target 2 Januari 2027 |
| Tingkat wilayah (indikator 2, 3, 4) | Kecamatan 5, Kabupaten 10, Provinsi 15, Nasional 20, Internasional 25 |
| Indikator 2 Penghargaan Individu | Dari per capaian menjadi per tingkat wilayah |
| Indikator 1 Diklat | Kolom total JP, minimal 20; satu capaian per orang, satu tautan folder berisi semua sertifikat |
| Indikator 1, data lama | Yang sudah disetujui tetap sah tanpa JP; yang menunggu, draft, ditolak, dan baru wajib isi JP |
| Indikator 2, data lama | Operator melengkapi tingkat, pengawas memvalidasi ulang |
| Indikator 6 | RA tidak mengisi |
| Indikator 7 | Hanya MA |
| Data yang melanggar aturan jenjang | Status ditolak beserta alasan dan notifikasi |
| Akreditasi (indikator 3) | Minimal A, masih berlaku pada 2026, tingkat dikunci Nasional, maksimal satu capaian per madrasah |

## Langkah mendesak (sebelum 31 Desember 2026)

Admin mengubah tanggal cutoff periode 2026/2027 menjadi 15 Januari 2027 pukul 23.59 WIB di aplikasi produksi. Jangan mengklik "Mulai penyelesaian validasi" sebelum itu: fase tersebut menutup input operator meskipun tanggalnya diubah.

## Perubahan

### A. Database (satu migrasi)
- `SubmissionItem.jp Int?`.
- Penanda akreditasi pada `SubmissionItem` (boolean).
- Enum `TingkatWilayah` tambah `kecamatan`.
- `Indikator` slug `penghargaan_individu`: `tipeFormula` menjadi `per_tingkat_wilayah`; isi `bobotTingkatWilayah`, kosongkan `nilaiBobot`.
- Tambahkan `kecamatan: 5` pada bobot indikator 3 dan 4.

Rumus berlaku global, bukan per periode. Saat ini hanya ada satu periode sehingga aman; perubahan rumus di periode berikutnya harus menyimpan rumus per periode lebih dulu.

### B. Backend
- `FIELD_RULES`: `jp` wajib (minimal 20) untuk diklat; `tingkatWilayah` wajib untuk penghargaan individu.
- Tolak simpan dan kirim indikator 6 untuk RA, indikator 7 untuk selain MA.
- Akreditasi: paksa tingkat Nasional dan batasi satu per madrasah per periode.
- Sesuaikan ekspor (`arsipExportService.js`, `exportService.js`) untuk kolom JP dan tingkat kecamatan.

### C. Frontend
- `constants/indikator.js`: field JP, pilihan tingkat pada indikator 2, opsi Kecamatan, penanda akreditasi.
- Sembunyikan indikator 6 dan 7 sesuai jenjang.
- Konfigurasi Bobot dan simulasi skor mengikuti lima tingkat.
- Drawer validasi pengawas menampilkan JP dan penanda akreditasi.
- Teks bantuan dan contoh bukti semua indikator sesuai catatan rapat bagian D.

### D. Penanganan data lama (skrip sekali jalan, dengan mode uji tanpa menulis)

| Data | Disetujui | Menunggu | Tindakan |
|---|---|---|---|
| Diklat tanpa JP (499 yang disetujui tidak diubah) | 0 | 338 | Ditolak: "Lengkapi total JP" |
| Penghargaan Individu tanpa tingkat | 68 | 62 | Ditolak: "Pilih tingkat wilayah" |
| Indikator 7 dari MI, MTs | 152 | 7 | Ditolak: "Hanya untuk MA" |
| Indikator 6 dari RA | 2 | 1 | Ditolak: "RA tidak mengisi" |

Total 630 capaian. Skrip mencatat riwayat validasi dan audit log, serta mengirim satu notifikasi ringkas per madrasah per alasan. Skor dan peringkat publik turun sampai capaian disetujui ulang.

### E. Popup pengumuman untuk operator madrasah
- Dipasang di `OperatorLayout`, memakai komponen `Modal` yang sudah ada.
- Muncul setelah login sampai operator menekan "Saya mengerti". Status dibaca disimpan di `localStorage` per akun, sehingga muncul lagi di perangkat lain.
- Dirilis bersama perubahan aturan, tidak sebelumnya.

Draf teks:

> **Pembaruan Sistem BIMA UNGGUL**
>
> Berdasarkan masukan Pengawas Madrasah (18 Desember 2026), aturan penilaian periode 2026/2027 diperbarui.
>
> **Batas pengisian diperpanjang sampai 15 Januari 2027 pukul 23.59 WIB.**
>
> 1. **Diklat:** isi total JP, minimal 20 JP. Boleh gabungan webinar; satukan semua sertifikat dalam satu folder. Diklat yang sudah disetujui tidak perlu diubah.
> 2. **Penghargaan Individu:** wajib memilih tingkat wilayah.
> 3. **Tingkat wilayah:** Kecamatan 5, Kabupaten 10, Provinsi 15, Nasional 20, Internasional 25 poin.
> 4. **Penghargaan Institusi:** akreditasi minimal A yang masih berlaku dapat diajukan satu kali, dinilai tingkat Nasional.
> 5. **Nilai Rata-rata Murid > 85:** tidak diisi oleh RA.
> 6. **Murid Lanjutan Unggulan:** hanya diisi oleh MA.
>
> Sebagian capaian dikembalikan dengan status **Ditolak** beserta alasannya. Lengkapi yang diminta lalu kirim ulang. Skor akan kembali setelah disetujui pengawas.
>
> Kendala: hubungi Admin Aplikasi, Jody Megatama (WA 0822-9813-7570).
>
> Tombol: **Lihat capaian saya** dan **Saya mengerti**

## Risiko
- Operator punya 13 hari (2 sampai 15 Januari) untuk melengkapi data. Validasi pengawas dapat dilanjutkan setelah cutoff pada fase penyelesaian validasi.
- Perubahan aturan di tengah periode sebaiknya ditetapkan tertulis oleh Tim Penilai dan diumumkan ke operator sebelum rilis.

## Verifikasi
- Test unit `FIELD_RULES` dan skor untuk JP, lima tingkat, dan pembatasan jenjang.
- Uji migrasi dan skrip data pada salinan data produksi lokal; cadangkan database produksi sebelum dijalankan.

## Urutan rilis di produksi
1. Mundurkan cutoff ke 15 Januari 2027 (sebelum 31 Desember).
2. Cadangkan database.
3. Ambil kode baru, lalu `npm ci` bila perlu.
4. Di `backend/`: `npx prisma migrate deploy`, lalu `npx prisma generate`.
5. Build frontend dan restart backend.
6. Di `backend/`: `node scripts/terapkan-aturan-pengawas.mjs` (mode uji, periksa jumlahnya), lalu ulangi dengan `--terapkan`.

Langkah 4 sampai 6 dijalankan berurutan tanpa jeda: setelah migrasi, Penghargaan Individu lama tanpa tingkat bernilai 0 sampai dikirim ulang.
