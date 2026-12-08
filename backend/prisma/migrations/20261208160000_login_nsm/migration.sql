-- Login operator memakai NSM (Nomor Statistik Madrasah) alih-alih email/BMU.
-- Email tetap ada sebagai kontak, tetapi opsional.

-- User: email opsional + flag wajib ganti password
ALTER TABLE `User` MODIFY `email` VARCHAR(191) NULL;
ALTER TABLE `User` ADD COLUMN `mustChangePassword` BOOLEAN NOT NULL DEFAULT false;

-- Madrasah: nsm menggantikan nomorMadrasah (BMU), jumlahSiswa boleh 0 untuk data master
ALTER TABLE `Madrasah`
  ADD COLUMN `nsm` VARCHAR(191) NOT NULL,
  ADD COLUMN `kecamatan` VARCHAR(191) NULL,
  MODIFY `jumlahSiswa` INTEGER NOT NULL DEFAULT 0;

DROP INDEX `Madrasah_nomorMadrasah_key` ON `Madrasah`;
ALTER TABLE `Madrasah` DROP COLUMN `nomorMadrasah`;
CREATE UNIQUE INDEX `Madrasah_nsm_key` ON `Madrasah`(`nsm`);
