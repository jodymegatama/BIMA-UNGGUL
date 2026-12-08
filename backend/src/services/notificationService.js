import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Buat notifikasi in-app untuk user tertentu.
 * @param {number} userId
 * @param {string} tipe - contoh: submission_approved, submission_rejected, account_approved
 * @param {string} pesan
 * @param {object} client - Prisma client / transaction client (default: global) —
 *                          agar notifikasi atomic bersama perubahan data pemicunya.
 */
export async function createNotification(userId, tipe, pesan, client = prisma) {
  try {
    const notif = await client.notification.create({
      data: { userId: Number(userId), tipe, pesan, statusBaca: 'belum_dibaca' },
    });
    return notif;
  } catch (err) {
    console.error('[notificationService.create]', err.message);
    return null;
  }
}

/**
 * Notifikasi ke semua admin aktif. Mengembalikan jumlah notifikasi yang dibuat.
 */
export async function notifyAdmins(tipe, pesan, client = prisma) {
  try {
    const admins = await client.user.findMany({ where: { role: 'admin', status: 'aktif' }, select: { id: true } });
    if (!admins.length) return 0;
    const { count } = await client.notification.createMany({
      data: admins.map((a) => ({ userId: a.id, tipe, pesan, statusBaca: 'belum_dibaca' })),
    });
    return count;
  } catch (err) {
    console.error('[notificationService.notifyAdmins]', err.message);
    return 0;
  }
}

/**
 * Notifikasi ke pengawas pembina madrasah. Madrasah tanpa pengawas aktif → ke semua admin,
 * karena tidak ada pengawas yang akan memvalidasinya.
 * @param {(namaMadrasah: string) => string} buildPesan
 */
export async function notifyPengawas(madrasahId, tipe, buildPesan, client = prisma) {
  const m = await client.madrasah.findUnique({
    where: { id: Number(madrasahId) },
    select: { namaMadrasah: true, pengawas: { select: { id: true, status: true } } },
  });
  if (!m) return null;
  const pesan = buildPesan(m.namaMadrasah);
  if (m.pengawas?.status === 'aktif') return createNotification(m.pengawas.id, tipe, pesan, client);
  return notifyAdmins(tipe, `${pesan} (Madrasah belum punya pengawas aktif.)`, client);
}

/**
 * Tandai SEMUA notifikasi milik user sebagai sudah dibaca (bulk).
 * Context7 /prisma/web: updateMany → { count }
 */
export async function markAllAsRead(userId) {
  const result = await prisma.notification.updateMany({
    where: { userId: Number(userId), statusBaca: 'belum_dibaca' },
    data: { statusBaca: 'sudah_dibaca' },
  });
  return result;
}

/**
 * Tandai satu notifikasi sebagai sudah dibaca (hanya milik user tersebut)
 */
export async function markAsRead(notificationId, userId) {
  const notif = await prisma.notification.findUnique({ where: { id: notificationId } });
  if (!notif) throw Object.assign(new Error('Notifikasi tidak ditemukan'), { status: 404 });
  if (Number(notif.userId) !== Number(userId)) throw Object.assign(new Error('Forbidden'), { status: 403 });
  return prisma.notification.update({
    where: { id: notificationId },
    data: { statusBaca: 'sudah_dibaca' },
  });
}

/**
 * Ambil notifikasi milik user, terbaru dulu
 */
export async function getNotifications(userId, { limit = 50 } = {}) {
  return prisma.notification.findMany({
    where: { userId: Number(userId) },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
}
