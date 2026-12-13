/**
 * Ubah profil sendiri (PATCH /api/auth/profile): nama, email, telepon.
 * Fixture: user ber-NIP prefix UPRF, dibersihkan sebelum + sesudah.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { dbGate } from './helpers/dbGate.js';

const NS = 'UPRF';
const NIP_A = `${NS}00000001`;
const NIP_B = `${NS}00000002`;
const PASS = 'Lama12345';

async function cleanup() {
  const users = await prisma.user.findMany({ where: { nip: { startsWith: NS } }, select: { id: true } });
  const ids = users.map((u) => u.id);
  if (ids.length) await prisma.auditLog.deleteMany({ where: { userId: { in: ids } } });
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
}

async function makeUser(nip, extra = {}) {
  return prisma.user.create({
    data: { nip, name: `Test ${nip}`, role: 'pengawas', status: 'aktif', password: await bcrypt.hash(PASS, 10), ...extra },
  });
}

const patch = (token, body) => request(app).patch('/api/auth/profile').set('Authorization', `Bearer ${token}`).send(body);

describe.skipIf(!dbGate())('PATCH /api/auth/profile', () => {
  let token;
  beforeAll(async () => {
    await cleanup();
    await makeUser(NIP_A);
    await makeUser(NIP_B, { email: 'uprf-b@example.com' });
    token = (await request(app).post('/api/auth/login').send({ nip: NIP_A, password: PASS })).body.accessToken;
  });
  afterAll(cleanup);

  it('tanpa token -> 401', async () => {
    await request(app).patch('/api/auth/profile').send({ name: 'Budi Santoso' }).expect(401);
  });

  it('simpan nama, email, telepon (dinormalkan) dan kembalikan user', async () => {
    const res = await patch(token, { name: '  Budi   Santoso ', email: 'Budi@Example.com', telepon: '0812-3456 7890' }).expect(200);
    expect(res.body.user).toMatchObject({ name: 'Budi Santoso', email: 'budi@example.com', telepon: '081234567890' });
  });

  it('email & telepon boleh dikosongkan', async () => {
    const res = await patch(token, { name: 'Budi Santoso', email: '', telepon: '' }).expect(200);
    expect(res.body.user.email).toBeNull();
    expect(res.body.user.telepon).toBeNull();
  });

  it('validasi: nama pendek, email salah, email dipakai user lain, telepon salah', async () => {
    expect((await patch(token, { name: 'Bu' }).expect(400)).body.code).toBe('INVALID_NAME');
    expect((await patch(token, { name: 'Budi Santoso', email: 'bukan-email' }).expect(400)).body.code).toBe('INVALID_EMAIL');
    expect((await patch(token, { name: 'Budi Santoso', email: 'uprf-b@example.com' }).expect(400)).body.code).toBe('DUPLICATE_EMAIL');
    expect((await patch(token, { name: 'Budi Santoso', telepon: '12ab' }).expect(400)).body.code).toBe('INVALID_TELEPON');
  });

  it('email sendiri tidak dianggap duplikat', async () => {
    await patch(token, { name: 'Budi Santoso', email: 'sendiri@example.com' }).expect(200);
    await patch(token, { name: 'Budi Santoso', email: 'sendiri@example.com' }).expect(200);
  });
});
