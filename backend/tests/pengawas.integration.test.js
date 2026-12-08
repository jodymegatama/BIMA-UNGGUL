/**
 * Pengawas Integration Test — scope madrasah binaan.
 * Pengawas A hanya bisa melihat & memvalidasi capaian / permintaan hapus madrasah binaannya;
 * madrasah lain → 403 NOT_BINAAN. Admin (tanpa pengawasId) tetap akses semua.
 * Data fixture: prefix E2E-PGW + periode E2E-PGW/2026 — dibersihkan sebelum & sesudah.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { prisma } from '../src/db/prisma.js';
import * as validationService from '../src/services/validationService.js';
import * as pengawasService from '../src/services/pengawasService.js';
import { notifyPengawas } from '../src/services/notificationService.js';
import { updateMadrasah } from '../src/services/madrasahService.js';
import * as accountService from '../src/services/accountService.js';
import bcrypt from 'bcryptjs';
import { dbGate } from './helpers/dbGate.js';

const NS = 'E2E-PGW';
const ip = '127.0.0.1-pgw';

async function cleanup() {
  const per = await prisma.periodePenilaian.findFirst({ where: { namaPeriode: `${NS}/2026` } });
  if (per) {
    await prisma.validation.deleteMany({ where: { submissionItem: { periodeId: per.id } } }).catch(() => {});
    await prisma.deleteRequest.deleteMany({ where: { submissionItem: { periodeId: per.id } } }).catch(() => {});
    await prisma.submissionItem.deleteMany({ where: { periodeId: per.id } }).catch(() => {});
    await prisma.periodePenilaian.deleteMany({ where: { id: per.id } }).catch(() => {});
  }
  await prisma.madrasah.deleteMany({ where: { nsm: { startsWith: NS } } }).catch(() => {});
  await prisma.user.deleteMany({ where: { OR: [{ nip: { startsWith: NS } }, { email: { contains: '@pgw.test.local' } }] } }).catch(() => {});
  await prisma.auditLog.deleteMany({ where: { ipAddress: ip } }).catch(() => {});
}

describe.skipIf(!dbGate())('Pengawas scope binaan (E2E-PGW)', () => {
  let ctx;

  beforeAll(async () => {
    await cleanup();
    const periode = await prisma.periodePenilaian.create({
      data: { namaPeriode: `${NS}/2026`, tahunCapaian: 2026, tanggalMulai: new Date('2026-01-01'), tanggalCutoff: new Date('2026-12-31'), status: 'aktif' },
    });
    const diklat = await prisma.indikator.findFirst({ where: { slug: 'diklat' } });
    if (!diklat) throw new Error('Indikator diklat belum seeded.');
    const mk = (nip, name) => prisma.user.create({ data: { nip, password: 'hash', name, role: 'pengawas', status: 'aktif' } });
    const pengawasA = await mk(`${NS}-A`, 'Pengawas A');
    const pengawasB = await mk(`${NS}-B`, 'Pengawas B');
    const mkMadrasah = (suffix, pengawasId) => prisma.madrasah.create({
      data: {
        nsm: `${NS}-${suffix}`, namaMadrasah: `Madrasah ${NS} ${suffix}`, jenjang: 'MI', statusKepemilikan: 'Swasta',
        alamat: 'Jl Test', slug: `madrasah-${NS.toLowerCase()}-${suffix}-${Date.now()}`, kelompok: 'MI', pengawasId,
      },
    });
    const binaanA = await mkMadrasah('A1', pengawasA.id);
    const binaanB = await mkMadrasah('B1', pengawasB.id);
    const operatorA = await prisma.user.create({
      data: { password: 'hash', name: 'Operator A1', email: `op-a1-${Date.now()}@pgw.test.local`, role: 'operator', status: 'aktif', madrasahId: binaanA.id },
    });
    ctx = { periode, diklat, pengawasA, pengawasB, binaanA, binaanB, operatorA };
  });

  afterAll(cleanup);

  const menunggu = (madrasahId, status = 'menunggu') => prisma.submissionItem.create({
    data: {
      madrasahId, indikatorId: ctx.diklat.id, periodeId: ctx.periode.id, createdById: ctx.operatorA.id,
      namaKegiatan: `Kegiatan ${NS} ${Math.random().toString(36).slice(2, 8)}`, institusi: 'Instansi', linkBukti: 'https://example.com/b.pdf', status,
    },
  });

  it('queue pengawas hanya berisi madrasah binaannya', async () => {
    const own = await menunggu(ctx.binaanA.id);
    const other = await menunggu(ctx.binaanB.id);
    const q = await validationService.getValidasiQueue({ status: 'menunggu', periodeId: String(ctx.periode.id) }, { pengawasId: ctx.pengawasA.id });
    const ids = q.data.map((d) => d.id);
    expect(ids).toContain(own.id);
    expect(ids).not.toContain(other.id);
    // Admin (tanpa scope) melihat keduanya
    const all = await validationService.getValidasiQueue({ status: 'menunggu', periodeId: String(ctx.periode.id) });
    expect(all.data.map((d) => d.id)).toEqual(expect.arrayContaining([own.id, other.id]));
  });

  it('antrean menunggu: terlama dulu, filter indikator slug, cari nama madrasah', async () => {
    const lama = await menunggu(ctx.binaanA.id);
    await prisma.submissionItem.update({ where: { id: lama.id }, data: { createdAt: new Date('2026-01-02') } });
    const base = { status: 'menunggu', periodeId: String(ctx.periode.id) };
    const q = await validationService.getValidasiQueue(base);
    expect(q.data[0].id).toBe(lama.id);
    expect(q.data[0].skorPreview).toEqual(expect.objectContaining({ delta: expect.any(Number), tanpaBobot: expect.any(Boolean) }));
    const created = q.data.map((d) => +new Date(d.createdAt));
    expect(created).toEqual([...created].sort((a, b) => a - b));

    const bySlug = await validationService.getValidasiQueue({ ...base, indikator: 'diklat' });
    expect(bySlug.data.length).toBe(q.data.length);
    const lain = await validationService.getValidasiQueue({ ...base, indikator: 'slug-tidak-ada' });
    expect(lain.data).toHaveLength(0);

    const byNama = await validationService.getValidasiQueue({ ...base, q: `Madrasah ${NS} B1` });
    expect(byNama.data.length).toBeGreaterThan(0);
    expect(byNama.data.every((d) => d.madrasah.id === ctx.binaanB.id)).toBe(true);
  });

  it('approve binaan sendiri sukses + Validation tercatat atas nama pengawas', async () => {
    const item = await menunggu(ctx.binaanA.id);
    await validationService.approveSubmission({ id: item.id, adminId: ctx.pengawasA.id, pengawasId: ctx.pengawasA.id, ip });
    const v = await prisma.validation.findFirst({ where: { submissionItemId: item.id } });
    expect(v.validatorId).toBe(ctx.pengawasA.id);
    const notif = await prisma.notification.findFirst({ where: { userId: ctx.operatorA.id, tipe: 'submission_approved' }, orderBy: { createdAt: 'desc' } });
    expect(notif.pesan).toContain('Pengawas');
  });

  it('approve/reject/revoke madrasah lain → 403 NOT_BINAAN, data tidak berubah', async () => {
    const item = await menunggu(ctx.binaanB.id);
    const args = { id: item.id, adminId: ctx.pengawasA.id, pengawasId: ctx.pengawasA.id, alasan: 'x', ip };
    await expect(validationService.approveSubmission(args)).rejects.toMatchObject({ status: 403, code: 'NOT_BINAAN' });
    await expect(validationService.rejectSubmission(args)).rejects.toMatchObject({ status: 403, code: 'NOT_BINAAN' });
    const after = await prisma.submissionItem.findUnique({ where: { id: item.id } });
    expect(after.status).toBe('menunggu');
    const approved = await menunggu(ctx.binaanB.id, 'disetujui');
    await expect(validationService.revokeSubmission({ ...args, id: approved.id })).rejects.toMatchObject({ status: 403 });
  });

  it('permintaan hapus: scope + 403 di luar binaan', async () => {
    const own = await menunggu(ctx.binaanA.id, 'disetujui');
    const other = await menunggu(ctx.binaanB.id, 'disetujui');
    const reqOwn = await prisma.deleteRequest.create({ data: { submissionItemId: own.id, requestedById: ctx.operatorA.id, alasan: 'dobel', status: 'menunggu' } });
    const reqOther = await prisma.deleteRequest.create({ data: { submissionItemId: other.id, requestedById: ctx.operatorA.id, alasan: 'dobel', status: 'menunggu' } });

    const q = await validationService.getDeleteRequestsQueue({ status: 'menunggu' }, { pengawasId: ctx.pengawasA.id });
    expect(q.data.map((d) => d.id)).toContain(reqOwn.id);
    expect(q.data.map((d) => d.id)).not.toContain(reqOther.id);

    await expect(validationService.approveDeleteRequest({ id: reqOther.id, adminId: ctx.pengawasA.id, pengawasId: ctx.pengawasA.id, ip }))
      .rejects.toMatchObject({ status: 403 });
    await expect(validationService.rejectDeleteRequest({ id: reqOther.id, adminId: ctx.pengawasA.id, pengawasId: ctx.pengawasA.id, alasan: 'x', ip }))
      .rejects.toMatchObject({ status: 403 });
    await validationService.approveDeleteRequest({ id: reqOwn.id, adminId: ctx.pengawasA.id, pengawasId: ctx.pengawasA.id, ip });
    expect((await prisma.submissionItem.findUnique({ where: { id: own.id } })).deletedAt).not.toBeNull();
  });

  it('notifyPengawas → ke pengawas pembina; madrasah tanpa pengawas aktif → ke semua admin', async () => {
    await notifyPengawas(ctx.binaanA.id, 'submission_baru', (n) => `1 capaian dari ${n}`);
    const notif = await prisma.notification.findFirst({ where: { userId: ctx.pengawasA.id, tipe: 'submission_baru' } });
    expect(notif.pesan).toContain(ctx.binaanA.namaMadrasah);
    // madrasah tanpa pengawas → semua admin aktif yang diberi tahu
    const tanpa = await prisma.madrasah.create({
      data: { nsm: `${NS}-X`, namaMadrasah: 'Tanpa Pengawas', jenjang: 'MI', statusKepemilikan: 'Swasta', alamat: '-', slug: `tanpa-${Date.now()}`, kelompok: 'MI' },
    });
    const marker = `${NS} marker ${Date.now()}`;
    const admins = await prisma.user.count({ where: { role: 'admin', status: 'aktif' } });
    try {
      expect(await notifyPengawas(tanpa.id, 'submission_baru', () => marker)).toBe(admins);
      const sent = await prisma.notification.findMany({ where: { pesan: { contains: marker } }, include: { user: { select: { role: true } } } });
      expect(sent).toHaveLength(admins);
      expect(sent.every((n) => n.user.role === 'admin')).toBe(true);
      expect(sent.some((n) => n.userId === ctx.pengawasA.id)).toBe(false);
    } finally {
      await prisma.notification.deleteMany({ where: { pesan: { contains: marker } } });
    }
  });

  it('listBinaan & detail: hanya binaan, detail madrasah lain → 403', async () => {
    const res = await pengawasService.listBinaan(ctx.pengawasA.id, { periodeId: String(ctx.periode.id) });
    expect(res.data.map((m) => m.id)).toEqual([ctx.binaanA.id]);
    expect(res.data[0].akunOperator).toBe('aktif');
    await expect(pengawasService.getBinaanDetail(ctx.pengawasA.id, ctx.binaanB.id, { periodeId: String(ctx.periode.id) }))
      .rejects.toMatchObject({ status: 403 });
    const riwayat = await pengawasService.getRiwayatValidasi(ctx.pengawasA.id);
    expect(riwayat.total).toBeGreaterThanOrEqual(1);
  });

  it('monitoring admin menghitung binaan & antrean per pengawas', async () => {
    const res = await pengawasService.listPengawasMonitoring();
    const a = res.data.find((p) => p.id === ctx.pengawasA.id);
    const b = res.data.find((p) => p.id === ctx.pengawasB.id);
    expect(a.binaan).toBe(1);
    expect(b.menunggu).toBeGreaterThanOrEqual(1);
    expect(a.validasi30Hari).toBeGreaterThanOrEqual(1);
  });

  it('admin memindah & melepas penugasan pengawas (updateMadrasah)', async () => {
    const opts = { userId: ctx.pengawasA.id, ip };
    const moved = await updateMadrasah(ctx.binaanB.id, { pengawasId: ctx.pengawasA.id }, opts);
    expect(moved.pengawasId).toBe(ctx.pengawasA.id);
    const lepas = await updateMadrasah(ctx.binaanB.id, { pengawasId: null }, opts);
    expect(lepas.pengawasId).toBeNull();
    // bukan akun pengawas (operator) → 400
    await expect(updateMadrasah(ctx.binaanB.id, { pengawasId: ctx.operatorA.id }, opts)).rejects.toMatchObject({ status: 400, code: 'INVALID_PENGAWAS' });
    await updateMadrasah(ctx.binaanB.id, { pengawasId: ctx.pengawasB.id }, opts);
  });

  it('manajemen akun: filter role, buat pengawas (password awal = NIP), ganti role diblok bila punya binaan', async () => {
    const opts = { userId: ctx.pengawasA.id, ip };
    const list = await accountService.listAkun({ role: 'pengawas', q: NS, limit: '100' });
    expect(list.data.every((u) => u.role === 'pengawas')).toBe(true);
    expect(list.data.find((u) => u.id === ctx.pengawasA.id)._count.madrasahBinaan).toBeGreaterThanOrEqual(1);
    await expect(accountService.listAkun({ role: 'juri' })).rejects.toMatchObject({ status: 400, code: 'INVALID_ROLE' });

    const nip = `19${String(Date.now()).slice(-16)}`;
    const created = await accountService.createAkun({ name: 'Pengawas Baru', nip, email: `baru-${Date.now()}@pgw.test.local`, role: 'pengawas' }, opts);
    expect(created).toMatchObject({ role: 'pengawas', mustChangePassword: true, madrasahId: null });
    const row = await prisma.user.findUnique({ where: { id: created.id } });
    expect(await bcrypt.compare(nip, row.password)).toBe(true);

    await expect(accountService.updateAkun(ctx.pengawasA.id, { role: 'admin' }, opts)).rejects.toMatchObject({ status: 409, code: 'HAS_BINAAN' });
    const demoted = await accountService.updateAkun(created.id, { role: 'admin' }, opts);
    expect(demoted.role).toBe('admin');
  });
});

describe('statusAkunOperator', () => {
  it('memetakan status akun operator', () => {
    const f = pengawasService.statusAkunOperator;
    expect(f([])).toBe('belum_ada');
    expect(f([{ role: 'operator', status: 'aktif', mustChangePassword: true }])).toBe('belum_login');
    expect(f([{ role: 'operator', status: 'aktif', mustChangePassword: false }])).toBe('aktif');
    expect(f([{ role: 'operator', status: 'nonaktif', mustChangePassword: false }])).toBe('nonaktif');
  });
});
