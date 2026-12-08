/**
 * Buat akun operator untuk SETIAP madrasah (NSM) yang belum punya akun.
 * - role: operator, status: aktif (langsung bisa login)
 * - password awal = NSM itu sendiri, mustChangePassword = true (wajib ganti saat login pertama)
 * - email/telepon kosong (bisa dilengkapi operator/admin nanti)
 *
 * Jalankan: node prisma/seed-akun-nsm.mjs
 * Idempotent: madrasah yang sudah punya akun dilewati.
 */
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const BCRYPT_ROUNDS = parseInt(process.env.BCRYPT_ROUNDS || '10', 10);

async function main() {
  const madrasahList = await prisma.madrasah.findMany({
    where: { deletedAt: null },
    orderBy: { nsm: 'asc' },
    select: { id: true, nsm: true, namaMadrasah: true, jenjang: true },
  });

  const withUser = await prisma.user.findMany({
    where: { madrasahId: { not: null } },
    select: { madrasahId: true },
  });
  const claimed = new Set(withUser.map((u) => u.madrasahId));

  const targets = madrasahList.filter((m) => !claimed.has(m.id));
  console.log(`Madrasah: ${madrasahList.length}, sudah punya akun: ${claimed.size}, akan dibuat: ${targets.length}`);

  let created = 0;
  for (const m of targets) {
    const passwordHash = await bcrypt.hash(m.nsm, BCRYPT_ROUNDS);
    await prisma.user.create({
      data: {
        name: `Operator ${m.namaMadrasah}`.slice(0, 120),
        email: null,
        telepon: null,
        password: passwordHash,
        role: 'operator',
        status: 'aktif',
        madrasahId: m.id,
        mustChangePassword: true,
      },
    });
    created += 1;
    if (created % 200 === 0) console.log(`  ${created}/${targets.length}...`);
  }

  if (created > 0) {
    await prisma.auditLog.create({
      data: {
        userId: 1,
        action: 'seed_operator_accounts',
        entity: 'User',
        entityId: 'bulk-nsm',
        dataSesudah: { created, defaultPassword: 'NSM', mustChangePassword: true },
        ipAddress: '127.0.0.1',
      },
    });
  }

  console.log(`Selesai: ${created} akun dibuat.`);
  console.log('Total user sekarang:', await prisma.user.count());
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
