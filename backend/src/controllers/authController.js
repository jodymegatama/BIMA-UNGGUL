/**
 * Auth Controller — BIMA UNGGUL
 * Login operator memakai NSM; admin memakai NIP.
 * Registrasi operator: pilih NSM madrasah dari data master (Kemenag).
 */

import * as authService from '../services/authService.js';
import { prisma } from '../db/prisma.js';
import { notifyAdmins } from '../services/notificationService.js';
import { AUTH_CONFIG } from '../constants/auth.constants.js';

/**
 * POST /api/auth/register
 * Request body:
 * {
 *   name: "Nama Operator",
 *   nsm: "111235140001",
 *   telepon: "0812xxxxxxx",
 *   email: "opsional@madrasah.sch.id",   // opsional, hanya kontak
 *   password: "opsional"                  // default = NSM
 * }
 */
export async function register(req, res) {
  const { name, nsm, password, email, telepon } = req.body;

  if (!name || !nsm) {
    return res.status(400).json({
      error: 'Field wajib tidak lengkap',
      code: 'MISSING_FIELDS',
      required: ['name', 'nsm'],
    });
  }

  if (typeof name !== 'string' || typeof nsm !== 'string' || (email !== undefined && typeof email !== 'string')) {
    return res.status(400).json({
      error: 'name, nsm, dan email harus berupa teks',
      code: 'INVALID_FIELD_TYPE',
    });
  }

  const trimmedName = name.trim();
  if (trimmedName.length < 3 || trimmedName.length > 120) {
    return res.status(400).json({ error: 'Nama operator 3-120 karakter', code: 'INVALID_NAMA_LENGTH' });
  }

  // 1. NSM harus 12 digit, terdaftar di master, dan belum diklaim akun lain
  const nsmValidation = await authService.validateNsm(nsm);
  if (!nsmValidation.valid) {
    return res.status(400).json({
      error: nsmValidation.error,
      code: 'INVALID_NSM',
    });
  }

  // 2. Email opsional (kontak saja)
  const emailValidation = await authService.validateEmail(email);
  if (!emailValidation.valid) {
    return res.status(400).json({
      error: emailValidation.error,
      code: emailValidation.error === 'Email sudah terdaftar' ? 'DUPLICATE_EMAIL' : 'INVALID_EMAIL',
    });
  }

  // 3. Password opsional — default = NSM, wajib diganti saat login pertama
  const initialPassword = password ? String(password) : authService.normalizeNsm(nsm);
  if (password) {
    const passwordValidation = authService.validatePassword(initialPassword);
    if (!passwordValidation.valid) {
      return res.status(400).json({ error: passwordValidation.error, code: 'WEAK_PASSWORD' });
    }
  }

  // 4. Telepon wajib, 10-15 digit
  const teleponClean = String(telepon || '').replace(/[\s-]/g, '');
  if (!teleponClean) {
    return res.status(400).json({ error: 'No. Telepon/WhatsApp wajib diisi', code: 'MISSING_TELEPON' });
  }
  if (!/^[0-9+]{10,15}$/.test(teleponClean)) {
    return res.status(400).json({ error: 'Format telepon 10-15 digit', code: 'INVALID_TELEPON' });
  }

  const user = await authService.createPendingUser({
    name: trimmedName,
    nsm,
    email: emailValidation.email,
    password: initialPassword,
    telepon: teleponClean,
  });

  // Admin diberi tahu: akun berstatus menunggu perlu disetujui di Manajemen Akun.
  await notifyAdmins('account_registered', `${trimmedName} mendaftar sebagai operator ${user.madrasah?.namaMadrasah || ''} (NSM ${user.madrasah?.nsm || nsm}) dan menunggu persetujuan.`);

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: 'register',
      entity: 'User',
      entityId: String(user.id),
      dataSesudah: { nsm: user.madrasah?.nsm || null },
      ipAddress: req.ip,
    },
  });

  res.status(201).json({
    status: 'menunggu_persetujuan',
    message: 'Pendaftaran berhasil. Menunggu persetujuan admin.',
    user: {
      id: user.id,
      name: user.name,
      nsm: user.madrasah?.nsm || null,
      namaMadrasah: user.madrasah?.namaMadrasah || null,
    },
  });
}

/**
 * POST /api/auth/login
 * Body: { nsm?: "111235140001", nip?: "1978...", password: "..." }
 */
export async function login(req, res) {
  const { nsm, nip, password } = req.body;

  if ((!nsm && !nip) || !password) {
    return res.status(400).json({
      error: 'NSM/NIP dan password wajib',
      code: 'MISSING_CREDENTIALS',
    });
  }

  if (
    (nsm !== undefined && typeof nsm !== 'string') ||
    (nip !== undefined && typeof nip !== 'string') ||
    typeof password !== 'string'
  ) {
    return res.status(400).json({
      error: 'NSM/NIP dan password harus berupa teks',
      code: 'INVALID_CREDENTIALS_TYPE',
    });
  }

  const user = await authService.findActiveUser({ nsm, nip });
  if (!user) {
    // Bedakan penyebabnya: akun ada tapi belum disetujui, vs NSM belum punya akun sama sekali.
    // Tanpa ini semua kasus tampil sebagai "NSM/NIP atau password salah" dan membingungkan operator.
    if (nsm) {
      const normalizedNsm = authService.normalizeNsm(nsm);
      const existing = await prisma.user.findFirst({
        where: { madrasah: { nsm: normalizedNsm } },
        include: { madrasah: { select: { nsm: true } } },
      });

      if (existing) {
        const samePassword = await authService.comparePassword(password, existing.password);
        if (samePassword && existing.status !== 'aktif') {
          return res.status(403).json({
            error: 'Akun Anda masih menunggu persetujuan Admin. Hubungi Seksi Pendma.',
            code: 'ACCOUNT_NOT_APPROVED',
            status: existing.status,
          });
        }
      } else {
        const madrasah = await prisma.madrasah.findFirst({
          where: { nsm: normalizedNsm, deletedAt: null },
          select: { id: true },
        });
        if (madrasah) {
          return res.status(401).json({
            error: 'NSM ini belum memiliki akun operator. Daftar dulu di halaman Daftar, atau minta Admin membuatkan akun.',
            code: 'NSM_NO_ACCOUNT',
          });
        }
      }
    }

    return res.status(401).json({
      error: 'NSM/NIP atau password salah',
      code: 'INVALID_CREDENTIALS',
    });
  }

  const isPasswordValid = await authService.comparePassword(password, user.password);
  if (!isPasswordValid) {
    return res.status(401).json({
      error: 'NSM/NIP atau password salah',
      code: 'INVALID_CREDENTIALS',
    });
  }

  const tokenPayload = {
    userId: user.id,
    role: user.role,
    madrasahId: user.madrasahId,
    mustChangePassword: user.mustChangePassword,
  };

  const accessToken = authService.generateAccessToken(tokenPayload);
  const refreshToken = authService.generateRefreshToken({ userId: user.id, tv: user.tokenVersion });

  res.cookie('refreshToken', refreshToken, AUTH_CONFIG.COOKIE_OPTIONS);

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: 'login',
      entity: 'User',
      entityId: String(user.id),
      ipAddress: req.ip,
    },
  });

  res.status(200).json({
    accessToken,
    user: {
      id: user.id,
      nip: user.nip || null,
      name: user.name,
      email: user.email || null,
      telepon: user.telepon || null,
      nsm: user.madrasah?.nsm || null,
      namaMadrasah: user.madrasah?.namaMadrasah || null,
      role: user.role,
      madrasahId: user.madrasahId,
      mustChangePassword: user.mustChangePassword,
    },
  });
}

/**
 * POST /api/auth/change-password
 * Body: { currentPassword, newPassword }
 */
export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword || typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
    return res.status(400).json({ error: 'Password saat ini dan password baru wajib', code: 'MISSING_FIELDS' });
  }

  const updated = await authService.changePassword(req.user.userId, currentPassword, newPassword);

  const user = await prisma.user.findUnique({
    where: { id: updated.id },
    include: { madrasah: { select: { nsm: true, namaMadrasah: true } } },
  });

  const accessToken = authService.generateAccessToken({
    userId: user.id,
    role: user.role,
    madrasahId: user.madrasahId,
    mustChangePassword: user.mustChangePassword,
  });
  // Perangkat ini dapat token versi baru → tetap login; perangkat lain keluar saat refresh.
  const refreshToken = authService.generateRefreshToken({ userId: user.id, tv: user.tokenVersion });
  res.cookie('refreshToken', refreshToken, AUTH_CONFIG.COOKIE_OPTIONS);

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: 'change_password',
      entity: 'User',
      entityId: String(user.id),
      ipAddress: req.ip,
    },
  });

  res.status(200).json({
    message: 'Password berhasil diubah',
    accessToken,
    user: {
      id: user.id,
      nip: user.nip || null,
      name: user.name,
      email: user.email || null,
      telepon: user.telepon || null,
      nsm: user.madrasah?.nsm || null,
      namaMadrasah: user.madrasah?.namaMadrasah || null,
      role: user.role,
      madrasahId: user.madrasahId,
      mustChangePassword: user.mustChangePassword,
    },
  });
}

/**
 * PATCH /api/auth/profile
 * Body: { name, email, telepon } — user mengubah data kontak akunnya sendiri.
 * Email hanya kontak (login pakai NSM/NIP), jadi tidak mencabut sesi.
 */
export async function updateProfile(req, res) {
  const { name, email, telepon } = req.body || {};
  if (typeof name !== 'string' || (email != null && typeof email !== 'string') || (telepon != null && typeof telepon !== 'string')) {
    return res.status(400).json({ error: 'name, email, dan telepon harus berupa teks', code: 'INVALID_INPUT' });
  }
  const nameClean = name.trim().replace(/\s+/g, ' ');
  if (nameClean.length < 3 || nameClean.length > 100) {
    return res.status(400).json({ error: 'Nama 3-100 karakter', code: 'INVALID_NAME' });
  }
  const emailValidation = await authService.validateEmail(email, req.user.userId);
  if (!emailValidation.valid) {
    return res.status(400).json({
      error: emailValidation.error,
      code: emailValidation.error === 'Email sudah terdaftar' ? 'DUPLICATE_EMAIL' : 'INVALID_EMAIL',
    });
  }
  const teleponClean = String(telepon || '').replace(/[\s-]/g, '');
  if (teleponClean && !/^[0-9+]{10,15}$/.test(teleponClean)) {
    return res.status(400).json({ error: 'Format telepon 10-15 digit', code: 'INVALID_TELEPON' });
  }

  const user = await prisma.user.update({
    where: { id: req.user.userId },
    data: { name: nameClean, email: emailValidation.email, telepon: teleponClean || null },
    include: { madrasah: { select: { nsm: true, namaMadrasah: true } } },
  });
  await prisma.auditLog.create({
    data: { userId: user.id, action: 'update_profile', entity: 'User', entityId: String(user.id), ipAddress: req.ip },
  });

  res.status(200).json({
    user: {
      id: user.id,
      nip: user.nip || null,
      name: user.name,
      email: user.email || null,
      telepon: user.telepon || null,
      nsm: user.madrasah?.nsm || null,
      namaMadrasah: user.madrasah?.namaMadrasah || null,
      role: user.role,
      madrasahId: user.madrasahId,
      mustChangePassword: user.mustChangePassword,
    },
  });
}

/**
 * POST /api/auth/refresh
 */
export async function refresh(req, res) {
  const refreshToken = req.cookies.refreshToken;

  if (!refreshToken) {
    return res.status(401).json({ error: 'Refresh token tidak ditemukan', code: 'MISSING_REFRESH_TOKEN' });
  }

  let decoded;
  try {
    decoded = authService.verifyRefreshToken(refreshToken);
  } catch (err) {
    return res.status(401).json({ error: err.message || 'Refresh token tidak valid', code: 'INVALID_REFRESH_TOKEN' });
  }

  if (!decoded || !Number.isInteger(decoded.userId) || decoded.userId <= 0) {
    return res.status(401).json({ error: 'Refresh token tidak valid', code: 'INVALID_REFRESH_TOKEN' });
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.userId },
    include: { madrasah: { select: { nsm: true, namaMadrasah: true } } },
  });

  if (!user || user.status !== 'aktif') {
    return res.status(401).json({ error: 'User tidak aktif atau tidak ditemukan', code: 'INVALID_USER' });
  }

  // Password diganti setelah token ini terbit → sesi dicabut. `?? 0`: token lama tanpa `tv` tetap valid.
  if ((decoded.tv ?? 0) !== user.tokenVersion) {
    res.clearCookie('refreshToken', AUTH_CONFIG.COOKIE_OPTIONS);
    return res.status(401).json({ error: 'Sesi berakhir karena password diganti. Silakan login lagi.', code: 'SESSION_REVOKED' });
  }

  const newAccessToken = authService.generateAccessToken({
    userId: user.id,
    role: user.role,
    madrasahId: user.madrasahId,
    mustChangePassword: user.mustChangePassword,
  });

  res.status(200).json({
    accessToken: newAccessToken,
    user: {
      id: user.id,
      nip: user.nip || null,
      name: user.name,
      email: user.email || null,
      telepon: user.telepon || null,
      nsm: user.madrasah?.nsm || null,
      namaMadrasah: user.madrasah?.namaMadrasah || null,
      role: user.role,
      madrasahId: user.madrasahId,
      mustChangePassword: user.mustChangePassword,
    },
  });
}

/**
 * POST /api/auth/logout
 */
export async function logout(req, res) {
  res.clearCookie('refreshToken');

  if (req.user) {
    try {
      await prisma.auditLog.create({
        data: {
          userId: req.user.userId,
          action: 'logout',
          entity: 'User',
          entityId: String(req.user.userId),
          ipAddress: req.ip,
        },
      });
    } catch (err) {
      console.error('[audit] gagal menulis log logout:', err);
    }
  }

  res.status(200).json({ success: true, message: 'Logout berhasil' });
}

/**
 * POST /api/admin/akun/:id/approve
 * Aktifkan akun operator yang sudah terhubung ke NSM madrasah.
 */
export async function approveUser(req, res) {
  const userId = parseInt(req.params.id, 10);
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(400).json({ error: 'ID user harus angka bulat positif', code: 'INVALID_USER_ID' });
  }

  const result = await authService.approveUserAccount(userId);

  await prisma.notification.create({
    data: {
      userId,
      tipe: 'account_approved',
      pesan: `Akun Anda telah disetujui. Login memakai NSM ${result.user.madrasah?.nsm || ''} dan password awal NSM tersebut, lalu ganti password.`,
      statusBaca: 'belum_dibaca',
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: req.user.userId,
      action: 'approve_account',
      entity: 'User',
      entityId: String(userId),
      dataSesudah: result.user,
      ipAddress: req.ip,
    },
  });

  res.status(200).json({
    message: 'User berhasil disetujui',
    user: result.user,
    madrasah: result.user.madrasah || null,
  });
}

export default { register, login, refresh, logout, approveUser, changePassword };
