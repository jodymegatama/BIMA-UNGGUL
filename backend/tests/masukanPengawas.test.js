/** Aturan masukan Pengawas (2026-12): JP diklat, tingkat penghargaan individu, akreditasi, batas jenjang. */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { prisma } from '../src/db/prisma.js';
import { validateItem, saveItems, disembunyikan } from '../src/services/submissionService.js';
import { computeSkorBreakdown } from '../src/services/scoringService.js';
import { dbGate } from './helpers/dbGate.js';

const dasar = { namaKegiatan: 'A', institusi: 'B', namaPeserta: 'C', statusPegawai: 'asn', linkBukti: 'https://x.id/a' };

describe('aturan field', () => {
  it('indikator di luar jenjang disembunyikan, kecuali yang sudah disetujui', () => {
    expect(disembunyikan('siswa_lanjutan_unggulan', 'MI', 'ditolak')).toBe(true);
    expect(disembunyikan('siswa_lanjutan_unggulan', 'MA', 'ditolak')).toBe(false);
    expect(disembunyikan('rapor_rata_rata', 'RA', null)).toBe(true);
    expect(disembunyikan('rapor_rata_rata', 'RA', 'disetujui')).toBe(false);
    expect(disembunyikan('diklat', 'RA', 'ditolak')).toBe(false);
  });

  it('diklat wajib JP minimal 20', () => {
    expect(validateItem('diklat', dasar)).toEqual([expect.objectContaining({ field: 'jp' })]);
    expect(validateItem('diklat', { ...dasar, jp: 19 })).toHaveLength(1);
    expect(validateItem('diklat', { ...dasar, jp: 20 })).toEqual([]);
  });

  it('penghargaan individu dinilai per tingkat, kecamatan = 5', () => {
    expect(validateItem('penghargaan_individu', dasar)).toEqual([expect.objectContaining({ field: 'tingkatWilayah' })]);
    const item = { indikatorId: 1, tingkatWilayah: 'kecamatan', indikator: { slug: 'penghargaan_individu', tipeFormula: 'per_tingkat_wilayah' } };
    expect(computeSkorBreakdown([item], [{ indikatorId: 1, bobotTingkatWilayah: { kecamatan: 5 } }]).totalScore).toBe(5);
  });
});

(dbGate() ? describe : describe.skip)('jenjang & akreditasi', () => {
  const NS = `MP${Date.now()}`;
  const ctx = {};
  const simpan = (slug, m, items) => saveItems({
    indikatorId: ctx.ind[slug], kodeSlug: slug, items, targetStatus: 'draft',
    userId: ctx.user.id, madrasahId: m.id, ip: '127.0.0.1',
  });

  beforeAll(async () => {
    ctx.ind = Object.fromEntries((await prisma.indikator.findMany()).map((i) => [i.slug, i.id]));
    const buat = (jenjang, n) => prisma.madrasah.create({
      data: { nsm: `${NS}${n}`.slice(-12), namaMadrasah: `${NS} ${jenjang}`, jenjang, kelompok: jenjang, statusKepemilikan: 'Swasta', alamat: 'x', slug: `${NS}-${n}`.toLowerCase() },
    });
    ctx.ra = await buat('RA', 1);
    ctx.mi = await buat('MI', 2);
    ctx.user = await prisma.user.create({ data: { name: NS, password: 'x', role: 'operator', status: 'aktif' } });
    const now = Date.now();
    ctx.periode = await prisma.periodePenilaian.create({
      data: { namaPeriode: NS, tahunCapaian: 2026, tanggalMulai: new Date(now - 1000), tanggalCutoff: new Date(now + 3600_000), status: 'aktif' },
    });
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { userId: ctx.user?.id } });
    await prisma.periodePenilaian.deleteMany({ where: { namaPeriode: NS } });
    await prisma.user.deleteMany({ where: { name: NS } });
    await prisma.madrasah.deleteMany({ where: { namaMadrasah: { startsWith: NS } } });
  });

  it('RA tidak mengisi nilai > 85; hanya MA mengisi lanjutan unggulan', async () => {
    await expect(simpan('rapor_rata_rata', ctx.ra, [{ pembilang: 1, penyebut: 2 }])).rejects.toMatchObject({ code: 'JENJANG_TIDAK_BERLAKU' });
    await expect(simpan('siswa_lanjutan_unggulan', ctx.mi, [{ namaKegiatan: 'A' }])).rejects.toMatchObject({ code: 'JENJANG_TIDAK_BERLAKU' });
  });

  it('akreditasi dikunci nasional dan hanya satu per periode', async () => {
    const r = await simpan('penghargaan_institusi', ctx.mi, [{ akreditasi: true, tingkatWilayah: 'kabupaten' }]);
    expect(r.data[0]).toMatchObject({ akreditasi: true, tingkatWilayah: 'nasional' });
    await simpan('penghargaan_institusi', ctx.mi, [{ id: r.data[0].id, akreditasi: true }]); // edit baris itu sendiri boleh
    await expect(simpan('penghargaan_institusi', ctx.mi, [{ akreditasi: true }])).rejects.toMatchObject({ code: 'AKREDITASI_GANDA' });
  });
});
