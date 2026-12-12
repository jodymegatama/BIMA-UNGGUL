-- Versi sesi: naik setiap kali password diganti. Refresh token membawa versi
-- saat diterbitkan; refresh dengan versi lama ditolak sehingga perangkat lain
-- ikut keluar. Default 0 → token yang sudah beredar tetap valid.

-- AlterTable
ALTER TABLE `User` ADD COLUMN `tokenVersion` INTEGER NOT NULL DEFAULT 0;
