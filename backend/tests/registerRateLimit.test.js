/**
 * /api/auth/register dibatasi 10 permintaan/jam/IP (registerLimiter di app.js).
 * Body sengaja tidak valid → 400 tanpa menyentuh DB; permintaan ke-11 harus 429.
 * File terpisah: state limiter in-memory per worker tidak mengganggu test register lain.
 */
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';

describe('rate limit pendaftaran', () => {
  it('permintaan ke-11 dalam 1 jam → 429 TOO_MANY_REGISTRATIONS', async () => {
    for (let i = 0; i < 10; i++) {
      const res = await request(app).post('/api/auth/register').send({});
      expect(res.status).not.toBe(429);
    }
    const blocked = await request(app).post('/api/auth/register').send({});
    expect(blocked.status).toBe(429);
    expect(blocked.body.code).toBe('TOO_MANY_REGISTRATIONS');
    // endpoint lain tidak ikut terblokir
    const login = await request(app).post('/api/auth/login').send({});
    expect(login.status).not.toBe(429);
  });
});
