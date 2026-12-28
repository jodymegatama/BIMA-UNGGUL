-- Masukan Pengawas (18 Des 2026): total JP diklat, penanda akreditasi, tingkat kecamatan,
-- dan Penghargaan Individu dinilai per tingkat wilayah.

-- AlterTable
ALTER TABLE `SubmissionItem`
  ADD COLUMN `jp` INTEGER NULL,
  ADD COLUMN `akreditasi` BOOLEAN NOT NULL DEFAULT false,
  MODIFY `tingkatWilayah` ENUM('kecamatan', 'kabupaten', 'provinsi', 'nasional', 'internasional') NULL;

-- Data: rumus Penghargaan Individu
UPDATE `Indikator` SET `tipeFormula` = 'per_tingkat_wilayah' WHERE `slug` = 'penghargaan_individu';

-- Hanya bobot yang belum terkunci (periode yang belum finalisasi)
UPDATE `BobotIndikator` b JOIN `Indikator` i ON i.`id` = b.`indikatorId`
SET b.`nilaiBobot` = NULL,
    b.`bobotTingkatWilayah` = JSON_OBJECT('kecamatan', 5, 'kabupaten', 10, 'provinsi', 15, 'nasional', 20, 'internasional', 25)
WHERE i.`slug` = 'penghargaan_individu' AND b.`terkunci` = false;

UPDATE `BobotIndikator` b JOIN `Indikator` i ON i.`id` = b.`indikatorId`
SET b.`bobotTingkatWilayah` = JSON_SET(b.`bobotTingkatWilayah`, '$.kecamatan', 5)
WHERE i.`slug` IN ('penghargaan_institusi', 'prestasi_siswa') AND b.`terkunci` = false AND b.`bobotTingkatWilayah` IS NOT NULL;
