/**
 * Pengawas Service — peran pengawas madrasah (validator madrasah binaan).
 * Validasi & permintaan hapus memakai validationService dengan { pengawasId } (scope binaan).
 * Di sini: dashboard, daftar/detail binaan, riwayat validasi, dan monitoring pengawas (Admin).
 * Skor tetap live-compute lewat scoringService (tanpa cache).
 */
import { prisma } from '../db/prisma.js';
import { HttpError } from '../utils/httpError.js';
import { resolvePeriodeTerkini } from './periodService.js';
import { calculateRanking, calculateSkorMadrasah } from './scoringService.js';

const STATUSES = ['draft', 'menunggu', 'disetujui', 'ditolak'];
const emptyCounts = () => Object.fromEntries(STATUSES.map((s) => [s, 0]));

async function resolvePeriode(periodeId) {
  if (periodeId) {
    const pid = parseInt(periodeId, 10);
    if (!Number.isFinite(pid)) throw new HttpError(400, 'INVALID_PERIODE', 'periodeId tidak valid');
    const p = await prisma.periodePenilaian.findUnique({ where: { id: pid } });
    if (!p) throw new HttpError(404, 'PERIODE_NOT_FOUND', 'Periode tidak ditemukan');
    return p;
  }
  return resolvePeriodeTerkini();
}

/** Status akun operator madrasah: belum_ada | belum_login (password awal belum diganti) | nonaktif | aktif */
export function statusAkunOperator(users = []) {
  const ops = users.filter((u) => u.role === 'operator');
  if (!ops.length) return 'belum_ada';
  if (ops.some((u) => u.status === 'aktif' && !u.mustChangePassword)) return 'aktif';
  if (ops.some((u) => u.status === 'aktif')) return 'belum_login';
  return 'nonaktif';
}

async function binaanIds(pengawasId) {
  const rows = await prisma.madrasah.findMany({
    where: { pengawasId: Number(pengawasId), deletedAt: null },
    select: { id: true },
  });
  return rows.map((r) => r.id);
}

// ---------- GET /api/pengawas/dashboard ----------
export async function getDashboard(pengawasId) {
  const periode = await resolvePeriodeTerkini();
  const ids = await binaanIds(pengawasId);
  const itemWhere = { madrasahId: { in: ids }, deletedAt: null, ...(periode ? { periodeId: periode.id } : {}) };

  const [byStatus, perMadrasah, oldest, pendingHapus] = await Promise.all([
    prisma.submissionItem.groupBy({ by: ['status'], where: itemWhere, _count: { _all: true } }),
    prisma.submissionItem.groupBy({
      by: ['madrasahId'],
      where: { ...itemWhere, status: 'menunggu' },
      _count: { _all: true },
      orderBy: { _count: { madrasahId: 'desc' } },
      take: 5,
    }),
    prisma.submissionItem.findFirst({
      where: { ...itemWhere, status: 'menunggu' },
      orderBy: { updatedAt: 'asc' },
      select: { updatedAt: true },
    }),
    prisma.deleteRequest.count({ where: { status: 'menunggu', submissionItem: { madrasahId: { in: ids } } } }),
  ]);

  const counts = emptyCounts();
  for (const g of byStatus) counts[g.status] = g._count._all;

  const names = await prisma.madrasah.findMany({
    where: { id: { in: perMadrasah.map((g) => g.madrasahId) } },
    select: { id: true, namaMadrasah: true, kelompok: true },
  });
  const nameById = new Map(names.map((m) => [m.id, m]));

  return {
    periode,
    jumlahBinaan: ids.length,
    submission: counts,
    pendingHapus,
    antreanTertua: oldest?.updatedAt || null,
    antreanTerbanyak: perMadrasah.map((g) => ({ ...nameById.get(g.madrasahId), menunggu: g._count._all })),
  };
}

// ---------- GET /api/pengawas/binaan ----------
/** Satu endpoint untuk menu Madrasah Binaan, Madrasah Belum Aktif, dan Leaderboard Binaan. */
export async function listBinaan(pengawasId, { periodeId } = {}) {
  const periode = await resolvePeriode(periodeId);
  const madrasah = await prisma.madrasah.findMany({
    where: { pengawasId: Number(pengawasId), deletedAt: null },
    select: {
      id: true, nsm: true, namaMadrasah: true, kelompok: true, kecamatan: true, slug: true, statusKepemilikan: true,
      users: { select: { role: true, status: true, mustChangePassword: true } },
    },
    orderBy: { namaMadrasah: 'asc' },
  });
  if (!madrasah.length) return { periode, data: [] };

  const ids = madrasah.map((m) => m.id);
  const grouped = periode
    ? await prisma.submissionItem.groupBy({
      by: ['madrasahId', 'status'],
      where: { madrasahId: { in: ids }, periodeId: periode.id, deletedAt: null },
      _count: { _all: true },
    })
    : [];
  const countsById = new Map(ids.map((id) => [id, emptyCounts()]));
  for (const g of grouped) countsById.get(g.madrasahId)[g.status] = g._count._all;

  // Peringkat = peringkat kabupaten di kelompoknya (sama dengan leaderboard publik).
  const rankById = new Map();
  if (periode) {
    const kelompoks = [...new Set(madrasah.map((m) => m.kelompok))];
    const rankings = await Promise.all(kelompoks.map((k) => calculateRanking(k, periode.id)));
    for (const list of rankings) {
      for (const r of list) rankById.set(r.madrasah.id, { skor: r.totalScore, ranking: r.ranking, jumlahDiKelompok: list.length });
    }
  }

  const data = madrasah.map(({ users, ...m }) => {
    const submission = countsById.get(m.id);
    return {
      ...m,
      akunOperator: statusAkunOperator(users),
      submission,
      totalSubmission: STATUSES.reduce((sum, s) => sum + submission[s], 0),
      skor: rankById.get(m.id)?.skor ?? null,
      ranking: rankById.get(m.id)?.ranking ?? null,
      jumlahDiKelompok: rankById.get(m.id)?.jumlahDiKelompok ?? null,
    };
  });
  return { periode, data };
}

// ---------- GET /api/pengawas/binaan/:id ----------
export async function getBinaanDetail(pengawasId, madrasahId, { periodeId } = {}) {
  const mid = parseInt(madrasahId, 10);
  if (!Number.isFinite(mid)) throw new HttpError(400, 'INVALID_ID', 'ID tidak valid');
  const madrasah = await prisma.madrasah.findUnique({
    where: { id: mid },
    select: {
      id: true, nsm: true, namaMadrasah: true, kelompok: true, kecamatan: true, alamat: true, slug: true,
      statusKepemilikan: true, jumlahSiswa: true, pengawasId: true, deletedAt: true,
      users: { where: { role: 'operator' }, select: { name: true, telepon: true, email: true, status: true, mustChangePassword: true, role: true } },
    },
  });
  if (!madrasah || madrasah.deletedAt) throw new HttpError(404, 'NOT_FOUND', 'Madrasah tidak ditemukan');
  if (madrasah.pengawasId !== Number(pengawasId)) throw new HttpError(403, 'NOT_BINAAN', 'Madrasah ini bukan binaan Anda');

  const periode = await resolvePeriode(periodeId);
  const { users, ...profil } = madrasah;
  delete profil.pengawasId;
  delete profil.deletedAt;
  if (!periode) return { madrasah: { ...profil, akunOperator: statusAkunOperator(users), operator: users }, periode: null, skor: null, indikator: [], submissions: [] };

  const [skor, indikators, submissions] = await Promise.all([
    calculateSkorMadrasah(mid, periode.id),
    prisma.indikator.findMany({ select: { id: true, slug: true, kode: true, nama: true }, orderBy: { id: 'asc' } }),
    prisma.submissionItem.findMany({
      where: { madrasahId: mid, periodeId: periode.id, deletedAt: null, status: { not: 'draft' } },
      select: { id: true, namaKegiatan: true, status: true, updatedAt: true, alasanPenolakan: true, indikator: { select: { nama: true, slug: true } } },
      orderBy: { updatedAt: 'desc' },
      take: 50,
    }),
  ]);

  return {
    madrasah: { ...profil, akunOperator: statusAkunOperator(users), operator: users },
    periode,
    skor: skor.totalScore,
    indikator: indikators.map((i) => ({ ...i, skor: skor.breakdown[i.slug] ?? 0 })),
    submissions,
  };
}

// ---------- GET /api/pengawas/riwayat ----------
export async function getRiwayatValidasi(userId, query = {}) {
  let page = parseInt(query.page, 10);
  let limit = parseInt(query.limit, 10);
  if (!Number.isFinite(page) || page < 1) page = 1;
  if (!Number.isFinite(limit) || limit < 1) limit = 20;
  if (limit > 100) limit = 100;

  const where = { validatorId: Number(userId) };
  if (query.aksi) {
    if (!['approve', 'reject', 'revoke'].includes(query.aksi)) throw new HttpError(400, 'INVALID_AKSI', 'aksi tidak valid');
    where.aksi = query.aksi;
  }
  const [data, total] = await Promise.all([
    prisma.validation.findMany({
      where,
      include: {
        submissionItem: {
          select: {
            id: true, namaKegiatan: true, status: true,
            madrasah: { select: { id: true, namaMadrasah: true, kelompok: true } },
            indikator: { select: { nama: true, slug: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.validation.count({ where }),
  ]);
  return { data, total, page, limit };
}

// ---------- GET /api/admin/pengawas (monitoring + dropdown penugasan) ----------
const HARI = 24 * 60 * 60 * 1000;

export async function listPengawasMonitoring() {
  const since30 = new Date(Date.now() - 30 * HARI);
  const since90 = new Date(Date.now() - 90 * HARI);
  const [pengawas, madrasah, pending, hapus, val30, val90] = await Promise.all([
    prisma.user.findMany({
      where: { role: 'pengawas' },
      select: { id: true, name: true, nip: true, status: true, mustChangePassword: true },
      orderBy: { name: 'asc' },
    }),
    prisma.madrasah.findMany({ where: { pengawasId: { not: null }, deletedAt: null }, select: { id: true, pengawasId: true } }),
    prisma.submissionItem.groupBy({
      by: ['madrasahId'],
      where: { status: 'menunggu', deletedAt: null },
      _count: { _all: true },
      _min: { updatedAt: true },
    }),
    prisma.deleteRequest.findMany({ where: { status: 'menunggu' }, select: { submissionItem: { select: { madrasahId: true } } } }),
    prisma.validation.groupBy({ by: ['validatorId'], where: { createdAt: { gte: since30 } }, _count: { _all: true } }),
    // shortcut: waktu validasi diukur dari SubmissionItem.createdAt (bukan saat dikirim);
    // draft lama yang baru dikirim memperpanjang angka ini. Upgrade: simpan submittedAt.
    prisma.validation.findMany({
      where: { createdAt: { gte: since90 }, validator: { role: 'pengawas' } },
      select: { validatorId: true, createdAt: true, submissionItem: { select: { createdAt: true } } },
    }),
  ]);

  const ownerOf = new Map(madrasah.map((m) => [m.id, m.pengawasId]));
  const stat = new Map(pengawas.map((p) => [p.id, { binaan: 0, menunggu: 0, antreanTertua: null, pendingHapus: 0, validasi30Hari: 0, jamTotal: 0, jamN: 0, terakhirValidasi: null }]));
  for (const m of madrasah) if (stat.has(m.pengawasId)) stat.get(m.pengawasId).binaan += 1;
  let tanpaPengawasMenunggu = 0;
  for (const g of pending) {
    const s = stat.get(ownerOf.get(g.madrasahId));
    if (!s) { tanpaPengawasMenunggu += g._count._all; continue; }
    s.menunggu += g._count._all;
    if (!s.antreanTertua || g._min.updatedAt < s.antreanTertua) s.antreanTertua = g._min.updatedAt;
  }
  for (const h of hapus) {
    const s = stat.get(ownerOf.get(h.submissionItem?.madrasahId));
    if (s) s.pendingHapus += 1;
  }
  for (const g of val30) if (stat.has(g.validatorId)) stat.get(g.validatorId).validasi30Hari = g._count._all;
  for (const v of val90) {
    const s = stat.get(v.validatorId);
    if (!s) continue;
    s.jamTotal += (v.createdAt - v.submissionItem.createdAt) / 3600000;
    s.jamN += 1;
    if (!s.terakhirValidasi || v.createdAt > s.terakhirValidasi) s.terakhirValidasi = v.createdAt;
  }

  const data = pengawas.map((p) => {
    const { jamTotal, jamN, ...s } = stat.get(p.id);
    return { ...p, ...s, rataRataJamValidasi: jamN ? Math.round((jamTotal / jamN) * 10) / 10 : null };
  });
  const madrasahTanpaPengawas = await prisma.madrasah.count({ where: { pengawasId: null, deletedAt: null } });
  return { data, madrasahTanpaPengawas, tanpaPengawasMenunggu };
}

export default { getDashboard, listBinaan, getBinaanDetail, getRiwayatValidasi, listPengawasMonitoring, statusAkunOperator };
