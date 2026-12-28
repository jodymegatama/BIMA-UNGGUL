import { prisma } from '../db/prisma.js';
import { sortIndikators } from '../services/indikatorService.js';
import { resolvePeriodeTerkini, deriveStatus } from '../services/periodService.js';
import * as submissionService from '../services/submissionService.js';
import { disembunyikan } from '../services/submissionService.js';
import { computeSkorBreakdown, calculateRanking, simulasiSkor, previewSkorItem } from '../services/scoringService.js';
import { buildArsipExcel, buildArsipPdf } from '../services/arsipExportService.js';

/**
 * GET /api/operator/madrasah
 * Profil madrasah milik operator yang sedang login (read-only).
 * Dipakai halaman Profil Madrasah & sidebar Operator.
 */
export const getMadrasah = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const user = await prisma.user.findUnique({ where: { id: Number(userId) } });
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (!user.madrasahId) return res.status(400).json({ error: 'Operator belum terikat ke madrasah', code: 'NO_MADRASAH_BOUND' });

    const madrasah = await prisma.madrasah.findUnique({
      where: { id: user.madrasahId },
      select: {
        id: true, namaMadrasah: true, nsm: true, jenjang: true,
        statusKepemilikan: true, kelompok: true, jumlahSiswa: true,
        alamat: true, slug: true, createdAt: true, updatedAt: true,
      },
    });
    if (!madrasah) return res.status(404).json({ error: 'Madrasah tidak ditemukan', code: 'MADRASAH_NOT_FOUND' });

    return res.status(200).json(madrasah);
  } catch (err) {
    console.error('[getMadrasah]', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * PATCH /api/operator/madrasah
 * Update profil madrasah milik operator — hanya 3 field editable:
 * - namaMadrasah (3-120 char)
 * - alamat (5-500 char)
 * - jumlahSiswa (integer >0)
 * Lainnya (nsm, jenjang, statusKepemilikan, slug, kelompok) = 400
 * Slug TIDAK regenerate saat nama berubah.
 */
export const updateMadrasah = async (req, res) => {
  try {
    const userId = req.user?.userId || req.user?.id;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    // Ambil user untuk cek madrasahId (JWT mungkin hanya berisi id/role)
    const user = await prisma.user.findUnique({ where: { id: Number(userId) } });
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (!user.madrasahId) return res.status(400).json({ error: 'Operator belum terikat ke madrasah' });

    const allowed = ['namaMadrasah', 'alamat', 'jumlahSiswa'];
    const bodyKeys = Object.keys(req.body || {});
    const invalid = bodyKeys.filter((k) => !allowed.includes(k));
    if (invalid.length) {
      return res.status(400).json({ error: `Field tidak diizinkan: ${invalid.join(', ')}`, allowed });
    }
    if (bodyKeys.length === 0) {
      return res.status(400).json({ error: 'Tidak ada field untuk diupdate' });
    }

    const data = {};
    const errors = {};

    if ('namaMadrasah' in req.body) {
      const v = String(req.body.namaMadrasah || '').trim();
      if (v.length < 3 || v.length > 120) errors.namaMadrasah = 'Nama madrasah 3-120 karakter';
      else data.namaMadrasah = v;
    }
    if ('alamat' in req.body) {
      const v = String(req.body.alamat || '').trim();
      if (v.length < 5 || v.length > 500) errors.alamat = 'Alamat 5-500 karakter';
      else data.alamat = v;
    }
    if ('jumlahSiswa' in req.body) {
      const v = Number(req.body.jumlahSiswa);
      if (!Number.isInteger(v) || v <= 0) errors.jumlahSiswa = 'Jumlah siswa harus integer >0';
      else if (v > 10000) errors.jumlahSiswa = 'Jumlah siswa terlalu besar (max 10000)';
      else data.jumlahSiswa = v;
    }

    if (Object.keys(errors).length) {
      return res.status(400).json({ error: 'Validasi gagal', details: errors });
    }

    const updated = await prisma.madrasah.update({
      where: { id: user.madrasahId },
      data,
    });

    // Audit log minimal (console) — nanti bisa masuk ke AuditLog table
    console.log(`[Audit] Operator ${userId} update madrasah ${updated.id}:`, data);

    return res.status(200).json(updated);
  } catch (err) {
    console.error('[updateMadrasah]', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * GET /api/operator/indikator
 * 10 indikator master + status pengisian milik madrasah operator untuk periode efektif.
 * Ref PRD §13: GET /api/operator/indikator → IndikatorStatus[]
 * Response: { periode, indikators: [{id,kode,slug,nama,tipeFormula,status{draft,menunggu,disetujui,ditolak},total}], stats }
 */
export const getIndikatorStatus = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const user = await prisma.user.findUnique({ where: { id: Number(userId) }, include: { madrasah: { select: { jenjang: true } } } });
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (!user.madrasahId) return res.status(400).json({ error: 'Operator belum terikat ke madrasah', code: 'NO_MADRASAH_BOUND' });

    // Periode TAMPILAN: tetap terlihat setelah cut-off/finalisasi agar operator tahu tahapnya.
    const periode = await resolvePeriodeTerkini();
    const periodeId = periode?.id ?? null;

    const [indikators, groups] = await Promise.all([
      prisma.indikator.findMany({ orderBy: { kode: 'asc' } }),
      periodeId
        ? prisma.submissionItem.groupBy({
            by: ['indikatorId', 'status'],
            where: { madrasahId: user.madrasahId, periodeId, deletedAt: null },
            _count: { id: true },
          })
        : Promise.resolve([]),
    ]);

    const statByInd = {};
    for (const g of groups) {
      if (!statByInd[g.indikatorId]) statByInd[g.indikatorId] = { draft: 0, menunggu: 0, disetujui: 0, ditolak: 0 };
      if (statByInd[g.indikatorId][g.status] !== undefined) statByInd[g.indikatorId][g.status] += g._count.id;
    }

    const stats = { draft: 0, menunggu: 0, disetujui: 0, ditolak: 0 };
    // indikator di luar jenjang hanya tampil bila sudah punya capaian disetujui
    const tampil = indikators.filter((i) => !disembunyikan(i.slug, user.madrasah?.jenjang, statByInd[i.id]?.disetujui ? 'disetujui' : null));
    const data = sortIndikators(tampil).map((ind) => {
      const s = statByInd[ind.id] || { draft: 0, menunggu: 0, disetujui: 0, ditolak: 0 };
      stats.draft += s.draft;
      stats.menunggu += s.menunggu;
      stats.disetujui += s.disetujui;
      stats.ditolak += s.ditolak;
      return {
        id: ind.id,
        kode: ind.kode,
        slug: ind.slug,
        nama: ind.nama,
        tipeFormula: ind.tipeFormula,
        status: s,
        total: s.draft + s.menunggu + s.disetujui + s.ditolak,
      };
    });
    stats.total = stats.draft + stats.menunggu + stats.disetujui + stats.ditolak;

    return res.status(200).json({
      periode: periode
        ? (() => {
            const statusEfektif = deriveStatus(periode);
            return {
              id: periode.id, namaPeriode: periode.namaPeriode, status: periode.status,
              tanggalMulai: periode.tanggalMulai, tanggalCutoff: periode.tanggalCutoff,
              statusEfektif, inputTerbuka: statusEfektif === 'aktif',
            };
          })()
        : null,
      indikators: data,
      stats,
    });
  } catch (err) {
    console.error('[getIndikatorStatus]', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

const VALID_ITEM_STATUS = ['draft', 'menunggu', 'disetujui', 'ditolak'];

/**
 * GET /api/operator/submission-item?status=
 * Daftar submission item milik madrasah operator (periode efektif; tanpa filter jika tidak ada).
 * Dipakai Riwayat Submission, Dashboard (fallback), dan Hapus Data (?status=disetujui).
 */
export const listSubmissionItems = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const user = await prisma.user.findUnique({ where: { id: Number(userId) }, include: { madrasah: { select: { jenjang: true } } } });
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (!user.madrasahId) return res.status(400).json({ error: 'Operator belum terikat ke madrasah', code: 'NO_MADRASAH_BOUND' });

    const { status } = req.query;
    const where = { madrasahId: user.madrasahId, deletedAt: null };
    if (status && VALID_ITEM_STATUS.includes(String(status))) where.status = String(status);

    // ?periodeId= → arsip periode lalu; hanya periode yang punya data madrasah ini (cegah probing periode lain)
    let periode;
    if (req.query.periodeId !== undefined) {
      const pid = Number(req.query.periodeId);
      if (!Number.isInteger(pid) || pid <= 0) return res.status(400).json({ error: 'periodeId tidak valid' });
      const has = await prisma.submissionItem.findFirst({ where: { madrasahId: user.madrasahId, periodeId: pid }, select: { id: true } });
      if (!has) return res.status(404).json({ error: 'Periode tidak ditemukan' });
      periode = await prisma.periodePenilaian.findUnique({ where: { id: pid } });
    } else {
      periode = await resolvePeriodeTerkini();
    }
    if (periode) where.periodeId = periode.id;

    let items = await prisma.submissionItem.findMany({
      where,
      include: {
        indikator: { select: { id: true, kode: true, slug: true, nama: true, tipeFormula: true } },
        periode: { select: { id: true, namaPeriode: true } },
        // permintaan hapus terbaru — status tetap terlihat setelah refresh
        deleteRequests: { select: { id: true, status: true, alasan: true, alasanAdmin: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 1 },
      },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });

    // arsip (?periodeId=) menampilkan apa adanya
    if (req.query.periodeId === undefined) items = items.filter((r) => !disembunyikan(r.indikator.slug, user.madrasah?.jenjang, r.status));

    // pratinjau kontribusi skor per baris (periode tampilan saja; arsip tidak perlu) — rumus & bobot sama dengan leaderboard
    let data = items;
    if (periode && req.query.periodeId === undefined && items.length) {
      const [approved, bobots] = await Promise.all([
        prisma.submissionItem.findMany({ where: { madrasahId: user.madrasahId, periodeId: periode.id, status: 'disetujui', deletedAt: null }, include: { indikator: true } }),
        prisma.bobotIndikator.findMany({ where: { periodeId: periode.id } }),
      ]);
      data = items.map((r) => ({ ...r, skorPreview: bobots.length ? previewSkorItem(r, approved, bobots) : { tanpaBobot: true } }));
    }

    return res.status(200).json({
      data,
      total: items.length,
      periode: periode ? { id: periode.id, namaPeriode: periode.namaPeriode, status: periode.status } : null,
    });
  } catch (err) {
    console.error('[listSubmissionItems]', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * GET /api/operator/periode
 * Periode yang punya data milik madrasah operator (terbaru dulu) — untuk tab "Periode lalu".
 */
export const listPeriodeSaya = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const user = await prisma.user.findUnique({ where: { id: Number(userId) } });
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (!user.madrasahId) return res.status(400).json({ error: 'Operator belum terikat ke madrasah', code: 'NO_MADRASAH_BOUND' });

    // Ringkasan per periode: hitungan per status + skor (live-compute, rumus & bobot sama dengan leaderboard)
    const items = await prisma.submissionItem.findMany({
      where: { madrasahId: user.madrasahId, deletedAt: null },
      select: {
        indikatorId: true, periodeId: true, status: true,
        tingkatWilayah: true, jenjangPendidikan: true, jumlah: true, pembilang: true, penyebut: true,
        indikator: { select: { slug: true, kode: true, nama: true, tipeFormula: true } },
        periode: { select: { id: true, namaPeriode: true, status: true, tanggalMulai: true, tanggalCutoff: true } },
      },
    });
    const periodeIds = [...new Set(items.map((i) => i.periodeId))];
    const bobots = await prisma.bobotIndikator.findMany({ where: { periodeId: { in: periodeIds } } });
    const byPeriode = new Map();
    for (const it of items) {
      const p = byPeriode.get(it.periodeId) || { ...it.periode, totalCapaian: 0, draft: 0, menunggu: 0, disetujui: 0, ditolak: 0, _ok: [] };
      p.totalCapaian += 1;
      p[it.status] += 1;
      if (it.status === 'disetujui') p._ok.push(it);
      byPeriode.set(it.periodeId, p);
    }
    const madrasah = await prisma.madrasah.findUnique({ where: { id: user.madrasahId }, select: { id: true, kelompok: true } });
    const data = (await Promise.all([...byPeriode.values()].map(async ({ _ok, ...p }) => {
      const bp = bobots.filter((b) => b.periodeId === p.id);
      // tanpa bobot periode itu skor tidak bisa dihitung → null (jangan menebak)
      if (!bp.length) return { ...p, skor: null, ranking: null, indikatorTerkuat: null };
      const hasil = computeSkorBreakdown(_ok, bp);
      const skor = Math.round(hasil.totalScore * 100) / 100;
      // indikator dengan skor tertinggi (>0)
      const [slug, nilai] = Object.entries(hasil.breakdown).sort((a, b) => b[1] - a[1])[0] || [];
      const ind = nilai > 0 ? _ok.find((i) => i.indikator.slug === slug)?.indikator : null;
      const indikatorTerkuat = ind ? { kode: ind.kode, nama: ind.nama, skor: Math.round(nilai * 100) / 100 } : null;
      // ranking hanya untuk periode yang sudah selesai (hasil resmi) — hindari hitung ulang periode berjalan
      let ranking = null;
      if (['finalisasi', 'arsip'].includes(p.status) && madrasah) {
        const list = await rankingCached(madrasah.kelompok, p.id);
        const me = list.find((r) => r.madrasah.id === madrasah.id);
        if (me) ranking = { rank: me.ranking, total: list.length, kelompok: madrasah.kelompok };
      }
      return { ...p, skor, ranking, indikatorTerkuat };
    }))).sort((x, y) => y.id - x.id);
    return res.status(200).json({ data });
  } catch (err) {
    console.error('[listPeriodeSaya]', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// Cache ranking 5 menit — hanya dipakai untuk periode finalisasi/arsip (hasil resmi, jarang berubah)
const RANK_TTL_MS = 5 * 60 * 1000;
const rankCache = new Map();
async function rankingCached(kelompok, periodeId) {
  const key = `${kelompok}|${periodeId}`;
  const hit = rankCache.get(key);
  if (hit && hit.exp > Date.now()) return hit.list;
  const list = await calculateRanking(kelompok, periodeId);
  rankCache.set(key, { list, exp: Date.now() + RANK_TTL_MS });
  return list;
}

/** Konteks operator + periode tampilan untuk endpoint skor. null → respons error sudah dikirim. */
async function konteksSkor(req, res) {
  const userId = req.user?.userId;
  if (!userId) { res.status(401).json({ error: 'Unauthorized' }); return null; }
  const user = await prisma.user.findUnique({ where: { id: Number(userId) } });
  if (!user) { res.status(404).json({ error: 'User not found' }); return null; }
  if (!user.madrasahId) { res.status(400).json({ error: 'Operator belum terikat ke madrasah', code: 'NO_MADRASAH_BOUND' }); return null; }
  const periode = await resolvePeriodeTerkini();
  return { user, periode };
}

/**
 * GET /api/operator/skor
 * Skor saat ini (Disetujui) + simulasi bila Menunggu & Draft juga disetujui, total dan per indikator.
 * Di luar masa pengisian (status ≠ aktif) draf tak bisa dikirim lagi → hanya Menunggu yang dihitung.
 */
export const getSkorSaya = async (req, res) => {
  try {
    const ctx = await konteksSkor(req, res);
    if (!ctx) return;
    const { user, periode } = ctx;
    if (!periode) return res.status(200).json({ periodeId: null, tanpaBobot: true, total: null, indikator: {} });
    const [items, bobots, indikators] = await Promise.all([
      prisma.submissionItem.findMany({ where: { madrasahId: user.madrasahId, periodeId: periode.id, deletedAt: null }, include: { indikator: true } }),
      prisma.bobotIndikator.findMany({ where: { periodeId: periode.id } }),
      prisma.indikator.findMany(),
    ]);
    const sertakanDraft = deriveStatus(periode) === 'aktif';
    return res.status(200).json({ periodeId: periode.id, sertakanDraft, ...simulasiSkor(items, bobots, indikators, { sertakanDraft }) });
  } catch (err) {
    console.error('[getSkorSaya]', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * POST /api/operator/skor/preview { indikatorId, itemId?, tingkatWilayah?, jenjangPendidikan?, jumlah?, pembilang?, penyebut? }
 * Pratinjau kontribusi satu capaian yang sedang diisi (tidak menyimpan apa pun).
 */
export const previewSkorBaris = async (req, res) => {
  try {
    const ctx = await konteksSkor(req, res);
    if (!ctx) return;
    const { user, periode } = ctx;
    const b = req.body || {};
    const indikatorId = Number(b.indikatorId);
    if (!Number.isInteger(indikatorId) || indikatorId < 1) return res.status(400).json({ error: 'indikatorId tidak valid' });
    const num = (v) => (v === '' || v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v));
    const indikator = await prisma.indikator.findUnique({ where: { id: indikatorId } });
    if (!indikator) return res.status(404).json({ error: 'Indikator tidak ditemukan' });
    if (!periode) return res.status(200).json({ preview: null });
    const [approved, bobots] = await Promise.all([
      prisma.submissionItem.findMany({ where: { madrasahId: user.madrasahId, periodeId: periode.id, status: 'disetujui', deletedAt: null }, include: { indikator: true } }),
      prisma.bobotIndikator.findMany({ where: { periodeId: periode.id } }),
    ]);
    if (!bobots.length) return res.status(200).json({ preview: { tanpaBobot: true } });
    const item = {
      id: Number.isInteger(Number(b.itemId)) ? Number(b.itemId) : -1,
      indikatorId, indikator,
      tingkatWilayah: typeof b.tingkatWilayah === 'string' ? b.tingkatWilayah : null,
      jenjangPendidikan: typeof b.jenjangPendidikan === 'string' ? b.jenjangPendidikan : null,
      jumlah: num(b.jumlah), pembilang: num(b.pembilang), penyebut: num(b.penyebut),
    };
    return res.status(200).json({ preview: previewSkorItem(item, approved, bobots) });
  } catch (err) {
    console.error('[previewSkorBaris]', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * GET /api/operator/prestasi
 * Capaian Disetujui milik madrasah operator di periode yang sudah selesai (finalisasi/arsip) — untuk timeline Arsip Periode.
 * Tanggal = persetujuan terakhir (Validation approve), fallback updatedAt.
 */
export const listPrestasiSaya = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const user = await prisma.user.findUnique({ where: { id: Number(userId) } });
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (!user.madrasahId) return res.status(400).json({ error: 'Operator belum terikat ke madrasah', code: 'NO_MADRASAH_BOUND' });
    const rows = await prisma.submissionItem.findMany({
      where: { madrasahId: user.madrasahId, status: 'disetujui', deletedAt: null, periode: { status: { in: ['finalisasi', 'arsip'] } } },
      include: {
        indikator: { select: { id: true, kode: true, slug: true, nama: true } },
        periode: { select: { id: true, namaPeriode: true, status: true } },
        validations: { where: { aksi: 'approve' }, orderBy: { createdAt: 'desc' }, take: 1, select: { createdAt: true } },
      },
      take: 300,
    });
    const data = rows.map(({ validations, ...r }) => ({ ...r, tanggalSetuju: validations[0]?.createdAt || r.updatedAt }))
      .sort((a, b) => new Date(b.tanggalSetuju) - new Date(a.tanggalSetuju));
    return res.status(200).json({ data });
  } catch (err) {
    console.error('[listPrestasiSaya]', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

/**
 * GET /api/operator/arsip/export?periodeId=&format=xlsx|pdf
 * Unduh seluruh capaian madrasah operator pada satu periode (semua status).
 */
export const exportArsipSaya = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const user = await prisma.user.findUnique({ where: { id: Number(userId) } });
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (!user.madrasahId) return res.status(400).json({ error: 'Operator belum terikat ke madrasah', code: 'NO_MADRASAH_BOUND' });
    const periodeId = Number(req.query.periodeId);
    const format = req.query.format;
    if (!Number.isInteger(periodeId) || periodeId < 1) return res.status(400).json({ error: 'periodeId tidak valid' });
    if (!['xlsx', 'pdf'].includes(format)) return res.status(400).json({ error: 'format harus xlsx atau pdf' });
    const [madrasah, periode, items] = await Promise.all([
      prisma.madrasah.findUnique({ where: { id: user.madrasahId } }),
      prisma.periodePenilaian.findUnique({ where: { id: periodeId } }),
      prisma.submissionItem.findMany({
        where: { madrasahId: user.madrasahId, periodeId, deletedAt: null },
        include: { indikator: { select: { nama: true } } },
        orderBy: { id: 'desc' },
      }),
    ]);
    if (!periode || !items.length) return res.status(404).json({ error: 'Tidak ada capaian pada periode ini' });
    // periode selesai (finalisasi/arsip) + berbobot → sertakan peringkat resmi (sama dengan kartu Arsip Periode)
    let ranking = null;
    if (['finalisasi', 'arsip'].includes(periode.status) && await prisma.bobotIndikator.count({ where: { periodeId } })) {
      const list = await rankingCached(madrasah.kelompok, periodeId);
      const me = list.find((r) => r.madrasah.id === madrasah.id);
      if (me) ranking = { rank: me.ranking, total: list.length, kelompok: madrasah.kelompok, skor: Math.round(me.totalScore * 100) / 100 };
    }
    const data = { madrasah, periode, items, ranking };
    const base = `capaian-${periode.namaPeriode.replace(/[^\w-]+/g, '-')}`;
    const buf = format === 'xlsx' ? await buildArsipExcel(data) : await buildArsipPdf(data);
    res.setHeader('Content-Type', format === 'xlsx' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=${base}.${format}`);
    return res.send(buf);
  } catch (err) {
    console.error('[exportArsipSaya]', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// ==================== Write endpoints (US2/US3/US4/US7b) ====================

function requireOperatorContext(req) {
  const userId = req.user?.userId;
  if (!userId) throw Object.assign(new Error('Unauthorized'), { status: 401 });
  return userId;
}

async function getMadrasahIdFor(userId) {
  const user = await prisma.user.findUnique({ where: { id: Number(userId) } });
  if (!user) {
    const e = new Error('User not found');
    e.status = 404;
    throw e;
  }
  if (!user.madrasahId) {
    const e = new Error('Operator belum terikat ke madrasah');
    e.status = 400;
    e.code = 'NO_MADRASAH_BOUND';
    throw e;
  }
  return { madrasahId: user.madrasahId, userId };
}

/**
 * POST /api/operator/indikator/:id/draft
 * Body: { items: [ {field dinamis...} ] } — PRD US2. Draft boleh parsial (validasi tipe saja).
 */
export async function draftIndikatorItems(req, res) {
  try {
    const userId = requireOperatorContext(req);
    const { madrasahId } = await getMadrasahIdFor(userId);
    const result = await submissionService.saveItems({
      indikatorId: req.params.id,
      items: req.body?.items,
      targetStatus: 'draft',
      userId,
      madrasahId,
      ip: req.ip,
    });
    return res.status(201).json(result);
  } catch (err) {
    if (err?.status) return res.status(err.status).json({ error: err.message, code: err.code || undefined, fields: err.fields });
    console.error('[draftIndikatorItems]', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * POST /api/operator/indikator/:id/submit
 * Body: { items: [ {id?, field dinamis...} ] } — PRD US3 → status menunggu, validasi penuh.
 */
export async function submitIndikatorItems(req, res) {
  try {
    const userId = requireOperatorContext(req);
    const { madrasahId } = await getMadrasahIdFor(userId);
    const result = await submissionService.saveItems({
      indikatorId: req.params.id,
      items: req.body?.items,
      targetStatus: 'menunggu',
      userId,
      madrasahId,
      ip: req.ip,
    });
    return res.status(201).json(result);
  } catch (err) {
    if (err?.status) return res.status(err.status).json({ error: err.message, code: err.code || undefined, fields: err.fields });
    console.error('[submitIndikatorItems]', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * PATCH /api/operator/submission-item/:id
 * Edit baris milik operator (draft/ditolak) → kirim ulang jadi menunggu (PRD US4).
 */
export async function updateSubmissionItem(req, res) {
  try {
    const userId = requireOperatorContext(req);
    const { madrasahId } = await getMadrasahIdFor(userId);
    const updated = await submissionService.updateOwnItem({
      id: req.params.id,
      body: req.body,
      userId,
      madrasahId,
      ip: req.ip,
    });
    return res.status(200).json(updated);
  } catch (err) {
    if (err?.status) return res.status(err.status).json({ error: err.message, code: err.code || undefined, fields: err.fields });
    console.error('[updateSubmissionItem]', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * POST /api/operator/submission-item/:id/request-delete
 * Ajukan hapus data Disetujui dengan alasan wajib (PRD US7b) → DeleteRequest menunggu.
 */
export async function requestDeleteSubmissionItem(req, res) {
  try {
    const userId = requireOperatorContext(req);
    const { madrasahId } = await getMadrasahIdFor(userId);
    const created = await submissionService.requestDeleteItem({
      id: req.params.id,
      alasan: req.body?.alasan,
      userId,
      madrasahId,
      ip: req.ip,
    });
    return res.status(201).json(created);
  } catch (err) {
    if (err?.status) return res.status(err.status).json({ error: err.message, code: err.code || undefined });
    console.error('[requestDeleteSubmissionItem]', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * DELETE /api/operator/submission-item/:id
 * Hapus permanen DRAFT milik operator (hard delete + audit log).
 * Tidak diblokir cut-off — draft ≠ submission resmi (housekeeping).
 */
export async function deleteDraftSubmissionItem(req, res) {
  try {
    const userId = requireOperatorContext(req);
    const { madrasahId } = await getMadrasahIdFor(userId);
    const result = await submissionService.deleteOwnDraftItem({
      id: req.params.id,
      userId,
      madrasahId,
      ip: req.ip,
    });
    return res.status(200).json(result);
  } catch (err) {
    if (err?.status) return res.status(err.status).json({ error: err.message, code: err.code || undefined });
    console.error('[deleteDraftSubmissionItem]', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

export default { getMadrasah, updateMadrasah, getIndikatorStatus, listSubmissionItems };
