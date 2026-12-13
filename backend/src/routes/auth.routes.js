/**
 * Auth Routes — BIMA UNGGUL Phase 3
 * Route definitions untuk 5 endpoints + approve user
 * Reference: PRD Section 13 (API endpoints), Section 16 (File Structure)
 */

import express from 'express';
import { rateLimit } from 'express-rate-limit';
import * as authController from '../controllers/authController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';

const router = express.Router();

// Sesi yang dicuri tidak boleh menebak password lama tanpa batas: 5 gagal / 15 menit per akun.
// Dipasang setelah authMiddleware → req.user selalu ada, key bukan IP.
const changePasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `user:${req.user.userId}`,
  message: { error: 'Terlalu banyak percobaan ganti password. Coba lagi dalam 15 menit.', code: 'TOO_MANY_ATTEMPTS' },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * POST /api/auth/register
 * Registrasi Operator baru
 * Public endpoint (no auth required)
 */
router.post('/register', authController.register);

/**
 * POST /api/auth/login
 * Login dengan email (Operator Madrasah) ATAU NIP (Admin Seksi Pendma) + password
 * Public endpoint (no auth required)
 */
router.post('/login', authController.login);

/**
 * POST /api/auth/refresh
 * Refresh access token menggunakan refresh token dari cookie
 * Protected: requires valid refresh token in cookie (checked in controller)
 */
router.post('/refresh', authController.refresh);

/**
 * POST /api/auth/logout
 * Logout & clear refresh token cookie
 * Protected: requires access token
 */
router.post('/logout', authMiddleware, authController.logout);

/**
 * POST /api/auth/change-password
 * Ganti password (termasuk kewajiban ganti password awal = NSM)
 * Protected: requires access token
 */
router.post('/change-password', authMiddleware, changePasswordLimiter, authController.changePassword);

/**
 * PATCH /api/auth/profile
 * Ubah nama, email, dan telepon akun sendiri
 * Protected: requires access token
 */
router.patch('/profile', authMiddleware, authController.updateProfile);

export default router;
