-- Peran pengawas: setiap madrasah punya satu pengawas pembina (SK pembagian
-- madrasah binaan) yang memvalidasi capaiannya. Kolom nullable — madrasah
-- tanpa pengawas tetap divalidasi Admin. User.role tetap String ('pengawas').
-- Isi data: node prisma/import-pengawas-binaan.mjs

-- AlterTable
ALTER TABLE `Madrasah` ADD COLUMN `pengawasId` INTEGER NULL;

-- CreateIndex
CREATE INDEX `Madrasah_pengawasId_idx` ON `Madrasah`(`pengawasId`);

-- AddForeignKey
ALTER TABLE `Madrasah` ADD CONSTRAINT `Madrasah_pengawasId_fkey` FOREIGN KEY (`pengawasId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
