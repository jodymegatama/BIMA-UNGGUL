/**
 * Auth Service — BIMA UNGGUL
 * Login operator memakai NSM (Nomor Statistik Madrasah), admin memakai NIP.
 * Password awal operator = NSM dan wajib diganti saat login pertama.
 */

import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../db/prisma.js';
import { AUTH_CONFIG } from '../constants/auth.constants.js';
import { KELOMPOKS_LIST } from '../constants/periode.constants.js';
import { HttpError } from '../utils/httpError.js';

const NSM_RE = /^\d{12}$/;

/**
 * Hash password menggunakan bcryptjs (async)
 */
export async function hashPassword(password) {
  try {
    return await bcrypt.hash(password, AUTH_CONFIG.BCRYPT_ROUNDS);
  } catch (err) {
    throw new Error(`Password hashing failed: ${err.message}`, { cause: err });
  }
}

/**
 * Compare plaintext password dengan hash
 */
export async function comparePassword(password, hash) {
  try {
    return await bcrypt.compare(password, hash);
  } catch (err) {
    throw new Error(`Password comparison failed: ${err.message}`, { cause: err });
  }
}

export function generateAccessToken(payload) {
  try {
    return jwt.sign(payload, AUTH_CONFIG.JWT_SECRET, {
      expiresIn: AUTH_CONFIG.ACCESS_TOKEN_EXPIRY,
      algorithm: 'HS256',
    });
  } catch (err) {
    throw new Error(`Access token generation failed: ${err.message}`, { cause: err });
  }
}

export function generateRefreshToken(payload) {
  try {
    return jwt.sign(payload, AUTH_CONFIG.REFRESH_SECRET, {
      expiresIn: AUTH_CONFIG.REFRESH_TOKEN_EXPIRY,
      algorithm: 'HS256',
    });
  } catch (err) {
    throw new Error(`Refresh token generation failed: ${err.message}`, { cause: err });
  }
}

export function verifyRefreshToken(token) {
  try {
    return jwt.verify(token, AUTH_CONFIG.REFRESH_SECRET);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new Error('Refresh token sudah kadaluarsa', { cause: err });
    }
    throw new Error('Refresh token tidak valid', { cause: err });
  }
}

/** Normalisasi NSM: hanya digit, buang spasi/titik/strip. */
export function normalizeNsm(input) {
  return String(input ?? '').replace(/[\s.-]/g, '');
}

/**
 * Generate slug dari nama madrasah
 */
export function generateSlug(nama) {
  return String(nama || '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w-]/g, '');
}

/**
 * Kelompok mengikuti jenjang; Negeri dan Swasta berada pada ranking yang sama.
 */
export function deriveKelompok(jenjang) {
  if (!KELOMPOKS_LIST.includes(jenjang)) throw new HttpError(400, 'INVALID_JENJANG', 'Jenjang harus RA/MI/MTs/MA');
  return jenjang;
}

/**
 * Validate password strength
 */
export function validatePassword(password) {
  if (!password || password.length < AUTH_CONFIG.PASSWORD_MIN_LENGTH) {
    return { valid: false, error: `Password minimal ${AUTH_CONFIG.PASSWORD_MIN_LENGTH} karakter` };
  }
  if (!AUTH_CONFIG.PASSWORD_REGEX.test(password)) {
    return { valid: false, error: AUTH_CONFIG.PASSWORD_ERROR_MESSAGE };
  }
  return { valid: true };
}

/**
 * Validasi NSM: 12 digit, ada di data master, dan belum dipakai akun operator lain.
 * @param {string} nsm
 * @param {number|null} excludeUserId — untuk edit akun
 * @returns {Promise<{valid:boolean,error?:string,madrasah?:object}>}
 */
export async function validateNsm(nsm, excludeUserId = null) {
  const normalized = normalizeNsm(nsm);
  if (!normalized) return { valid: false, error: 'NSM wajib diisi' };
  if (!NSM_RE.test(normalized)) return { valid: false, error: 'NSM harus 12 digit angka' };

  const madrasah = await prisma.madrasah.findFirst({
    where: { nsm: normalized, deletedAt: null },
    select: { id: true, nsm: true, namaMadrasah: true, jenjang: true, kelompok: true, statusKepemilikan: true, alamat: true, kecamatan: true, slug: true },
  });
  if (!madrasah) return { valid: false, error: 'NSM tidak terdaftar pada data madrasah' };

  const claimed = await prisma.user.findFirst({
    where: {
      madrasahId: madrasah.id,
      ...(excludeUserId ? { NOT: { id: excludeUserId } } : {}),
    },
    select: { id: true },
  });
  if (claimed) return { valid: false, error: 'NSM ini sudah dipakai akun operator lain' };

  return { valid: true, madrasah };
}

/**
 * Validasi email opsional (kontak, bukan identitas login).
 */
export async function validateEmail(email, excludeUserId = null) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized) return { valid: true, email: null };

  const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+[.][A-Za-z]{2,}$/;
  if (!EMAIL_RE.test(normalized)) return { valid: false, error: 'Format email tidak valid' };

  const existing = await prisma.user.findFirst({
    where: { email: normalized, ...(excludeUserId ? { NOT: { id: excludeUserId } } : {}) },
    select: { id: true },
  });
  if (existing) return { valid: false, error: 'Email sudah terdaftar' };

  return { valid: true, email: normalized };
}

/**
 * Create user operator baru dengan status "menunggu".
 * Password awal = NSM (wajib diganti setelah login pertama).
 */
export async function createPendingUser({ name, nsm, email, password, telepon }) {
  try {
    const normalizedNsm = normalizeNsm(nsm);
    const madrasah = await prisma.madrasah.findFirst({ where: { nsm: normalizedNsm, deletedAt: null } });
    if (!madrasah) throw new HttpError(400, 'INVALID_NSM', 'NSM tidak terdaftar pada data madrasah');

    const passwordHash = await hashPassword(password || normalizedNsm);

    const user = await prisma.user.create({
      data: {
        name,
        email: email ? String(email).trim().toLowerCase() : null,
        password: passwordHash,
        telepon: telepon || null,
        role: 'operator',
        status: 'menunggu',
        madrasahId: madrasah.id,
        mustChangePassword: true,
      },
      select: {
        id: true, name: true, email: true, telepon: true, role: true, status: true, madrasahId: true, createdAt: true,
        madrasah: { select: { id: true, nsm: true, namaMadrasah: true } },
      },
    });

    return user;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new Error(`User creation failed: ${err.message}`, { cause: err });
  }
}

/**
 * Approve user operator: aktifkan akun yang sudah tertaut ke madrasah (NSM).
 */
export async function approveUserAccount(userId) {
  try {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new HttpError(404, 'USER_NOT_FOUND', 'User tidak ditemukan');
    if (user.status !== 'menunggu') throw new HttpError(400, 'INVALID_USER_STATUS', `User bukan dalam status menunggu (current: ${user.status})`);
    if (user.role !== 'operator') throw new HttpError(400, 'INVALID_USER_ROLE', 'Hanya operator yang bisa di-approve');
    if (!user.madrasahId) throw new HttpError(400, 'MISSING_MADRASAH', 'Akun belum terhubung ke madrasah (NSM)');

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: { status: 'aktif', madrasahData: null },
      select: {
        id: true, nip: true, name: true, email: true, role: true, status: true, madrasahId: true, createdAt: true,
        madrasah: { select: { id: true, nsm: true, namaMadrasah: true } },
      },
    });

    return { user: updatedUser };
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new Error(`User approval failed: ${err.message}`, { cause: err });
  }
}

/**
 * Ganti password (dipakai juga untuk kewajiban ganti password awal = NSM).
 */
export async function changePassword(userId, currentPassword, newPassword) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { madrasah: { select: { nsm: true } } },
  });
  if (!user) throw new HttpError(404, 'USER_NOT_FOUND', 'User tidak ditemukan');

  const ok = await comparePassword(currentPassword, user.password);
  if (!ok) throw new HttpError(400, 'INVALID_CURRENT_PASSWORD', 'Password saat ini salah');

  const passwordValidation = validatePassword(newPassword);
  if (!passwordValidation.valid) throw new HttpError(400, 'WEAK_PASSWORD', passwordValidation.error);
  if (String(newPassword) === String(user.madrasah?.nsm || '')) {
    throw new HttpError(400, 'SAME_AS_NSM', 'Password baru tidak boleh sama dengan NSM');
  }
  if (await comparePassword(newPassword, user.password)) {
    throw new HttpError(400, 'SAME_AS_CURRENT', 'Password baru harus berbeda dari password saat ini');
  }

  const hash = await hashPassword(newPassword);
  // tokenVersion naik → refresh token perangkat lain ditolak (lihat authController.refresh)
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { password: hash, mustChangePassword: false, tokenVersion: { increment: 1 } },
    select: { id: true, nip: true, name: true, email: true, telepon: true, role: true, madrasahId: true, tokenVersion: true },
  });
  return updated;
}

/**
 * Find active user untuk login.
 * Identitas: NSM (Operator) ATAU NIP (Admin).
 */
export async function findActiveUser({ nsm, nip }) {
  try {
    const normalizedNsm = nsm ? normalizeNsm(nsm) : null;
    if (!normalizedNsm && !nip) return null;

    const where = {
      status: 'aktif',
      ...(normalizedNsm && nip
        ? { OR: [{ madrasah: { nsm: normalizedNsm } }, { nip }] }
        : normalizedNsm
          ? { madrasah: { nsm: normalizedNsm } }
          : { nip }),
    };

    return await prisma.user.findFirst({
      where,
      include: { madrasah: { select: { id: true, nsm: true, namaMadrasah: true, kelompok: true, slug: true } } },
    });
  } catch (err) {
    throw new Error(`User lookup failed: ${err.message}`, { cause: err });
  }
}

export default {
  hashPassword,
  comparePassword,
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  generateSlug,
  deriveKelompok,
  normalizeNsm,
  validatePassword,
  validateNsm,
  validateEmail,
  createPendingUser,
  approveUserAccount,
  changePassword,
  findActiveUser,
};
