/**
 * Ubah password oleh user yang sudah login (POST /api/auth/change-password):
 * validasi, penolakan password sama, pencabutan sesi perangkat lain lewat
 * tokenVersion, dan rate limit per akun.
 * Fixture: user ber-NIP prefix CHPW, dibersihkan sebelum + sesudah.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { dbGate } from './helpers/dbGate.js';

const NS = 'CHPW';
const NIP_A = `${NS}00000001`;
const NIP_B = `${NS}00000002`;
const PASS = 'Lama12345';
const NEW_PASS = 'Baru67890';

async function cleanup() {
  const users = await prisma.user.findMany({ where: { nip: { startsWith: NS } }, select: { id: true } });
  const ids = users.map((u) => u.id);
  if (ids.length) await prisma.auditLog.deleteMany({ where: { userId: { in: ids } } });
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
}

async function makeUser(nip) {
  return prisma.user.create({
    data: { nip, name: `Test ${nip}`, role: 'pengawas', status: 'aktif', password: await bcrypt.hash(PASS, 10) },
  });
}

async function login(nip, password) {
  const res = await request(app).post('/api/auth/login').send({ nip, password });
  const cookie = (res.headers['set-cookie'] || []).find((c) => c.startsWith('refreshToken='));
  return { res, token: res.body.accessToken, cookie: cookie?.split(';')[0] };
}

const change = (token, currentPassword, newPassword) =>
  request(app).post('/api/auth/change-password').set('Authorization', `Bearer ${token}`).send({ currentPassword, newPassword });

describe.skipIf(!dbGate())('POST /api/auth/change-password', () => {
  beforeAll(async () => {
    await cleanup();
    await makeUser(NIP_A);
    await makeUser(NIP_B);
  });
  afterAll(async () => {
    await cleanup();
  });

  it('password saat ini salah -> 400 INVALID_CURRENT_PASSWORD', async () => {
    const { token } = await login(NIP_A, PASS);
    const res = await change(token, 'Salah12345', NEW_PASS).expect(400);
    expect(res.body.code).toBe('INVALID_CURRENT_PASSWORD');
  });

  it('password baru sama dengan yang lama -> 400 SAME_AS_CURRENT', async () => {
    const { token } = await login(NIP_A, PASS);
    const res = await change(token, PASS, PASS).expect(400);
    expect(res.body.code).toBe('SAME_AS_CURRENT');
  });

  it('berhasil: perangkat ini tetap login, perangkat lain dicabut, password baru dipakai', async () => {
    const other = await login(NIP_A, PASS); // "perangkat lain"
    const self = await login(NIP_A, PASS);

    const res = await change(self.token, PASS, NEW_PASS).expect(200);
    expect(res.body.accessToken).toBeTruthy();
    const newCookie = (res.headers['set-cookie'] || []).find((c) => c.startsWith('refreshToken='))?.split(';')[0];
    expect(newCookie).toBeTruthy();

    // Refresh token baru dari respons tetap valid.
    await request(app).post('/api/auth/refresh').set('Cookie', newCookie).expect(200);

    // Refresh token perangkat lain (versi lama) ditolak.
    const revoked = await request(app).post('/api/auth/refresh').set('Cookie', other.cookie).expect(401);
    expect(revoked.body.code).toBe('SESSION_REVOKED');

    // Password lama tidak berlaku, password baru berlaku.
    expect((await login(NIP_A, PASS)).res.status).toBe(401);
    expect((await login(NIP_A, NEW_PASS)).res.status).toBe(200);

    const audit = await prisma.auditLog.findFirst({ where: { action: 'change_password', user: { nip: NIP_A } } });
    expect(audit).toBeTruthy();
  });

  it('refresh token tanpa tv (terbit sebelum fitur ini) tetap valid selama password belum diganti', async () => {
    const jwt = (await import('jsonwebtoken')).default;
    const { AUTH_CONFIG } = await import('../src/constants/auth.constants.js');
    const user = await prisma.user.findUnique({ where: { nip: NIP_B } });
    const legacy = jwt.sign({ userId: user.id }, AUTH_CONFIG.REFRESH_SECRET, { expiresIn: '1h', algorithm: 'HS256' });
    await request(app).post('/api/auth/refresh').set('Cookie', `refreshToken=${legacy}`).expect(200);
  });

  it('gagal ke-6 dalam 15 menit -> 429 TOO_MANY_ATTEMPTS', async () => {
    const { token } = await login(NIP_B, PASS);
    for (let i = 0; i < 5; i++) await change(token, 'Salah12345', NEW_PASS).expect(400);
    const res = await change(token, PASS, NEW_PASS).expect(429);
    expect(res.body.code).toBe('TOO_MANY_ATTEMPTS');
  });
});
