/**
 * Account Service — BIMA UNGGUL Phase 3 Final
 * GET/POST/PATCH /api/admin/akun (list, create, edit, activate/deactivate)
 * approve akun sudah ada di authService.approveUserAndCreateMadrasah — jangan duplikat
 */
import { prisma } from '../db/prisma.js';
import { TX_OPTS } from '../config/transaction.js';
import { HttpError } from '../utils/httpError.js';
import { parseEnumParam } from '../utils/enumParam.js';
import { StatusUser } from '@prisma/client';
import { recordAuditLog } from './auditService.js';
import bcrypt from 'bcryptjs';

const ROLES = ['operator', 'pengawas', 'admin'];

export async function listAkun({ status, role, q, page='1', limit='20' }) {
  let p = parseInt(page,10); let l = parseInt(limit,10);
  if (!Number.isFinite(p)||p<1) p=1; if(!Number.isFinite(l)||l<1) l=20; if(l>100) l=100;
  const where = {};
  // status harus salah satu nilai enum User — string bebas membuat Prisma melempar
  // PrismaClientValidationError yang berakhir sebagai 500.
  const statusFilter = parseEnumParam(status, StatusUser, 'status');
  if (statusFilter) where.status = statusFilter;
  if (role !== undefined && role !== '') {
    if (!ROLES.includes(role)) throw new HttpError(400,'INVALID_ROLE','role harus operator/pengawas/admin');
    where.role = role;
  }
  if (q && String(q).trim()) {
    const kw = String(q).trim();
    where.OR = [{ nip:{contains:kw}},{ name:{contains:kw}},{ email:{contains:kw}},{ madrasah:{ nsm:{contains:kw} } }];
  }
  const [data,total]=await Promise.all([
    prisma.user.findMany({ where, select:{ id:true,nip:true,name:true,email:true,role:true,status:true,madrasahId:true,createdAt:true, mustChangePassword:true, madrasah:{select:{id:true,nsm:true,namaMadrasah:true,jenjang:true,statusKepemilikan:true}}, _count:{select:{madrasahBinaan:true}}}, orderBy:{createdAt:'desc'}, skip:(p-1)*l, take:l }),
    prisma.user.count({where}),
  ]);
  return { data, total, page:p, limit:l };
}

export async function createAkun({ nip,name,email,password,role='operator', madrasahId }, { userId, ip }) {
  // Operator: login via NSM madrasah (nip tidak dipakai). Admin & pengawas: nip wajib (login via nip).
  if (!ROLES.includes(role)) throw new HttpError(400,'INVALID_ROLE','role harus operator/pengawas/admin');
  const isOperator = role === 'operator';
  const isPengawas = role === 'pengawas';
  if (!name) throw new HttpError(400,'MISSING_FIELDS','name wajib');
  if (!isOperator && !nip) throw new HttpError(400,'MISSING_FIELDS','nip wajib untuk role admin/pengawas');
  if (typeof name!=='string'||(email!==undefined&&email!==null&&typeof email!=='string')||typeof role!=='string'
      ||(nip!==undefined&&typeof nip!=='string')||(password!==undefined&&typeof password!=='string')) {
    throw new HttpError(400,'INVALID_FIELD_TYPE','name, email, role, dan password harus berupa teks');
  }
  if (!isOperator && !/^\d{8,18}$/.test(nip)) throw new HttpError(400,'INVALID_NIP','NIP harus 8–18 digit angka');

  const emailNorm = email ? String(email).trim().toLowerCase() : null;
  if (emailNorm && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNorm)) throw new HttpError(400,'INVALID_EMAIL','Format email tidak valid');

  let madrasah = null;
  if (isOperator) {
    const mid = parseInt(madrasahId, 10);
    if (!Number.isFinite(mid)) throw new HttpError(400,'MISSING_NSM','Operator wajib ditautkan ke madrasah (NSM)');
    madrasah = await prisma.madrasah.findUnique({ where:{ id: mid }, select:{ id:true, nsm:true } });
    if (!madrasah) throw new HttpError(404,'MADRASAH_NOT_FOUND','Madrasah tidak ditemukan');
    const claimed = await prisma.user.findFirst({ where:{ madrasahId: mid }, select:{ id:true } });
    if (claimed) throw new HttpError(409,'NSM_TAKEN','NSM ini sudah dipakai akun operator lain');
  }

  const dupWhere = isOperator ? { email: emailNorm } : { OR:[{nip},{email: emailNorm}] };
  if (emailNorm) {
    const exists = await prisma.user.findFirst({ where: dupWhere });
    if (exists) throw new HttpError(409,'DUPLICATE', isOperator ? 'Email sudah terdaftar' : 'NIP atau email sudah terdaftar');
  } else if (!isOperator) {
    const exists = await prisma.user.findFirst({ where:{ nip } });
    if (exists) throw new HttpError(409,'DUPLICATE','NIP sudah terdaftar');
  }

  // Operator: password awal = NSM; pengawas: password awal = NIP. Keduanya wajib ganti saat login pertama.
  const fallback = isOperator ? madrasah.nsm : isPengawas ? nip : null;
  const initialPassword = password && password.trim() ? password : fallback;
  if (!initialPassword) throw new HttpError(400,'MISSING_FIELDS','password wajib untuk role admin');
  if (String(initialPassword).length < 8) throw new HttpError(400,'WEAK_PASSWORD','Password minimal 8 karakter');

  const hash = await bcrypt.hash(String(initialPassword), 10);
  const created = await prisma.user.create({ data:{ nip: isOperator ? null : nip, name, email: emailNorm, password:hash, role, status:'aktif', madrasahId: isOperator ? madrasah.id : (role === 'admin' && madrasahId ? parseInt(madrasahId,10) : null), mustChangePassword: isOperator || isPengawas } , select:{id:true,nip:true,name:true,email:true,role:true,status:true,madrasahId:true,createdAt:true,mustChangePassword:true}});
  await recordAuditLog({ userId, action:'create_account', entity:'User', entityId:created.id, dataSesudah:created, ipAddress:ip});
  return created;
}

export async function updateAkun(id, patch, { userId, ip }) {
  const uid = parseInt(id,10); if(!Number.isFinite(uid)) throw new HttpError(400,'INVALID_ID','ID tidak valid');
  const existing = await prisma.user.findUnique({where:{id:uid}});
  if(!existing) throw new HttpError(404,'NOT_FOUND','User tidak ditemukan');
  const data={};
  if (patch.nip!==undefined) {
    const nipVal = String(patch.nip).trim();
    if (!/^\d{8,18}$/.test(nipVal)) throw new HttpError(400,'INVALID_NIP','NIP harus 8–18 digit angka');
    if (nipVal !== existing.nip) {
      const dup = await prisma.user.findFirst({ where:{ nip: nipVal, NOT:{ id: uid } } });
      if (dup) throw new HttpError(409,'DUPLICATE_NIP','NIP sudah terdaftar di akun lain');
      data.nip = nipVal;
    }
  }
  if (patch.name!==undefined) data.name = String(patch.name);
  if (patch.email!==undefined) {
    const emailVal = patch.email ? String(patch.email).trim().toLowerCase() : null;
    if (emailVal && emailVal !== existing.email) {
      const dupEmail = await prisma.user.findFirst({ where:{ email: emailVal, NOT:{ id: uid } } });
      if (dupEmail) throw new HttpError(409,'DUPLICATE_EMAIL','Email sudah terdaftar di akun lain');
    }
    data.email = emailVal;
  }
  if (patch.role!==undefined) {
    if (!ROLES.includes(patch.role)) throw new HttpError(400,'INVALID_ROLE','role harus operator/pengawas/admin');
    if (existing.role === 'pengawas' && patch.role !== 'pengawas') {
      // Madrasah.pengawasId akan menunjuk akun non-pengawas — lepas binaan dulu.
      const binaan = await prisma.madrasah.count({ where:{ pengawasId: uid } });
      if (binaan) throw new HttpError(409,'HAS_BINAAN',`Pengawas masih punya ${binaan} madrasah binaan; pindahkan dulu di Data Madrasah`);
    }
    data.role = patch.role;
  }
  if (patch.status!==undefined) {
    if (!['menunggu','aktif','nonaktif'].includes(patch.status)) throw new HttpError(400,'INVALID_STATUS','status tidak valid');
    data.status = patch.status;
  }
  if (patch.madrasahId!==undefined) data.madrasahId = patch.madrasahId ? parseInt(patch.madrasahId,10) : null;
  if (patch.password!==undefined && String(patch.password).trim()) {
    if (String(patch.password).length < 8) throw new HttpError(400,'WEAK_PASSWORD','Password minimal 8');
    data.password = await bcrypt.hash(String(patch.password),10);
  }
  const before = { nip: existing.nip, status: existing.status, role: existing.role };
  const updated = await prisma.user.update({ where:{id:uid}, data, select:{id:true,nip:true,name:true,email:true,role:true,status:true,madrasahId:true,createdAt:true}});
  await recordAuditLog({ userId, action:'update_account', entity:'User', entityId:uid, dataSebelum:before, dataSesudah:{nip:updated.nip,status:updated.status, role:updated.role}, ipAddress:ip});
  return updated;
}

export async function deleteAkun(id, { userId, ip }) {
  const uid = parseInt(id, 10);
  if (!Number.isFinite(uid)) throw new HttpError(400, 'INVALID_ID', 'ID tidak valid');
  if (uid === userId) throw new HttpError(400, 'SELF_DELETE', 'Tidak bisa menghapus akun sendiri');
  const existing = await prisma.user.findUnique({ where: { id: uid } });
  if (!existing) throw new HttpError(404, 'NOT_FOUND', 'User tidak ditemukan');

  // Keputusan user (2026-08-30): hard delete boleh — SEMUA data terkait ikut
  // terhapus, warning sudah tampil di modal. Counts dikembalikan utk toast.
  return prisma.$transaction(async (tx) => {
    const [sub, val, dlc, dlr, notif] = await Promise.all([
      tx.submissionItem.count({ where: { createdById: uid } }),
      tx.validation.count({ where: { validatorId: uid } }),
      tx.deleteRequest.count({ where: { requestedById: uid } }),
      tx.deleteRequest.count({ where: { reviewedById: uid } }),
      tx.notification.count({ where: { userId: uid } }),
    ]);

    // Madrasah & periode terdampak — untuk recalc skor setelah data hilang
    const affected = await tx.submissionItem.findMany({
      where: { createdById: uid },
      select: { madrasahId: true, periodeId: true },
      distinct: ['madrasahId', 'periodeId'],
    });

    // Hapus data dependen EKSPLISIT (Validation.validatorId TANPA onDelete -> wajib manual)
    await tx.validation.deleteMany({ where: { validatorId: uid } });
    await tx.deleteRequest.deleteMany({ where: { requestedById: uid } });
    await tx.notification.deleteMany({ where: { userId: uid } });
    // SubmissionItem & AuditLog & DeleteRequest.reviewedBy: onDelete Cascade/SetNull otomatis.
    await tx.submissionItem.deleteMany({ where: { createdById: uid } });
    await tx.auditLog.deleteMany({ where: { userId: uid } });

    await recordAuditLog({ userId, action: 'delete_account', entity: 'User', entityId: uid,
      dataSebelum: { nip: existing.nip, role: existing.role, status: existing.status }, dataSesudah: null, ipAddress: ip }, tx);

    const deleted = await tx.user.delete({ where: { id: uid }, select: { id: true, nip: true, role: true } });

    // Skor TIDAK di-recalc — live-compute (scoringService hitung saat baca).
    return { ...deleted, deletedCounts: { submissions: sub, validations: val, deleteRequests: dlc + dlr, notifications: notif, madrasahAffected: affected.length } };
  }, TX_OPTS);
}

export default { listAkun, createAkun, updateAkun, deleteAkun };
