import { describe, it, expect, afterAll } from 'vitest';
import { prisma } from '../src/db/prisma.js';
import * as service from '../src/services/pengumumanService.js';
import { dbGate } from './helpers/dbGate.js';

const NS = 'E2E-PGM';
const HARI = 86400000;

describe.skipIf(!dbGate())('pengumuman', () => {
  let admin;
  const actor = async () => {
    admin ??= await prisma.user.create({ data: { nip: `${NS}-ADMIN`, password: 'hash', name: NS, role: 'admin', status: 'aktif' } });
    return { userId: admin.id, ip: NS };
  };
  const isian = (selisihMulai, selisihSelesai, penerima) => ({
    judul: `${NS} ${penerima}`,
    isi: 'isi',
    penerima,
    mulaiTayang: new Date(Date.now() + selisihMulai * HARI).toISOString(),
    selesaiTayang: new Date(Date.now() + selisihSelesai * HARI).toISOString(),
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { ipAddress: NS } });
    await prisma.pengumuman.deleteMany({ where: { judul: { startsWith: NS } } });
    await prisma.user.deleteMany({ where: { nip: `${NS}-ADMIN` } });
  });

  it('menyaring penerima dan masa tayang, soft delete menghilangkan', async () => {
    const a = await actor();
    const tayang = await service.buat(isian(-1, 2, 'operator'), a);
    const usai = await service.buat(isian(-5, -1, 'semua'), a);
    const nanti = await service.buat(isian(1, 2, 'semua'), a);
    const pengawas = await service.buat(isian(-1, 2, 'pengawas'), a);

    const operator = await service.listUntuk('operator');
    const punya = (id) => operator.find((r) => r.id === id);
    expect(punya(tayang.id).tayang).toBe(true);
    expect(punya(usai.id).tayang).toBe(false);
    expect(punya(nanti.id)).toBeUndefined();
    expect(punya(pengawas.id)).toBeUndefined();

    await service.hapus(tayang.id, a);
    expect((await service.listUntuk('operator')).some((r) => r.id === tayang.id)).toBe(false);
    await expect(service.ubah(tayang.id, { judul: `${NS} x` }, a)).rejects.toMatchObject({ status: 404 });
  });

  it('membuang HTML berbahaya, menyimpan format', async () => {
    const a = await actor();
    const row = await service.buat({
      ...isian(-1, 2, 'semua'),
      isi: '<h3>Judul</h3><p onclick="x()"><strong>tebal</strong><script>alert(1)</script><img src=x onerror=y> <a href="javascript:alert(1)">a</a> <a href="https://x.id">b</a></p>',
    }, a);
    expect(row.isi).toContain('<h3>Judul</h3><p><strong>tebal</strong>');
    expect(row.isi).toContain('<a href="https://x.id" target="_blank" rel="noopener noreferrer">b</a>');
    expect(row.isi).not.toMatch(/script|onclick|onerror|javascript:|<img|alert/);
    expect(() => service.buat({ ...isian(0, 1, 'semua'), isi: '<p></p>' }, a)).toThrow('Isi wajib');
  });

  it('menolak isian tidak sah', async () => {
    const a = await actor();
    for (const salah of [{ judul: ' ' }, { isi: '' }, { penerima: 'admin' }, { selesaiTayang: null }]) {
      expect(() => service.buat({ ...isian(0, 1, 'semua'), ...salah }, a)).toThrow();
    }
    expect(() => service.buat(isian(2, 1, 'semua'), a)).toThrow('Selesai tayang');
  });
});
