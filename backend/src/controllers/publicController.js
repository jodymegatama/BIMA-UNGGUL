/**
 * Public Controller — leaderboard & madrasah profil (tanpa auth, tanpa linkBukti)
 */
import { prisma } from '../db/prisma.js';
import { HttpError } from '../utils/httpError.js';
import { calculateRanking, calculateSkorMadrasah } from '../services/scoringService.js';
import { resolvePeriodeTerkini, deriveStatus } from '../services/periodService.js';
import { KELOMPOKS_LIST, normalizeKelompok } from '../constants/periode.constants.js';

export async function leaderboard(req,res){
  const { periodeId, kelompok } = req.query;
  // periodeId optional — fallback periode terkini (berjalan, atau terbaru yang sudah dimulai/final)
  let pid = periodeId ? parseInt(periodeId,10) : null;
  if (!pid) {
    const latest = await resolvePeriodeTerkini();
    if (!latest) throw new HttpError(404,'NO_PERIODE','Belum ada periode penilaian');
    pid = latest.id;
  }
  const periode = await prisma.periodePenilaian.findUnique({ where:{ id: pid }});
  if (!periode) throw new HttpError(404,'PERIODE_NOT_FOUND','Periode tidak ditemukan');
  // statusEfektif — derived dari jendela tanggal, bukan status mentah DB yang bisa stale
  const periodeWithStatus = { ...periode, statusEfektif: deriveStatus(periode) };
  if (kelompok) {
    const canonical = normalizeKelompok(kelompok);
    if (!canonical) throw new HttpError(400,'INVALID_KELOMPOK','kelompok tidak valid');
    const [rankings, madrasahCount] = await Promise.all([
      calculateRanking(canonical, pid),
      prisma.madrasah.count({ where: { deletedAt: null } }),
    ]);
    return res.json({ periode: periodeWithStatus, kelompok: canonical, rankings, madrasahCount });
  }
  // Semua empat kelompok dihitung paralel.
  const [all, madrasahCount] = await Promise.all([
    Promise.all(KELOMPOKS_LIST.map((k) => calculateRanking(k, pid).then((r) => [k, r]))).then((pairs) => Object.fromEntries(pairs)),
    prisma.madrasah.count({ where: { deletedAt: null } }),
  ]);
  res.json({ periode: periodeWithStatus, rankings: all, madrasahCount });
}

export async function madrasahDetail(req,res){
  const { slug } = req.params;
  const madrasah = await prisma.madrasah.findUnique({ where:{ slug, deletedAt: null } });
  if (!madrasah) throw new HttpError(404,'NOT_FOUND','Madrasah tidak ditemukan');
  // cari periode: query param ?periodeId= diprioritaskan untuk testing, fallback aktif terbaru
  let periode = null;
  if (req.query?.periodeId) {
    const pid = parseInt(req.query.periodeId,10);
    if (Number.isFinite(pid)) periode = await prisma.periodePenilaian.findUnique({ where:{ id: pid }});
  }
  if (!periode) periode = await resolvePeriodeTerkini();
  if (!periode) periode = await prisma.periodePenilaian.findFirst({ orderBy:{ tanggalMulai:'desc' } });
  if (periode) periode = { ...periode, statusEfektif: deriveStatus(periode) };
  let skor = null;
  let prestasi = [];
  let ranking = null;
  if (periode) {
    skor = await calculateSkorMadrasah(madrasah.id, periode.id);
    // prestasi terverifikasi: hanya disetujui, deletedAt null, tanpa linkBukti
    const items = await prisma.submissionItem.findMany({
      where:{ madrasahId: madrasah.id, periodeId: periode.id, status:'disetujui', deletedAt: null },
      select:{
        id:true, namaKegiatan:true, institusi:true, namaPeserta:true, tingkatWilayah:true, jenjangPendidikan:true, jumlah:true, pembilang:true, penyebut:true, tahun:true, catatan:true, skorBaris:true, status:true, createdAt:true,
        indikator:{ select:{ id:true, kode:true, slug:true, nama:true } },
        // linkBukti sengaja TIDAK di-select
      },
      orderBy:{ createdAt:'desc' },
    });
    prestasi = items;
    // ranking dalam kelompok untuk periode ini — pakai logic yang sama dengan leaderboard
    try {
      const list = await calculateRanking(madrasah.kelompok, periode.id);
      const idx = list.findIndex((r) => r.madrasah.id === madrasah.id);
      if (idx !== -1) ranking = { rank: list[idx].ranking, total: list.length, kelompok: madrasah.kelompok };
    } catch {
      ranking = null;
    }
  }
  res.json({ madrasah, periode, skor, prestasi, ranking });
}

/**
 * GET /api/master-madrasah?q=&jenjang=&limit= — daftar NSM untuk form pendaftaran operator.
 * Hanya madrasah aktif (belum di-soft-delete). `terdaftar` menandai NSM yang sudah punya akun.
 */
export async function masterMadrasah(req, res) {
  const q = req.query.q ? String(req.query.q).trim() : '';
  const jenjang = req.query.jenjang ? normalizeKelompok(String(req.query.jenjang)) : null;
  let limit = parseInt(req.query.limit, 10);
  if (!Number.isFinite(limit) || limit < 1) limit = 20;
  if (limit > 50) limit = 50;

  const where = { deletedAt: null };
  if (jenjang) where.kelompok = jenjang;
  if (q) {
    where.OR = [
      { nsm: { contains: q } },
      { namaMadrasah: { contains: q } },
      { kecamatan: { contains: q } },
    ];
  }

  const rows = await prisma.madrasah.findMany({
    where,
    orderBy: { nsm: 'asc' },
    take: limit,
    select: {
      id: true, nsm: true, namaMadrasah: true, jenjang: true, statusKepemilikan: true,
      alamat: true, kecamatan: true, kelompok: true, slug: true,
      _count: { select: { users: true } },
    },
  });

  res.json({
    data: rows.map(({ _count, ...m }) => ({ ...m, terdaftar: _count.users > 0 })),
  });
}

export default { leaderboard, madrasahDetail, listPeriodePublik, statsPublik, masterMadrasah };
/**
 * GET /api/periode — daftar periode untuk FilterBar publik (id + nama + statusEfektif).
 * Publik melihat semua periode yang sudah dimulai (termasuk final/arsip = hasil resmi);
 * periode belum dimulai disembunyikan (keputusan 2026-12-10).
 */
export async function listPeriodePublik(req,res){
  const rows = await prisma.periodePenilaian.findMany({
    where: { tanggalMulai: { lte: new Date() } },
    orderBy: { tanggalMulai: 'desc' },
    select: { id: true, namaPeriode: true, tahunCapaian: true, tanggalMulai: true, tanggalCutoff: true, status: true },
  });
  const data = rows.map((r) => ({ ...r, statusEfektif: deriveStatus(r) }));
  res.json({ data });
}

/**
 * GET /api/stats — statistik HeroSection Home (jumlah madrasah aktif + jumlah kelompok).
 */
export async function statsPublik(req,res){
  const madrasahCount = await prisma.madrasah.count({ where: { deletedAt: null } });
  res.json({ madrasahCount, kelompokCount: KELOMPOKS_LIST.length });
}
