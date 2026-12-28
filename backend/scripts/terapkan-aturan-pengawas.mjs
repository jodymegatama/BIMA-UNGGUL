/**
 * Sekali jalan: kembalikan capaian lama yang tidak memenuhi aturan baru (docs/plan-masukan-pengawas.md, bagian D).
 *
 *   node scripts/terapkan-aturan-pengawas.mjs             → mode uji, hanya menghitung
 *   node scripts/terapkan-aturan-pengawas.mjs --terapkan  → menulis
 *
 * Aman diulang: hanya menyentuh baris berstatus menunggu/disetujui yang masih melanggar.
 */
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });
const prisma = new PrismaClient();
const terapkan = process.argv.includes('--terapkan');

const ATURAN = [
  {
    nama: 'Diklat menunggu tanpa JP', // yang sudah disetujui tetap sah
    where: { indikator: { slug: 'diklat' }, status: 'menunggu', jp: null },
    alasan: 'Aturan baru: lengkapi total JP (minimal 20) lalu kirim ulang.',
  },
  {
    nama: 'Penghargaan Individu tanpa tingkat',
    where: { indikator: { slug: 'penghargaan_individu' }, status: { in: ['menunggu', 'disetujui'] }, tingkatWilayah: null },
    alasan: 'Aturan baru: pilih tingkat wilayah penghargaan lalu kirim ulang.',
  },
  {
    nama: 'Lanjutan Unggulan selain MA',
    where: { indikator: { slug: 'siswa_lanjutan_unggulan' }, status: { in: ['menunggu', 'disetujui'] }, madrasah: { jenjang: { not: 'MA' } } },
    alasan: 'Aturan baru: indikator Murid Lanjutan Unggulan hanya diisi oleh MA.',
  },
  {
    nama: 'Nilai > 85 dari RA',
    where: { indikator: { slug: 'rapor_rata_rata' }, status: { in: ['menunggu', 'disetujui'] }, madrasah: { jenjang: 'RA' } },
    alasan: 'Aturan baru: RA tidak mengisi indikator Nilai Rata-rata Murid > 85.',
  },
];

async function kembalikan(aturan, adminId) {
  const rows = await prisma.submissionItem.findMany({
    where: { ...aturan.where, deletedAt: null, periode: { status: { notIn: ['finalisasi', 'arsip'] } } },
    select: { id: true, status: true, madrasahId: true },
  });
  const disetujui = rows.filter((r) => r.status === 'disetujui').length;
  console.log(`${aturan.nama}: ${rows.length} (disetujui ${disetujui}, menunggu ${rows.length - disetujui})`);
  if (!terapkan || !rows.length) return rows.length;

  const operators = await prisma.user.findMany({
    where: { role: 'operator', madrasahId: { in: [...new Set(rows.map((r) => r.madrasahId))] } },
    select: { id: true, madrasahId: true },
  });
  await prisma.$transaction([
    prisma.submissionItem.updateMany({ where: { id: { in: rows.map((r) => r.id) } }, data: { status: 'ditolak', alasanPenolakan: aturan.alasan } }),
    prisma.validation.createMany({
      data: rows.map((r) => ({ submissionItemId: r.id, validatorId: adminId, aksi: r.status === 'disetujui' ? 'revoke' : 'reject', alasan: aturan.alasan })),
    }),
    prisma.auditLog.createMany({
      data: rows.map((r) => ({
        userId: adminId,
        action: r.status === 'disetujui' ? 'revoke_submission' : 'reject_submission',
        entity: 'SubmissionItem',
        entityId: String(r.id),
        dataSebelum: { status: r.status },
        dataSesudah: { status: 'ditolak' },
        alasan: aturan.alasan,
        ipAddress: 'skrip',
      })),
    }),
    prisma.notification.createMany({
      data: operators.map((o) => ({
        userId: o.id,
        tipe: 'submission_rejected',
        pesan: `${rows.filter((r) => r.madrasahId === o.madrasahId).length} capaian dikembalikan. ${aturan.alasan}`,
      })),
    }),
  ]);
  return rows.length;
}

try {
  const admin = await prisma.user.findFirst({ where: { role: 'admin', status: 'aktif' }, orderBy: { id: 'asc' } });
  if (!admin) throw new Error('Tidak ada admin aktif untuk dicatat sebagai validator.');
  let total = 0;
  for (const aturan of ATURAN) total += await kembalikan(aturan, admin.id);
  console.log(`Total: ${total} capaian ${terapkan ? 'dikembalikan' : 'akan dikembalikan (mode uji, belum ditulis)'}.`);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
