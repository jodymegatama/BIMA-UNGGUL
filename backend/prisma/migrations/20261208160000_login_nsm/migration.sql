-- Login operator memakai NSM (Nomor Statistik Madrasah) alih-alih email/BMU.
-- Email tetap ada sebagai kontak, tetapi opsional.
--
-- PENTING: migration ini harus aman dijalankan pada database yang SUDAH berisi
-- Madrasah lama (ber-nomorMadrasah BMU). Karena itu urutannya:
--   1. tambahkan `nsm` sebagai NULLABLE,
--   2. backfill nilai nsm untuk setiap baris lama,
--   3. baru jadikan NOT NULL + unique,
--   4. drop `nomorMadrasah` PALING AKHIR (setelah nilainya tersalin).
-- Tanpa backfill, menambahkan `nsm NOT NULL` langsung akan mengisi semua baris
-- dengan string kosong dan CREATE UNIQUE INDEX gagal (duplikat '').

-- 1. User: email opsional + flag wajib ganti password
ALTER TABLE `User` MODIFY `email` VARCHAR(191) NULL;
ALTER TABLE `User` ADD COLUMN `mustChangePassword` BOOLEAN NOT NULL DEFAULT false;

-- 2. Madrasah: kolom baru, `nsm` sengaja masih NULLABLE
--    jumlahSiswa boleh 0 karena data master Kemenag tidak memuat jumlah siswa.
ALTER TABLE `Madrasah`
  ADD COLUMN `nsm` VARCHAR(191) NULL AFTER `id`,
  ADD COLUMN `kecamatan` VARCHAR(191) NULL,
  MODIFY `jumlahSiswa` INTEGER NOT NULL DEFAULT 0;

-- 3. Backfill nsm untuk data lama yang masih memakai nomor BMU.
--    Pemetaan di bawah dibuat dari data produksi 8 Des 2026 dan dicocokkan ke
--    master NSM Kab. Pasuruan (nama + alamat + kecamatan), jadi id Madrasah,
--    submission, validasi dan akun operator yang sudah ada tetap menempel.
UPDATE `Madrasah`
SET `nsm` = CASE `nomorMadrasah`
  WHEN 'BMU-000001' THEN '121235140020' -- MTSS PERSIS 1 Bangil
  WHEN 'BMU-000002' THEN '121235140014' -- MTs KHA Wahid Hasyim
  WHEN 'BMU-000003' THEN '131235140004' -- MAS KH. A Wahid Hasyim
  WHEN 'BMU-000004' THEN '111235140165' -- MI NU Miftahul Ulum Ledug
  WHEN 'BMU-000005' THEN '131135140001' -- MAN 1 Pasuruan (Negeri)
  WHEN 'BMU-000006' THEN '111235140162' -- MIS NU Miftahul Huda Pecalukan
  WHEN 'BMU-000007' THEN '111135140002' -- MIN 1 Pasuruan (Negeri)
  WHEN 'BMU-000008' THEN '121135140004' -- MTsN 3 Pasuruan (Negeri)
  WHEN 'BMU-000009' THEN '111235140153' -- MIS Miftahul Huda Warungdowo
  WHEN 'BMU-000010' THEN '121235140174' -- MTs Darul Hijrah 2 Pasuruan
  WHEN 'BMU-000011' THEN '121235140111' -- MTSS Miftahul Khoir Purwosari
  WHEN 'BMU-000012' THEN '121135140005' -- MTsN 5 Pasuruan (Negeri)
  WHEN 'BMU-000013' THEN '111235140281' -- MIS As Adiyah Kraton
  WHEN 'BMU-000014' THEN '111235140243' -- MIS Nurul Huda Lecari Sukorejo
  ELSE `nsm`
END
WHERE `nomorMadrasah` IN (
  'BMU-000001','BMU-000002','BMU-000003','BMU-000004','BMU-000005',
  'BMU-000006','BMU-000007','BMU-000008','BMU-000009','BMU-000010',
  'BMU-000011','BMU-000012','BMU-000013','BMU-000014'
);

-- 4. Sisa baris yang tidak ada di pemetaan (mis. data karangan/uji di
--    lingkungan lain) tetap diberi nilai agar NOT NULL tidak gagal. Nomor BMU
--    lama dipakai apa adanya supaya tidak ada data yang hilang; NSM aslinya
--    bisa dilengkapi admin lewat menu Madrasah.
UPDATE `Madrasah` SET `nsm` = `nomorMadrasah` WHERE `nsm` IS NULL OR `nsm` = '';

-- 5. Baru sekarang aman dijadikan NOT NULL + unique
ALTER TABLE `Madrasah` MODIFY `nsm` VARCHAR(191) NOT NULL;
CREATE UNIQUE INDEX `Madrasah_nsm_key` ON `Madrasah` (`nsm`);

-- 6. Kolom lama dibuang paling akhir, setelah nilainya ter-backfill ke `nsm`
DROP INDEX `Madrasah_nomorMadrasah_key` ON `Madrasah`;
ALTER TABLE `Madrasah` DROP COLUMN `nomorMadrasah`;
