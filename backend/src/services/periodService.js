/**
 * Period Service — BIMA UNGGUL Phase 3 Final
 * CRUD PeriodePenilaian + finalisasi/reopen dengan AuditLog
 * Prisma 5.18: prisma.$transaction(async (tx)=>{})
 */
import { prisma } from '../db/prisma.js';
import { TX_OPTS } from '../config/transaction.js';
import { HttpError } from '../utils/httpError.js';
import { recordAuditLog } from './auditService.js';
import { STATUS_HISTORI_PERIODE } from '../constants/periode.constants.js';
import { parseEnumParam } from '../utils/enumParam.js';
import { StatusPeriode } from '@prisma/client';

function parseTahun(namaPeriode) {
  const m = String(namaPeriode).match(/^(\d{4})\//);
  return m ? parseInt(m[1], 10) : null;
}

/**
 * Derive status efektif dari tanggal untuk fase awal lifecycle.
 * Fase manual (penyelesaian_validasi, finalisasi, arsip) TIDAK dioverride.
 * belum_dimulai : now < tanggalMulai
 * aktif         : tanggalMulai <= now <= tanggalCutoff
 * cutoff        : now > tanggalCutoff (input ditutup, menunggu penyelesaian/finalisasi)
 */
export function deriveStatus(p) {
  if (!p) return null;
  if (STATUS_HISTORI_PERIODE.includes(p.status)) return p.status;
  const now = new Date();
  const mulai = new Date(p.tanggalMulai);
  const cutoff = new Date(p.tanggalCutoff);
  if (now < mulai) return 'belum_dimulai';
  if (now <= cutoff) return 'aktif';
  return 'cutoff';
}

/**
 * Guard: hanya SATU periode yang boleh "jalan" (menjangkau now) bersamaan.
 * Interval detect (context7 /prisma/orm range query): dua interval overlap
 * jika dan hanya jika a.mulai <= b.cutoff AND a.cutoff >= b.mulai.
 * Histori (finalisasi/arsip/penyelesaian_validasi) dikecualikan — boleh overlap.
 */
async function assertNoOverlap({ excludeId, mulai, cutoff }) {
  const baseWhere = {
    status: { notIn: STATUS_HISTORI_PERIODE },
    tanggalMulai: { lte: cutoff },
    tanggalCutoff: { gte: mulai },
  };
  // Prisma tidak menerima NOT: { id: null } — bangun where conditional
  const where = excludeId ? { ...baseWhere, NOT: { id: excludeId } } : baseWhere;
  const conflict = await prisma.periodePenilaian.findFirst({
    where,
    select: { id: true, namaPeriode: true, tanggalMulai: true, tanggalCutoff: true },
  });
  if (conflict) {
    const fmt = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '?');
    throw new HttpError(409, 'PERIOD_OVERLAP',
      `Tidak boleh ada 2 periode jalan bersamaan — periode "${conflict.namaPeriode}" (${fmt(conflict.tanggalMulai)} s/d ${fmt(conflict.tanggalCutoff)}) masih berjalan pada rentang waktu ini. Selesaikan (finalisasi) terlebih dahulu.`);
  }
  return conflict;
}

/**
 * Resolve periode efektif yang sedang berjalan (untuk leaderboard & detail publik).
 * 1) jendela tanggal mencakup now & belum dikunci manual
 * 2) fallback kompatibel: eksplisit berstatus 'aktif' (mis. data uji)
 */
export async function resolveAktifPeriode() {
  const now = new Date();
  const byWindow = await prisma.periodePenilaian.findFirst({
    where: {
      status: { notIn: STATUS_HISTORI_PERIODE },
      tanggalMulai: { lte: now },
      tanggalCutoff: { gte: now },
    },
    orderBy: { tanggalMulai: 'desc' },
  });
  if (byWindow) return byWindow;
  return prisma.periodePenilaian.findFirst({ where: { status: 'aktif' }, orderBy: { tanggalMulai: 'desc' } });
}

/**
 * Periode untuk TAMPILAN (dashboard operator, leaderboard & detail publik):
 * periode berjalan bila ada, selain itu periode terbaru yang sudah dimulai
 * (termasuk cut-off/penyelesaian_validasi/finalisasi/arsip). Guard tulis tetap
 * memakai resolveAktifPeriode().
 */
export async function resolvePeriodeTerkini() {
  const aktif = await resolveAktifPeriode();
  if (aktif) return aktif;
  // arsip = periode lampau yang disembunyikan dari pilihan utama → hanya dipilih bila tak ada yang lain
  const where = { tanggalMulai: { lte: new Date() } };
  const orderBy = { tanggalMulai: 'desc' };
  return (await prisma.periodePenilaian.findFirst({ where: { ...where, status: { not: 'arsip' } }, orderBy }))
    ?? prisma.periodePenilaian.findFirst({ where, orderBy });
}

/** Guard validasi: periode finalisasi/arsip mengunci hasil (skor resmi tidak boleh berubah). */
export async function assertPeriodeTerbuka(tx, periodeId) {
  const p = await tx.periodePenilaian.findUnique({ where: { id: periodeId }, select: { status: true } });
  if (p && (p.status === 'finalisasi' || p.status === 'arsip')) {
    throw new HttpError(423, 'PERIOD_LOCKED', 'Periode sudah finalisasi/arsip — hasil validasi terkunci');
  }
}

export async function listPeriode({ status, q } = {}) {
  const where = {};
  // Nilai di luar enum StatusPeriode ditolak Prisma dengan error yang berakhir jadi 500.
  const statusFilter = parseEnumParam(status, StatusPeriode, 'status');
  if (statusFilter) where.status = statusFilter;
  if (q) where.namaPeriode = { contains: q };
  const rows = await prisma.periodePenilaian.findMany({
    where,
    orderBy: { tanggalMulai: 'desc' },
    // _count untuk modal konfirmasi hapus (submission/bobot yang akan ikut terhapus)
    include: { _count: { select: { submissions: true, bobots: true } } },
  });
  // status fase awal diturunkan dari tanggal saat dibaca (DB tidak diubah)
  return rows.map((r) => ({ ...r, status: deriveStatus(r) }));
}

export async function createPeriode({ namaPeriode, tanggalMulai, tanggalCutoff }, { userId, ip }) {
  if (!namaPeriode || !tanggalMulai || !tanggalCutoff) throw new HttpError(400, 'MISSING_FIELDS', 'namaPeriode, tanggalMulai, tanggalCutoff wajib');
  const tahunCapaian = parseTahun(namaPeriode);
  if (!tahunCapaian) throw new HttpError(400, 'INVALID_NAMA', 'Format namaPeriode harus YYYY/YYYY, contoh 2026/2027');
  const mulai = new Date(tanggalMulai);
  const cutoff = new Date(tanggalCutoff);
  if (isNaN(mulai) || isNaN(cutoff)) throw new HttpError(400, 'INVALID_DATE', 'Tanggal tidak valid');
  if (mulai >= cutoff) throw new HttpError(400, 'INVALID_RANGE', 'tanggalMulai harus sebelum tanggalCutoff');

  // Guard anti-overlap: tidak boleh ada 2 periode jalan bersamaan
  await assertNoOverlap({ excludeId: null, mulai, cutoff });

  // status awal mengikuti posisi now terhadap jendela tanggal
  const initialStatus = deriveStatus({ status: null, tanggalMulai: mulai, tanggalCutoff: cutoff });

  const created = await prisma.periodePenilaian.create({
    data: { namaPeriode, tahunCapaian, tanggalMulai: mulai, tanggalCutoff: cutoff, status: initialStatus },
  });
  await recordAuditLog({ userId, action: 'create_periode', entity: 'PeriodePenilaian', entityId: created.id, dataSesudah: created, ipAddress: ip });
  return created;
}

export async function updatePeriode(id, patch, { userId, ip }) {
  const pid = parseInt(id, 10);
  if (!Number.isFinite(pid)) throw new HttpError(400, 'INVALID_ID', 'ID tidak valid');
  const existing = await prisma.periodePenilaian.findUnique({ where: { id: pid } });
  if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Periode tidak ditemukan');
  if (existing.status === 'finalisasi' || existing.status === 'arsip') throw new HttpError(423, 'PERIOD_LOCKED', 'Periode sudah finalisasi/arsip, tidak bisa diedit');
  // allow patch tanggalMulai/tanggalCutoff/namaPeriode — status hanya lewat endpoint aksi lifecycle
  const data = {};
  if (patch.namaPeriode !== undefined) {
    const t = parseTahun(patch.namaPeriode);
    if (!t) throw new HttpError(400, 'INVALID_NAMA', 'Format namaPeriode harus YYYY/YYYY');
    data.namaPeriode = patch.namaPeriode;
    data.tahunCapaian = t;
  }
  if (patch.tanggalMulai !== undefined) data.tanggalMulai = new Date(patch.tanggalMulai);
  if (patch.tanggalCutoff !== undefined) data.tanggalCutoff = new Date(patch.tanggalCutoff);
  if (data.tanggalMulai && data.tanggalCutoff && data.tanggalMulai >= data.tanggalCutoff) throw new HttpError(400, 'INVALID_RANGE', 'tanggalMulai harus sebelum tanggalCutoff');

  // Guard anti-overlap: hanya berlaku utk periode yang masih jalan
  // (finalisasi/arsip dikecualikan — histori boleh overlap)
  if (existing.status !== 'finalisasi' && existing.status !== 'arsip') {
    const effMulai = data.tanggalMulai || existing.tanggalMulai;
    const effCutoff = data.tanggalCutoff || existing.tanggalCutoff;
    await assertNoOverlap({ excludeId: pid, mulai: effMulai, cutoff: effCutoff });
  }

  const before = { ...existing };
  const updated = await prisma.periodePenilaian.update({ where: { id: pid }, data });
  await recordAuditLog({ userId, action: 'update_periode', entity: 'PeriodePenilaian', entityId: pid, dataSebelum: before, dataSesudah: updated, ipAddress: ip });
  // konsisten dengan listPeriode: status efektif di-derive dari tanggal, bukan raw DB
  return { ...updated, status: deriveStatus(updated) };
}

export async function finalizePeriode(id, { userId, ip }) {
  const pid = parseInt(id, 10);
  if (!Number.isFinite(pid)) throw new HttpError(400, 'INVALID_ID', 'ID tidak valid');
  return prisma.$transaction(async (tx) => {
    const p = await tx.periodePenilaian.findUnique({ where: { id: pid } });
    if (!p) throw new HttpError(404, 'NOT_FOUND', 'Periode tidak ditemukan');
    if (p.status === 'finalisasi') throw new HttpError(400, 'ALREADY_FINALIZED', 'Periode sudah finalisasi');
    if (p.status === 'arsip') throw new HttpError(400, 'ARCHIVED', 'Periode sudah diarsip');
    const eff = deriveStatus(p);
    if (eff !== 'cutoff' && eff !== 'penyelesaian_validasi') {
      throw new HttpError(400, 'INVALID_TRANSITION', 'Finalisasi hanya bisa setelah cut-off atau saat penyelesaian validasi');
    }
    const pending = await tx.submissionItem.count({ where: { periodeId: pid, status: 'menunggu', deletedAt: null } });
    if (pending > 0) {
      throw new HttpError(409, 'PENDING_VALIDATION', `Masih ada ${pending} submission menunggu validasi — selesaikan dulu sebelum finalisasi`);
    }
    const before = { status: p.status };
    const updated = await tx.periodePenilaian.update({ where: { id: pid }, data: { status: 'finalisasi' } });
    await tx.bobotIndikator.updateMany({ where: { periodeId: pid }, data: { terkunci: true } });
    await recordAuditLog({ userId, action: 'finalize_period', entity: 'PeriodePenilaian', entityId: pid, dataSebelum: before, dataSesudah: { status: 'finalisasi' }, ipAddress: ip }, tx);
    return updated;
  }, TX_OPTS);
}

export async function reopenPeriode(id, { alasan, userId, ip }) {
  const pid = parseInt(id, 10);
  if (!Number.isFinite(pid)) throw new HttpError(400, 'INVALID_ID', 'ID tidak valid');
  if (!alasan || String(alasan).trim().length === 0) throw new HttpError(400, 'MISSING_ALASAN', 'alasan wajib diisi');
  const clean = String(alasan).trim();
  return prisma.$transaction(async (tx) => {
    const p = await tx.periodePenilaian.findUnique({ where: { id: pid } });
    if (!p) throw new HttpError(404, 'NOT_FOUND', 'Periode tidak ditemukan');
    if (p.status !== 'finalisasi') throw new HttpError(400, 'NOT_FINALIZED', 'Hanya periode finalisasi yang bisa di-reopen');
    const before = { status: p.status };
    // reopen ke penyelesaian_validasi: validasi dibuka lagi, input operator tetap tertutup
    const updated = await tx.periodePenilaian.update({ where: { id: pid }, data: { status: 'penyelesaian_validasi' } });
    await tx.bobotIndikator.updateMany({ where: { periodeId: pid }, data: { terkunci: false } });
    await recordAuditLog({ userId, action: 'reopen_period', entity: 'PeriodePenilaian', entityId: pid, dataSebelum: before, dataSesudah: { status: 'penyelesaian_validasi' }, alasan: clean, ipAddress: ip }, tx);
    return updated;
  }, TX_OPTS);
}

export async function deletePeriode(id, { userId, ip }) {
  const pid = parseInt(id, 10);
  if (!Number.isFinite(pid)) throw new HttpError(400, 'INVALID_ID', 'ID tidak valid');
  const existing = await prisma.periodePenilaian.findUnique({ where: { id: pid } });
  if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Periode tidak ditemukan');
  // Periode finalisasi/arsip tetap terkunci (data histori) — hanya lifecycle non-locked yang bisa dihapus
  if (existing.status === 'finalisasi' || existing.status === 'arsip')
    throw new HttpError(423, 'PERIOD_LOCKED', 'Periode finalisasi/arsip tidak bisa dihapus');

  // KEPUTUSAN USER (2026-12-10): hapus ditolak bila periode masih punya submission aktif.
  // Bobot & submission soft-deleted tetap di-cascade dalam satu transaction (prisma deleteMany).
  return prisma.$transaction(async (tx) => {
    // Re-check status DI DALAM txn (anti-TOCTOU: finalize/reopen bisa terjadi antar-sesi)
    const locked = await tx.periodePenilaian.findUnique({ where: { id: pid }, select: { status: true } });
    if (!locked) throw new HttpError(404, 'NOT_FOUND', 'Periode tidak ditemukan');
    if (locked.status === 'finalisasi' || locked.status === 'arsip')
      throw new HttpError(423, 'PERIOD_LOCKED', 'Periode finalisasi/arsip tidak bisa dihapus');

    const aktifCount = await tx.submissionItem.count({ where: { periodeId: pid, deletedAt: null } });
    if (aktifCount > 0) {
      throw new HttpError(409, 'PERIOD_HAS_DATA', `Periode masih punya ${aktifCount} submission — tidak bisa dihapus`);
    }
    const [subCount, bobotCount] = await Promise.all([
      tx.submissionItem.count({ where: { periodeId: pid } }),
      tx.bobotIndikator.count({ where: { periodeId: pid } }),
    ]);
    await tx.bobotIndikator.deleteMany({ where: { periodeId: pid } });
    await tx.submissionItem.deleteMany({ where: { periodeId: pid } });
    await tx.periodePenilaian.delete({ where: { id: pid } });
    await recordAuditLog({ userId, action: 'delete_periode', entity: 'PeriodePenilaian',
      entityId: pid, dataSebelum: existing, dataSesudah: null, ipAddress: ip }, tx);
    return { id: pid, deletedCounts: { submissions: subCount, bobots: bobotCount } };
  }, TX_OPTS);
}

export async function startPenyelesaianValidasi(id, { userId, ip }) {
  const pid = parseInt(id, 10);
  if (!Number.isFinite(pid)) throw new HttpError(400, 'INVALID_ID', 'ID tidak valid');
  return prisma.$transaction(async (tx) => {
    const p = await tx.periodePenilaian.findUnique({ where: { id: pid } });
    if (!p) throw new HttpError(404, 'NOT_FOUND', 'Periode tidak ditemukan');
    if (deriveStatus(p) !== 'cutoff') throw new HttpError(400, 'INVALID_TRANSITION', 'Penyelesaian validasi hanya bisa dimulai setelah cut-off');
    const updated = await tx.periodePenilaian.update({ where: { id: pid }, data: { status: 'penyelesaian_validasi' } });
    await recordAuditLog({ userId, action: 'start_validation_phase', entity: 'PeriodePenilaian', entityId: pid, dataSebelum: { status: p.status }, dataSesudah: { status: 'penyelesaian_validasi' }, ipAddress: ip }, tx);
    return updated;
  }, TX_OPTS);
}

export async function archivePeriode(id, { userId, ip }) {
  const pid = parseInt(id, 10);
  if (!Number.isFinite(pid)) throw new HttpError(400, 'INVALID_ID', 'ID tidak valid');
  return prisma.$transaction(async (tx) => {
    const p = await tx.periodePenilaian.findUnique({ where: { id: pid } });
    if (!p) throw new HttpError(404, 'NOT_FOUND', 'Periode tidak ditemukan');
    if (p.status !== 'finalisasi') throw new HttpError(400, 'INVALID_TRANSITION', 'Hanya periode finalisasi yang bisa diarsip');
    const updated = await tx.periodePenilaian.update({ where: { id: pid }, data: { status: 'arsip' } });
    await recordAuditLog({ userId, action: 'archive_period', entity: 'PeriodePenilaian', entityId: pid, dataSebelum: { status: p.status }, dataSesudah: { status: 'arsip' }, ipAddress: ip }, tx);
    return updated;
  }, TX_OPTS);
}

export async function unarchivePeriode(id, { userId, ip }) {
  const pid = parseInt(id, 10);
  if (!Number.isFinite(pid)) throw new HttpError(400, 'INVALID_ID', 'ID tidak valid');
  return prisma.$transaction(async (tx) => {
    const p = await tx.periodePenilaian.findUnique({ where: { id: pid } });
    if (!p) throw new HttpError(404, 'NOT_FOUND', 'Periode tidak ditemukan');
    if (p.status !== 'arsip') throw new HttpError(400, 'INVALID_TRANSITION', 'Hanya periode arsip yang bisa dibatalkan arsipnya');
    const updated = await tx.periodePenilaian.update({ where: { id: pid }, data: { status: 'finalisasi' } });
    await recordAuditLog({ userId, action: 'unarchive_period', entity: 'PeriodePenilaian', entityId: pid, dataSebelum: { status: 'arsip' }, dataSesudah: { status: 'finalisasi' }, ipAddress: ip }, tx);
    return updated;
  }, TX_OPTS);
}

export default { listPeriode, createPeriode, updatePeriode, deletePeriode, finalizePeriode, reopenPeriode, startPenyelesaianValidasi, archivePeriode, unarchivePeriode, deriveStatus, resolveAktifPeriode, resolvePeriodeTerkini, assertPeriodeTerbuka };
