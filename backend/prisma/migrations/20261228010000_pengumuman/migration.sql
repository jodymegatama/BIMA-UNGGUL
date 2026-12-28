-- CreateTable
CREATE TABLE `Pengumuman` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `judul` VARCHAR(150) NOT NULL,
    `isi` TEXT NOT NULL,
    `penerima` ENUM('operator', 'pengawas', 'semua') NOT NULL,
    `mulaiTayang` DATETIME(3) NOT NULL,
    `selesaiTayang` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,

    INDEX `Pengumuman_deletedAt_mulaiTayang_idx`(`deletedAt`, `mulaiTayang`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Pengumuman aturan baru (waktu UTC): tayang sampai 15 Januari 2027 23.59 WIB.
INSERT INTO `Pengumuman` (`judul`, `isi`, `penerima`, `mulaiTayang`, `selesaiTayang`, `updatedAt`) VALUES (
    'Pembaruan Sistem BIMA UNGGUL',
    '<p>Berdasarkan masukan Pengawas Madrasah (18 Desember 2026), aturan penilaian periode 2026/2027 diperbarui.</p><p><strong>Batas pengisian diperpanjang sampai 15 Januari 2027 pukul 23.59 WIB.</strong></p><ol><li><p><strong>Diklat:</strong> isi total JP, minimal 20 JP. Boleh gabungan webinar; satukan semua sertifikat dalam satu folder. Diklat yang sudah disetujui tidak perlu diubah.</p></li><li><p><strong>Penghargaan Individu:</strong> wajib memilih tingkat wilayah.</p></li><li><p><strong>Tingkat wilayah:</strong> Kecamatan 5, Kabupaten 10, Provinsi 15, Nasional 20, Internasional 25 poin.</p></li><li><p><strong>Penghargaan Institusi:</strong> akreditasi minimal A yang masih berlaku dapat diajukan satu kali, dinilai tingkat Nasional.</p></li><li><p><strong>Nilai Rata-rata Murid &gt; 85:</strong> tidak diisi oleh RA.</p></li><li><p><strong>Murid Lanjutan Unggulan:</strong> hanya diisi oleh MA.</p></li></ol><p>Diklat yang sudah disetujui tetap sah dan tidak terhapus.</p><p>Capaian berikut dikembalikan dengan status Ditolak beserta alasannya:</p><ul><li><p><strong>Diklat</strong> yang masih menunggu validasi dan belum berisi JP. Isi JP lalu kirim ulang.</p></li><li><p><strong>Penghargaan Individu tanpa tingkat wilayah</strong>, termasuk yang sudah disetujui. Pilih tingkat lalu kirim ulang.</p></li><li><p><strong>Murid Lanjutan Unggulan selain MA</strong>, termasuk yang sudah disetujui. Indikator ini tidak diisi lagi oleh RA, MI, dan MTs.</p></li><li><p><strong>Nilai Rata-rata Murid &gt; 85 dari RA</strong>, termasuk yang sudah disetujui. Indikator ini tidak diisi lagi oleh RA.</p></li></ul><p>Skor dari capaian yang dikirim ulang akan kembali setelah disetujui pengawas.</p><p>Kendala: hubungi Admin Aplikasi, Jody Megatama (WA 0822-9813-7570).</p>',
    'operator',
    '2026-12-27 17:00:00.000',
    '2027-01-15 16:59:00.000',
    UTC_TIMESTAMP(3)
);
