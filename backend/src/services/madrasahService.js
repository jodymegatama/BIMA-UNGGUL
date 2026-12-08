/**
 * Madrasah Service — BIMA UNGGUL Phase 3
 * CRUD madrasah untuk admin: list, create, update, soft delete (nonaktifkan),
 * hard delete (cascade submission & skor). Audit log di semua aksi.
 */
import { prisma } from '../db/prisma.js';
import { TX_OPTS } from '../config/transaction.js';
import { HttpError } from '../utils/httpError.js';
import { recordAuditLog } from './auditService.js';
import { generateSlug, deriveKelompok, normalizeNsm } from './authService.js';
import { KELOMPOKS_LIST, normalizeKelompok } from '../constants/periode.constants.js';

const KEPEMILIKAN = ['Negeri', 'Swasta'];

// Helper: slug unik — append -2, -3 jika bentrok
async function uniqueSlug(base, excludeId = null) {
  let slug = base;
  let n = 2;
  let exists = await prisma.madrasah.findFirst({ where: { slug, ...(excludeId ? { NOT: { id: excludeId } } : {}) } });
  while (exists) {
    slug = `${base}-${n}`;
    n += 1;
    exists = await prisma.madrasah.findFirst({ where: { slug, ...(excludeId ? { NOT: { id: excludeId } } : {}) } });
  }
  return slug;
}

export async function listMadrasah({ q, kelompok, status, page = '1', limit = '20', includeNonaktif = '0', pengawasId } = {}) {
  let p = parseInt(page, 10); let l = parseInt(limit, 10);
  if (!Number.isFinite(p) || p < 1) p = 1;
  if (!Number.isFinite(l) || l < 1) l = 20;
  if (l > 1000) l = 1000; // limit 1000: dropdown AkunForm butuh semua madrasah (default 20 utk tabel) — clamp 100 memotong >100 madrasah

  const where = {};
  if (status === 'nonaktif') {
    where.deletedAt = { not: null };
  } else if (status === 'aktif') {
    where.deletedAt = null;
  } else if (includeNonaktif !== '1') {
    // default: hanya aktif (kompatibel dgn dropdown AkunForm)
    where.deletedAt = null;
  }
  if (kelompok) {
    const canonical = normalizeKelompok(kelompok);
    if (!canonical) throw new HttpError(400, 'INVALID_KELOMPOK', 'Kelompok tidak valid');
    where.kelompok = canonical;
  }
  // pengawasId=<id> → binaan pengawas tsb; pengawasId=none → madrasah tanpa pengawas
  if (pengawasId === 'none') where.pengawasId = null;
  else if (pengawasId) {
    const pid = parseInt(pengawasId, 10);
    if (!Number.isFinite(pid)) throw new HttpError(400, 'INVALID_PENGAWAS', 'pengawasId tidak valid');
    where.pengawasId = pid;
  }
  if (q && String(q).trim()) {
    const kw = String(q).trim();
    where.OR = [
      { namaMadrasah: { contains: kw } },
      { nsm: { contains: kw } },
      { alamat: { contains: kw } },
    ];
  }

  const [data, total] = await Promise.all([
    prisma.madrasah.findMany({
      where,
      select: {
        id: true, nsm: true, namaMadrasah: true, jenjang: true,
        statusKepemilikan: true, jumlahSiswa: true, alamat: true, kecamatan: true, slug: true,
        kelompok: true, deletedAt: true, createdAt: true,
        pengawas: { select: { id: true, name: true, nip: true } },
        _count: { select: { submissions: true, users: true } },
      },
      orderBy: { nsm: 'asc' },
      skip: (p - 1) * l,
      take: l,
    }),
    prisma.madrasah.count({ where }),
  ]);

  return { data, total, page: p, limit: l };
}

export async function createMadrasah({ nsm, namaMadrasah, jenjang, statusKepemilikan, jumlahSiswa, alamat, kecamatan }, { userId, ip }) {
  const normalizedNsm = normalizeNsm(nsm);
  if (!/^\d{12}$/.test(normalizedNsm)) throw new HttpError(400, 'INVALID_NSM', 'NSM harus 12 digit angka');
  if (!namaMadrasah || !String(namaMadrasah).trim()) throw new HttpError(400, 'MISSING_NAME', 'Nama madrasah wajib');
  if (!KELOMPOKS_LIST.includes(jenjang)) throw new HttpError(400, 'INVALID_JENJANG', 'Jenjang harus RA/MI/MTs/MA');
  if (!KEPEMILIKAN.includes(statusKepemilikan)) throw new HttpError(400, 'INVALID_KEPEMILIKAN', 'Status kepemilikan harus Negeri/Swasta');
  const siswa = jumlahSiswa === undefined || jumlahSiswa === '' ? 0 : parseInt(jumlahSiswa, 10);
  if (!Number.isFinite(siswa) || siswa < 0) throw new HttpError(400, 'INVALID_SISWA', 'Jumlah siswa harus angka >= 0');

  const slug = await uniqueSlug(`${generateSlug(namaMadrasah)}-${normalizedNsm}`);
  const kelompok = deriveKelompok(jenjang);

  try {
    const created = await prisma.madrasah.create({
      data: {
        nsm: normalizedNsm, namaMadrasah: namaMadrasah.trim(), jenjang,
        statusKepemilikan, jumlahSiswa: siswa, alamat: alamat || '',
        kecamatan: kecamatan ? String(kecamatan).trim() : null, slug, kelompok,
      },
      select: { id: true, nsm: true, namaMadrasah: true, jenjang: true, statusKepemilikan: true, jumlahSiswa: true, alamat: true, kecamatan: true, slug: true, kelompok: true },
    });
    await recordAuditLog({ userId, action: 'create_madrasah', entity: 'Madrasah', entityId: created.id, dataSesudah: created, ipAddress: ip });
    return created;
  } catch (err) {
    if (err.code === 'P2002') throw new HttpError(409, 'DUPLICATE', 'NSM atau slug sudah dipakai');
    throw err;
  }
}

export async function updateMadrasah(id, patch, { userId, ip }) {
  const mid = parseInt(id, 10);
  if (!Number.isFinite(mid)) throw new HttpError(400, 'INVALID_ID', 'ID tidak valid');
  const existing = await prisma.madrasah.findUnique({ where: { id: mid } });
  if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Madrasah tidak ditemukan');

  // Immutable: nsm, jenjang, statusKepemilikan (sesuai schema comment)
  if (patch.jenjang !== undefined && patch.jenjang !== existing.jenjang) throw new HttpError(400, 'IMMUTABLE_JENJANG', 'Jenjang tidak dapat diubah');
  if (patch.statusKepemilikan !== undefined && patch.statusKepemilikan !== existing.statusKepemilikan) throw new HttpError(400, 'IMMUTABLE_KEPEMILIKAN', 'Status kepemilikan tidak dapat diubah');
  if (patch.nsm !== undefined && normalizeNsm(patch.nsm) !== existing.nsm) throw new HttpError(400, 'IMMUTABLE_NSM', 'NSM tidak dapat diubah');

  const data = {};
  if (patch.namaMadrasah !== undefined) {
    const nama = String(patch.namaMadrasah).trim();
    if (!nama) throw new HttpError(400, 'INVALID_NAME', 'Nama madrasah tidak boleh kosong');
    data.namaMadrasah = nama;
  }
  if (patch.jumlahSiswa !== undefined) {
    const siswa = parseInt(patch.jumlahSiswa, 10);
    if (!Number.isFinite(siswa) || siswa < 0) throw new HttpError(400, 'INVALID_SISWA', 'Jumlah siswa harus angka >= 0');
    data.jumlahSiswa = siswa;
  }
  if (patch.alamat !== undefined) data.alamat = String(patch.alamat);
  if (patch.kecamatan !== undefined) data.kecamatan = patch.kecamatan ? String(patch.kecamatan) : null;
  if (patch.pengawasId !== undefined) {
    // null/'' = lepas penugasan (validasi kembali ke Admin)
    if (patch.pengawasId === null || patch.pengawasId === '') data.pengawasId = null;
    else {
      const pid = parseInt(patch.pengawasId, 10);
      const pengawas = Number.isFinite(pid)
        ? await prisma.user.findFirst({ where: { id: pid, role: 'pengawas', status: 'aktif' }, select: { id: true } })
        : null;
      if (!pengawas) throw new HttpError(400, 'INVALID_PENGAWAS', 'Pengawas tidak ditemukan atau tidak aktif');
      data.pengawasId = pid;
    }
  }

  const before = { namaMadrasah: existing.namaMadrasah, jumlahSiswa: existing.jumlahSiswa, pengawasId: existing.pengawasId };
  const updated = await prisma.madrasah.update({
    where: { id: mid }, data,
    select: { id: true, nsm: true, namaMadrasah: true, jenjang: true, statusKepemilikan: true, jumlahSiswa: true, alamat: true, kecamatan: true, slug: true, kelompok: true, pengawasId: true, pengawas: { select: { id: true, name: true, nip: true } } },
  });
  await recordAuditLog({ userId, action: 'update_madrasah', entity: 'Madrasah', entityId: mid, dataSebelum: before, dataSesudah: { namaMadrasah: updated.namaMadrasah, jumlahSiswa: updated.jumlahSiswa, pengawasId: updated.pengawasId }, ipAddress: ip });
  return updated;
}

export async function softDeleteMadrasah(id, { userId, ip, alasan }) {
  const mid = parseInt(id, 10);
  if (!Number.isFinite(mid)) throw new HttpError(400, 'INVALID_ID', 'ID tidak valid');
  const existing = await prisma.madrasah.findUnique({ where: { id: mid } });
  if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Madrasah tidak ditemukan');
  if (existing.deletedAt) throw new HttpError(400, 'ALREADY_INACTIVE', 'Madrasah sudah nonaktif');

  const updated = await prisma.madrasah.update({
    where: { id: mid }, data: { deletedAt: new Date() },
    select: { id: true, nsm: true, namaMadrasah: true, deletedAt: true },
  });
  await recordAuditLog({ userId, action: 'soft_delete_madrasah', entity: 'Madrasah', entityId: mid, dataSebelum: { deletedAt: null }, dataSesudah: { deletedAt: updated.deletedAt }, alasan: alasan || null, ipAddress: ip });
  return updated;
}

export async function activateMadrasah(id, { userId, ip }) {
  const mid = parseInt(id, 10);
  if (!Number.isFinite(mid)) throw new HttpError(400, 'INVALID_ID', 'ID tidak valid');
  const existing = await prisma.madrasah.findUnique({ where: { id: mid } });
  if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Madrasah tidak ditemukan');
  if (!existing.deletedAt) throw new HttpError(400, 'ALREADY_ACTIVE', 'Madrasah sudah aktif');

  const updated = await prisma.madrasah.update({
    where: { id: mid }, data: { deletedAt: null },
    select: { id: true, nsm: true, namaMadrasah: true, deletedAt: true },
  });
  await recordAuditLog({ userId, action: 'activate_madrasah', entity: 'Madrasah', entityId: mid, dataSebelum: { deletedAt: existing.deletedAt }, dataSesudah: { deletedAt: null }, ipAddress: ip });
  return updated;
}

export async function hardDeleteMadrasah(id, { userId, ip }) {
  const mid = parseInt(id, 10);
  if (!Number.isFinite(mid)) throw new HttpError(400, 'INVALID_ID', 'ID tidak valid');
  const existing = await prisma.madrasah.findUnique({ where: { id: mid } });
  if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Madrasah tidak ditemukan');

  return prisma.$transaction(async (tx) => {
    const sub = await tx.submissionItem.count({ where: { madrasahId: mid } });

    // Hapus data submission milik madrasah (User operator: putuskan relasi, bukan hapus akun)
    await tx.submissionItem.deleteMany({ where: { madrasahId: mid } });
    await tx.user.updateMany({ where: { madrasahId: mid }, data: { madrasahId: null } });

    await recordAuditLog({ userId, action: 'delete_madrasah', entity: 'Madrasah', entityId: mid,
      dataSebelum: { nsm: existing.nsm, namaMadrasah: existing.namaMadrasah },
      dataSesudah: null, ipAddress: ip }, tx);

    const deleted = await tx.madrasah.delete({ where: { id: mid }, select: { id: true, nsm: true } });

    return { ...deleted, deletedCounts: { submissions: sub } };
  }, TX_OPTS);
}

export default { listMadrasah, createMadrasah, updateMadrasah, softDeleteMadrasah, activateMadrasah, hardDeleteMadrasah };
