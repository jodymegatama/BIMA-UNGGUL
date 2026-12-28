/**
 * Pengawas Routes — semua butuh authMiddleware + role pengawas.
 * Scope madrasah binaan ditegakkan di service (Madrasah.pengawasId = user login).
 */
import express from 'express';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { roleMiddleware } from '../middlewares/roleMiddleware.js';
import * as c from '../controllers/pengawasController.js';
import { listUntuk } from '../services/pengumumanService.js';
import { bobotKriteria } from '../services/bobotService.js';

const router = express.Router();
router.use(authMiddleware, roleMiddleware(['pengawas']));

router.get('/dashboard', c.dashboard);
router.get('/pengumuman', async (req, res) => { res.json({ data: await listUntuk('pengawas') }); });
router.get('/binaan', c.binaan);
router.get('/kriteria-bobot', async (req, res) => { res.json(await bobotKriteria()); });
router.get('/binaan/:id', c.binaanDetail);
router.get('/riwayat', c.riwayat);

router.get('/validasi', c.validasiQueue);
router.post('/validasi/:id/approve', c.approve);
router.post('/validasi/:id/reject', c.reject);
router.post('/validasi/:id/revoke', c.revoke);

router.get('/delete-requests', c.deleteQueue);
router.post('/delete-requests/:id/approve', c.approveDelete);
router.post('/delete-requests/:id/reject', c.rejectDelete);

router.get('/export/pdf', c.exportPdf);
router.get('/export/excel', c.exportExcel);

export default router;
