/**
 * Publik + Admin Integration Test — BIMA UNGGUL (port legacy tests/testPublicAndAdminE2E.js).
 * Verifikasi: linkBukti isolasi, finalisasi lock, bobot lock, PDF/Excel buffer, periode, akun, audit-log.
 *
 * Controllers dipanggil langsung via mockRes (bukan HTTP server) — kontrak respon JSON tetap terjaga.
 * Data fixture: prefix PUBADM + periode PUBADM/2026 — dibersihkan sebelum & sesudah.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import ExcelJS from 'exceljs';
import { prisma } from '../src/db/prisma.js';
import * as publicController from '../src/controllers/publicController.js';
import * as periodService from '../src/services/periodService.js';
import * as bobotService from '../src/services/bobotService.js';
import * as accountService from '../src/services/accountService.js';
import * as exportService from '../src/services/exportService.js';
import * as validationService from '../src/services/validationService.js';
import { calculateSkorMadrasah } from '../src/services/scoringService.js';
import * as auditLogController from '../src/controllers/admin/auditLogController.js';
import { dbGate } from './helpers/dbGate.js';

const NS = 'PUBADM';
const ip = '127.0.0.1-e2e-final';

function mockRes() {
  let statusCode = 200, body, headers = {}, buf;
  return {
    status(c) { statusCode = c; return this; },
    json(d) { body = d; return this; },
    send(d) { buf = d; body = d; return this; },
    setHeader(k, v) { headers[k] = v; },
    get statusCode() { return statusCode; },
    get body() { return body; },
    get headers() { return headers; },
    get buf() { return buf; },
  };
}

async function cleanup() {
  const per = await prisma.periodePenilaian.findFirst({ where: { namaPeriode: `${NS}/2026` } });
  if (per) {
    await prisma.validation.deleteMany({ where: { submissionItem: { periodeId: per.id } } }).catch(() => {});
    await prisma.deleteRequest.deleteMany({ where: { submissionItem: { periodeId: per.id } } }).catch(() => {});
    await prisma.submissionItem.deleteMany({ where: { periodeId: per.id } }).catch(() => {});
    await prisma.bobotIndikator.deleteMany({ where: { periodeId: per.id } }).catch(() => {});
    await prisma.periodePenilaian.deleteMany({ where: { id: per.id } }).catch(() => {});
  }
  await prisma.madrasah.deleteMany({ where: { nsm: { startsWith: NS } } }).catch(() => {});
  await prisma.user.deleteMany({ where: { OR: [{ nip: { startsWith: NS } }, { email: { contains: '@test.local' } }] } }).catch(() => {});
  await prisma.auditLog.deleteMany({ where: { ipAddress: ip } }).catch(() => {});
}

async function setup() {
  const admin = await prisma.user.create({
    data: { nip: `${NS}-ADM-01`, password: 'hash', name: 'Admin Final', email: `adm-${Date.now()}@test.local`, role: 'admin', status: 'aktif' },
  });
  const madrasah = await prisma.madrasah.create({
    data: {
      nsm: `${NS}-001`,
      namaMadrasah: `Madrasah ${NS}`,
      jenjang: 'MI',
      statusKepemilikan: 'Negeri',
      jumlahSiswa: 120,
      alamat: 'Jl Final',
      slug: `slug-${NS.toLowerCase()}-${Date.now()}`,
      kelompok: 'MI',
    },
  });
  const operator = await prisma.user.create({
    data: { password: 'hash', name: 'Op Final', email: `op-${Date.now()}@test.local`, role: 'operator', status: 'aktif', madrasahId: madrasah.id },
  });
  // bersihkan periode aktif lain dari test sebelumnya agar madrasahDetail auto-select tidak salah periode
  await prisma.periodePenilaian.deleteMany({ where: { namaPeriode: { startsWith: 'E2E-' } } }).catch(() => {});
  await prisma.periodePenilaian.deleteMany({ where: { namaPeriode: { startsWith: 'TEST' } } }).catch(() => {});
  const periode = await prisma.periodePenilaian.create({
    data: { namaPeriode: `${NS}/2026`, tahunCapaian: 2026, tanggalMulai: new Date('2099-01-02'), tanggalCutoff: new Date('2099-12-31'), status: 'aktif' },
  });
  const indikators = await prisma.indikator.findMany();
  const diklat = indikators.find((i) => i.slug === 'diklat');
  if (!diklat) throw new Error('Indikator diklat belum seeded. Jalankan prisma db seed dulu.');
  await prisma.bobotIndikator.create({ data: { indikatorId: diklat.id, periodeId: periode.id, nilaiBobot: 10, terkunci: false } });
  const item = await prisma.submissionItem.create({
    data: {
      madrasahId: madrasah.id,
      indikatorId: diklat.id,
      periodeId: periode.id,
      createdById: operator.id,
      namaKegiatan: 'Kegiatan Final Link',
      linkBukti: 'https://secret.example.com/bukti.pdf',
      status: 'disetujui',
    },
  });
  await prisma.validation.create({ data: { submissionItemId: item.id, validatorId: admin.id, aksi: 'approve' } });
  return { admin, operator, madrasah, periode, diklat, item };
}

// Suite ini butuh MySQL nyata. Tanpa DATABASE_URL di backend/.env, Prisma
// gagal di beforeAll dan file-nya dilaporkan merah meski kodenya benar —
// karena itu di-skip dengan alasan eksplisit (lihat helpers/dbGate.js).
describe.skipIf(!dbGate())('Publik & Admin (PUBADM)', () => {
  let ctx;

  beforeAll(async () => {
    await cleanup();
    ctx = await setup();
  });

  afterAll(async () => {
    await cleanup();
  });

  it('GET /api/leaderboard publik (tanpa auth) — filter periode+kelompok', async () => {
    const req = { query: { periodeId: String(ctx.periode.id), kelompok: 'MI Negeri' } };
    const res = mockRes();
    await publicController.leaderboard(req, res);
    expect(res.body.rankings.length).toBeGreaterThanOrEqual(1);
    expect(res.body.rankings[0].totalScore).toBeCloseTo(10, 4);
  });

  it('GET /api/madrasah/:slug — isolasi linkBukti', async () => {
    const req = { params: { slug: ctx.madrasah.slug }, query: { periodeId: String(ctx.periode.id) } };
    const res = mockRes();
    await publicController.madrasahDetail(req, res);
    expect(res.body.madrasah.slug).toBe(ctx.madrasah.slug);
    expect(Array.isArray(res.body.prestasi)).toBe(true);
    expect(res.body.prestasi.length).toBeGreaterThanOrEqual(1);
    expect('linkBukti' in res.body.prestasi[0]).toBe(false);
    expect(res.body.skor.totalScore).toBeCloseTo(10, 4);
  });

  it('Periode CRUD GET/POST/PATCH', async () => {
    const list = await periodService.listPeriode({});
    expect(list.length).toBeGreaterThanOrEqual(1);
    // pre-cleanup idempoten: sisa periode dari run sebelumnya (pola api.integration.test.js)
    const existing = await prisma.periodePenilaian.findFirst({ where: { namaPeriode: '2100/2101' } });
    if (existing) await prisma.periodePenilaian.delete({ where: { id: existing.id } });

    // Window 2100 — tidak overlap fixture PUBADM/2026 (2099) maupun periode lain
    // (guard satu-periode-aktif: scenario legacy dulu pakai 2099/2100 & 2099-01-01,
    // yang kini overlap fixture sendiri → 409 sejak guard ditambahkan).
    const created = await periodService.createPeriode(
      { namaPeriode: '2100/2101', tanggalMulai: '2100-01-01', tanggalCutoff: '2101-12-31' },
      { userId: ctx.admin.id, ip },
    );
    expect(created.namaPeriode).toBe('2100/2101');
    expect(created.tahunCapaian).toBe(2100);
    // field status diabaikan PATCH — transisi status hanya lewat endpoint aksi lifecycle
    const patched = await periodService.updatePeriode(created.id, { status: 'arsip' }, { userId: ctx.admin.id, ip });
    // updatePeriode return statusEfektif (deriveStatus dari tanggal), bukan raw DB —
    // window 2100 = masa depan → 'belum_dimulai' (konsisten kontrak app, cf. periodService:147)
    expect(patched.status).toBe('belum_dimulai');
    // delete tanpa catch — kalau gagal, biarkan test terlihat
    await prisma.periodePenilaian.delete({ where: { id: created.id } });
  });

  it('Finalisasi lock — submission & bobot terkunci (423)', async () => {
    // fixture 2099 = belum dimulai → finalisasi butuh tahap validasi dulu
    await prisma.periodePenilaian.update({ where: { id: ctx.periode.id }, data: { status: 'penyelesaian_validasi' } });
    const fin = await periodService.finalizePeriode(ctx.periode.id, { userId: ctx.admin.id, ip });
    expect(fin.status).toBe('finalisasi');
    const locked = await prisma.bobotIndikator.findMany({ where: { periodeId: ctx.periode.id } });
    expect(locked.every((b) => b.terkunci === true)).toBe(true);
    const audit = await prisma.auditLog.findFirst({ where: { action: 'finalize_period', entityId: String(ctx.periode.id) } });
    expect(audit).toBeTruthy();
    await expect(
      periodService.updatePeriode(ctx.periode.id, { namaPeriode: 'X/Y' }, { userId: ctx.admin.id, ip }),
    ).rejects.toMatchObject({ status: expect.any(Number) });
    await expect(
      bobotService.updateBobot({ periodeId: String(ctx.periode.id), bobots: [{ indikatorId: ctx.diklat.id, nilaiBobot: 99 }] }, { userId: ctx.admin.id, ip }),
    ).rejects.toMatchObject({ status: 423 });
  });

  it('Reopen — alasan wajib + audit reopen_period + unlock bobot', async () => {
    await expect(
      periodService.reopenPeriode(ctx.periode.id, { alasan: '', userId: ctx.admin.id, ip }),
    ).rejects.toMatchObject({ status: 400 });
    const reopened = await periodService.reopenPeriode(ctx.periode.id, { alasan: 'Koreksi nilai', userId: ctx.admin.id, ip });
    expect(reopened.status).toBe('penyelesaian_validasi');
    const audit = await prisma.auditLog.findFirst({ where: { action: 'reopen_period', entityId: String(ctx.periode.id) } });
    expect(audit?.alasan).toBe('Koreksi nilai');
    const unlocked = await prisma.bobotIndikator.findMany({ where: { periodeId: ctx.periode.id } });
    expect(unlocked.every((b) => !b.terkunci)).toBe(true);
  });

  it('Bobot GET/PATCH — recalc skor + audit update_bobot', async () => {
    const before = await bobotService.listBobot({ periodeId: String(ctx.periode.id) });
    expect(before.data.length).toBeGreaterThanOrEqual(1);
    const patched = await bobotService.updateBobot(
      { periodeId: String(ctx.periode.id), bobots: [{ indikatorId: ctx.diklat.id, nilaiBobot: 20 }] },
      { userId: ctx.admin.id, ip },
    );
    expect(patched[0].nilaiBobot).toBe(20);
    const score = await calculateSkorMadrasah(ctx.madrasah.id, ctx.periode.id);
    expect(score.totalScore).toBeCloseTo(20, 4);
    const audit = await prisma.auditLog.findFirst({ where: { action: 'update_bobot' } });
    expect(audit).toBeTruthy();
    await bobotService.updateBobot(
      { periodeId: String(ctx.periode.id), bobots: [{ indikatorId: ctx.diklat.id, nilaiBobot: 10 }] },
      { userId: ctx.admin.id, ip },
    );
  });

  it('Bobot tolak saat finalisasi (423)', async () => {
    await periodService.finalizePeriode(ctx.periode.id, { userId: ctx.admin.id, ip });
    await expect(
      bobotService.updateBobot({ periodeId: String(ctx.periode.id), bobots: [{ indikatorId: ctx.diklat.id, nilaiBobot: 30 }] }, { userId: ctx.admin.id, ip }),
    ).rejects.toMatchObject({ status: 423 });
    await periodService.reopenPeriode(ctx.periode.id, { alasan: 'unlock for cleanup', userId: ctx.admin.id, ip });
  });

  it('Bobot — indikatorId tidak ada → 404 (bukan 500 FK mentah)', async () => {
    // Regresi: indikatorId yang tidak ada dulu jatuh ke Prisma sebagai foreign-key
    // error → 500 "Foreign key constraint failed on the field: `indikatorId`".
    const unknown = 999_999;
    await expect(
      bobotService.updateBobot({ periodeId: String(ctx.periode.id), bobots: [{ indikatorId: unknown, nilaiBobot: 5 }] }, { userId: ctx.admin.id, ip }),
    ).rejects.toMatchObject({ status: 404, code: 'INDIKATOR_NOT_FOUND' });

    // Tidak boleh ada baris yang bocor ke DB.
    const orphan = await prisma.bobotIndikator.findMany({ where: { periodeId: ctx.periode.id, indikatorId: unknown } });
    expect(orphan).toHaveLength(0);

    // indikatorId bukan angka tetap 400 (validasi format, bukan keberadaan).
    await expect(
      bobotService.updateBobot({ periodeId: String(ctx.periode.id), bobots: [{ indikatorId: 'abc', nilaiBobot: 5 }] }, { userId: ctx.admin.id, ip }),
    ).rejects.toMatchObject({ status: 400, code: 'INVALID_INDIKATOR' });
  });

  it('Bobot — tolak semua bobot nol (400 ALL_BOBOT_ZERO)', async () => {
    const semuaIndikator = await prisma.indikator.findMany({ orderBy: { kode: 'asc' } });
    expect(semuaIndikator.length).toBeGreaterThan(1);

    // Nolkan seluruh indikator pada periode fixture → harus ditolak.
    const nolSemua = semuaIndikator.map((i) => ({
      indikatorId: i.id,
      nilaiBobot: 0,
      bobotTingkatWilayah: { kabupaten: 0, provinsi: 0, nasional: 0, internasional: 0 },
      bobotJenjang: { s1: 0, s2: 0, s3: 0 },
    }));
    await expect(
      bobotService.updateBobot({ periodeId: String(ctx.periode.id), bobots: nolSemua }, { userId: ctx.admin.id, ip }),
    ).rejects.toMatchObject({ status: 400, code: 'ALL_BOBOT_ZERO' });

    // Rollback: tidak boleh ada bobot 0 yang bocor ke DB.
    const bocor = await prisma.bobotIndikator.findMany({ where: { periodeId: ctx.periode.id } });
    expect(bocor.every((b) => b.nilaiBobot === null || b.nilaiBobot > 0)).toBe(true);

    // Nolkan hanya satu indikator sementara ada yang lain berbobot → harus BERHASIL
    // (indikator nonaktif itu hal yang sah; yang dilarang total seluruhnya nol).
    const target = semuaIndikator[0].id;
    const lain = semuaIndikator.slice(1).map((i) => ({ indikatorId: i.id, nilaiBobot: 10 }));
    const ok = await bobotService.updateBobot(
      { periodeId: String(ctx.periode.id), bobots: [{ indikatorId: target, nilaiBobot: 0 }, ...lain] },
      { userId: ctx.admin.id, ip },
    );
    expect(ok.find((b) => b.indikatorId === target)?.nilaiBobot).toBe(0);

    // Kembalikan seperti semula supaya test lain tidak terpengaruh.
    await bobotService.updateBobot(
      { periodeId: String(ctx.periode.id), bobots: [{ indikatorId: target, nilaiBobot: 10 }] },
      { userId: ctx.admin.id, ip },
    );
  });

  it('Bobot — nolkan semua sumber bobot (nilaiBobot + tingkat + jenjang) → tetap ditolak', async () => {
    // Regresi: guard total-nol hanya berlaku kalau SEMUA sumber bobot nol.
    // Kalau hanya `nilaiBobot` yang dicek, indikator per_tingkat_wilayah yang
    // bobotnya 0 lolos dan leaderboard diam-diam kehilangan bobot.
    const semuaIndikator = await prisma.indikator.findMany({ orderBy: { kode: 'asc' } });
    const existing = await prisma.bobotIndikator.findMany({ where: { periodeId: ctx.periode.id } });
    const existingIds = new Set(existing.map((b) => b.indikatorId));

    // Hapus dulu semua bobot supaya kondisi awal benar-benar kosong, lalu isi
    // ulang dengan semua sumber bobot = 0.
    await prisma.bobotIndikator.deleteMany({ where: { periodeId: ctx.periode.id } });
    await bobotService.updateBobot(
      {
        periodeId: String(ctx.periode.id),
        bobots: semuaIndikator.map((i) => ({
          indikatorId: i.id,
          nilaiBobot: 0,
          bobotTingkatWilayah: { kabupaten: 0, provinsi: 0, nasional: 0, internasional: 0 },
          bobotJenjang: { s1: 0, s2: 0, s3: 0 },
        })),
      },
      { userId: ctx.admin.id, ip },
    ).then(
      () => { throw new Error('Harus ditolak: semua bobot nol'); },
      (err) => { expect(err.code).toBe('ALL_BOBOT_ZERO'); },
    );

    // Babak balik: satu bobotTingkatWilayah non-nol → harus diterima, walau
    // nilaiBobot seluruhnya 0. Ini yang membuktikan guard membaca semua sumber.
    const targetIdx = semuaIndikator[0].id;
    const hasil = await bobotService.updateBobot(
      {
        periodeId: String(ctx.periode.id),
        bobots: [{ indikatorId: semuaIndikator[0].id, bobotTingkatWilayah: { kabupaten: 5, provinsi: 0, nasional: 0, internasional: 0 } }],
      },
      { userId: ctx.admin.id, ip },
    );
    expect(hasil.find((b) => b.indikatorId === semuaIndikator[0].id)?.bobotTingkatWilayah.kabupaten).toBe(5);
    expect(targetIdx).toBe(semuaIndikator[0].id);

    // Pulihkan bobot fixture agar test Export (yang menyusul) tetap punya bobot.
    await prisma.bobotIndikator.deleteMany({ where: { periodeId: ctx.periode.id } });
    await prisma.bobotIndikator.createMany({
      data: existing.filter((b) => existingIds.has(b.indikatorId)).map((b) => ({
        indikatorId: b.indikatorId,
        periodeId: ctx.periode.id,
        nilaiBobot: b.nilaiBobot,
        bobotTingkatWilayah: b.bobotTingkatWilayah,
        bobotJenjang: b.bobotJenjang,
        terkunci: false,
      })),
    });
  });

  it('Akun GET/POST/PATCH + duplicate email 409 + admin wajib nip', async () => {
    const list = await accountService.listAkun({ page: '1', limit: '5' });
    expect(list.total).toBeGreaterThanOrEqual(2);
    // operator: tanpa nip (login via NSM madrasah yang belum punya akun)
    const madrasahBebas = await prisma.madrasah.create({
      data: { nsm: `${NS}-002`, namaMadrasah: `Madrasah ${NS} B`, jenjang: 'MI', statusKepemilikan: 'Negeri', jumlahSiswa: 10, alamat: 'Jl Final B', slug: `slug-b-${NS.toLowerCase()}-${Date.now()}`, kelompok: 'MI' },
    });
    const created = await accountService.createAkun(
      { name: 'New User', email: `new-${Date.now()}@test.local`, password: 'Password123', role: 'operator', madrasahId: madrasahBebas.id },
      { userId: ctx.admin.id, ip },
    );
    expect(created.nip).toBeNull();
    const patched = await accountService.updateAkun(created.id, { status: 'nonaktif' }, { userId: ctx.admin.id, ip });
    expect(patched.status).toBe('nonaktif');
    const audit = await prisma.auditLog.findFirst({ where: { action: 'update_account', entityId: String(created.id) } });
    expect(audit).toBeTruthy();
    // duplikat email operator -> 409
    await expect(
      accountService.createAkun({ name: 'Dup', nip: String(Date.now()).slice(-12), email: created.email, password: 'Password123', role: 'admin' }, { userId: ctx.admin.id, ip }),
    ).rejects.toMatchObject({ status: 409 });
    // admin tanpa nip -> 400
    await expect(
      accountService.createAkun({ name: 'No Nip Admin', email: `nonip-${Date.now()}@test.local`, password: 'Password123', role: 'admin' }, { userId: ctx.admin.id, ip }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('Export PDF — buffer %PDF', async () => {
    const buf = await exportService.buildPdfBuffer({ periodeId: String(ctx.periode.id), kelompok: 'MI Negeri' });
    expect(Buffer.isBuffer(buf)).toBe(true);
    expect(buf.slice(0, 4).toString()).toBe('%PDF');
    expect(buf.length).toBeGreaterThan(1000);
  });

  it('Export Excel — buffer PK (xlsx)', async () => {
    const buf = await exportService.buildExcelBuffer({ periodeId: String(ctx.periode.id), kelompok: 'MI Negeri' });
    expect(Buffer.isBuffer(buf)).toBe(true);
    expect(buf.slice(0, 2).toString()).toBe('PK');
    expect(buf.length).toBeGreaterThan(1000);
  });

  it('Export multi-kelompok — PDF & Excel dengan section per kelompok', async () => {
    // Tanpa filter kelompok → satu section per kelompok yang punya madrasah aktif
    // (leaderboard memuat semua madrasah, termasuk skor 0 — konsisten dgn publik).
    // Jumlah section dihitung dari DB agar test robust terhadap data seed dev.
    const madrasahGroups = await prisma.madrasah.groupBy({
      by: ['kelompok'],
      where: { deletedAt: null },
      _count: { _all: true },
    });
    const expectedSections = madrasahGroups.filter((g) => g._count._all > 0).length;
    expect(expectedSections).toBeGreaterThanOrEqual(1);

    const bufPdf = await exportService.buildPdfBuffer({ periodeId: String(ctx.periode.id) });
    expect(Buffer.isBuffer(bufPdf)).toBe(true);
    expect(bufPdf.slice(0, 4).toString()).toBe('%PDF');

    const bufXlsx = await exportService.buildExcelBuffer({ periodeId: String(ctx.periode.id) });
    expect(bufXlsx.slice(0, 2).toString()).toBe('PK');
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(bufXlsx);
    const texts = [];
    wb.getWorksheet('Leaderboard').eachRow((row) => {
      texts.push(row.values.map((v) => String(v ?? '')).join(' | '));
    });
    const sections = texts.filter((t) => t.includes('LEADERBOARD —'));
    expect(sections.length).toBe(expectedSections);
    expect(sections.some((t) => t.includes('LEADERBOARD — MI'))).toBe(true);
    expect(texts.some((t) => t.includes('Madrasah PUBADM'))).toBe(true); // baris ranking masuk
    expect(texts.some((t) => t.includes('Periode: PUBADM/2026'))).toBe(true); // metadata
  });

  it('Export per jenjang + validasi filter kelompok/jenjang', async () => {
    const buf = await exportService.buildExcelBuffer({ periodeId: String(ctx.periode.id), jenjang: 'MI' });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);
    const texts = [];
    wb.getWorksheet('Leaderboard').eachRow((row) => {
      texts.push(row.values.map((v) => String(v ?? '')).join(' | '));
    });
    const sections = texts.filter((t) => t.includes('LEADERBOARD —'));
    expect(sections.length).toBeGreaterThanOrEqual(1);
    expect(sections.every((t) => t.includes('LEADERBOARD — MI'))).toBe(true); // hanya kelompok MI
    expect(texts.some((t) => t.includes('Madrasah PUBADM'))).toBe(true);

    await expect(
      exportService.buildPdfBuffer({ periodeId: String(ctx.periode.id), jenjang: 'SMA' }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      exportService.buildExcelBuffer({ periodeId: String(ctx.periode.id), kelompok: 'MI Negeri', jenjang: 'MI' }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('AuditLog filter + pagination (via controller)', async () => {
    const total = await prisma.auditLog.count({ where: { ipAddress: ip } });
    expect(total).toBeGreaterThanOrEqual(5);
    const req = { query: { action: 'update_bobot', page: '1', limit: '2' } };
    const res = mockRes();
    await auditLogController.list(req, res);
    expect(res.body.total).toBeGreaterThanOrEqual(1);
    expect(res.body.data.length).toBeLessThanOrEqual(2);
  });

  describe('Lifecycle periode (2026-12-10)', () => {
    const setStatus = (status) => prisma.periodePenilaian.update({ where: { id: ctx.periode.id }, data: { status } });
    const mkItem = (status) => prisma.submissionItem.create({
      data: { madrasahId: ctx.madrasah.id, indikatorId: ctx.diklat.id, periodeId: ctx.periode.id, createdById: ctx.operator.id, namaKegiatan: `LC ${status}`, status },
    });

    it('finalisasi & mulai validasi ditolak sebelum cut-off (400 INVALID_TRANSITION)', async () => {
      await setStatus('aktif'); // tanggal 2099 → efektif belum_dimulai
      await expect(periodService.finalizePeriode(ctx.periode.id, { userId: ctx.admin.id, ip }))
        .rejects.toMatchObject({ status: 400, code: 'INVALID_TRANSITION' });
      await expect(periodService.startPenyelesaianValidasi(ctx.periode.id, { userId: ctx.admin.id, ip }))
        .rejects.toMatchObject({ status: 400, code: 'INVALID_TRANSITION' });
    });

    it('finalisasi ditolak bila masih ada submission menunggu (409)', async () => {
      await setStatus('penyelesaian_validasi');
      const pending = await mkItem('menunggu');
      try {
        await expect(periodService.finalizePeriode(ctx.periode.id, { userId: ctx.admin.id, ip }))
          .rejects.toMatchObject({ status: 409, code: 'PENDING_VALIDATION' });
      } finally {
        await prisma.submissionItem.delete({ where: { id: pending.id } });
      }
    });

    it('validasi terkunci setelah finalisasi (423 PERIOD_LOCKED)', async () => {
      await setStatus('finalisasi');
      const pending = await mkItem('menunggu');
      try {
        await expect(validationService.approveSubmission({ id: pending.id, adminId: ctx.admin.id, ip }))
          .rejects.toMatchObject({ status: 423, code: 'PERIOD_LOCKED' });
        await expect(validationService.revokeSubmission({ id: ctx.item.id, adminId: ctx.admin.id, alasan: 'x', ip }))
          .rejects.toMatchObject({ status: 423, code: 'PERIOD_LOCKED' });
      } finally {
        await prisma.submissionItem.delete({ where: { id: pending.id } });
        await setStatus('penyelesaian_validasi');
      }
    });

    it('alur finalisasi → arsip → batal arsip + audit; reopen arsip harus batal arsip dulu', async () => {
      await setStatus('penyelesaian_validasi');
      await periodService.finalizePeriode(ctx.periode.id, { userId: ctx.admin.id, ip });
      const arsip = await periodService.archivePeriode(ctx.periode.id, { userId: ctx.admin.id, ip });
      expect(arsip.status).toBe('arsip');
      const audit = await prisma.auditLog.findFirst({ where: { action: 'archive_period', entityId: String(ctx.periode.id) } });
      expect(audit).toBeTruthy();
      await expect(periodService.reopenPeriode(ctx.periode.id, { alasan: 'coba', userId: ctx.admin.id, ip }))
        .rejects.toMatchObject({ status: 400 });
      await expect(periodService.archivePeriode(ctx.periode.id, { userId: ctx.admin.id, ip }))
        .rejects.toMatchObject({ status: 400, code: 'INVALID_TRANSITION' });

      const batal = await periodService.unarchivePeriode(ctx.periode.id, { userId: ctx.admin.id, ip });
      expect(batal.status).toBe('finalisasi');
      const auditBatal = await prisma.auditLog.findFirst({ where: { action: 'unarchive_period', entityId: String(ctx.periode.id) } });
      expect(auditBatal).toBeTruthy();
      await expect(periodService.unarchivePeriode(ctx.periode.id, { userId: ctx.admin.id, ip }))
        .rejects.toMatchObject({ status: 400, code: 'INVALID_TRANSITION' });
      const reopened = await periodService.reopenPeriode(ctx.periode.id, { alasan: 'koreksi arsip', userId: ctx.admin.id, ip });
      expect(reopened.status).toBe('penyelesaian_validasi');
      await setStatus('aktif');
      await prisma.bobotIndikator.updateMany({ where: { periodeId: ctx.periode.id }, data: { terkunci: false } });
    });

    it('hapus ditolak bila periode punya submission (409), periode kosong boleh dihapus', async () => {
      await expect(periodService.deletePeriode(ctx.periode.id, { userId: ctx.admin.id, ip }))
        .rejects.toMatchObject({ status: 409, code: 'PERIOD_HAS_DATA' });
      const stale = await prisma.periodePenilaian.findFirst({ where: { namaPeriode: '2102/2103' } });
      if (stale) await prisma.periodePenilaian.delete({ where: { id: stale.id } });
      const kosong = await periodService.createPeriode(
        { namaPeriode: '2102/2103', tanggalMulai: '2102-01-01', tanggalCutoff: '2102-12-31' },
        { userId: ctx.admin.id, ip },
      );
      const del = await periodService.deletePeriode(kosong.id, { userId: ctx.admin.id, ip });
      expect(del.deletedCounts.submissions).toBe(0);
    });
  });
});
