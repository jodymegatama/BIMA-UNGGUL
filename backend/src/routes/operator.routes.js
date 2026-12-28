import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { roleMiddleware } from '../middlewares/roleMiddleware.js';
import {
  getMadrasah,
  updateMadrasah,
  getIndikatorStatus,
  listSubmissionItems,
  listPeriodeSaya, listPrestasiSaya, exportArsipSaya, getSkorSaya, previewSkorBaris,
  draftIndikatorItems,
  submitIndikatorItems,
  updateSubmissionItem,
  requestDeleteSubmissionItem,
  deleteDraftSubmissionItem,
} from '../controllers/operatorController.js';
import { listUntuk } from '../services/pengumumanService.js';
import { bobotKriteria } from '../services/bobotService.js';

const router = express.Router();

// Semua route operator butuh auth + role operator — cukup dipasang sekali di sini
router.use(authMiddleware, roleMiddleware(['operator']));

router.get('/madrasah', getMadrasah);
router.get('/kriteria-bobot', async (req, res) => { res.json(await bobotKriteria()); });
router.get('/pengumuman', async (req, res) => { res.json({ data: await listUntuk('operator') }); });
router.patch('/madrasah', updateMadrasah);
// Ref PRD §13 — status & data 10 indikator milik madrasah operator + daftar submission item
router.get('/indikator', getIndikatorStatus);
router.get('/submission-item', listSubmissionItems);
router.get('/periode', listPeriodeSaya);
router.get('/prestasi', listPrestasiSaya);
router.get('/arsip/export', exportArsipSaya);
router.get('/skor', getSkorSaya);
// pratinjau dipanggil tiap ketikan (debounce 400 ms) — batasi per pengguna, bukan per IP (jaringan sekolah berbagi IP)
const previewLimiter = rateLimit({
  windowMs: 60 * 1000, limit: 60,
  keyGenerator: (req) => String(req.user?.userId || 'anon'),
  validate: { keyGeneratorIpFallback: false },
  message: { error: 'Terlalu banyak permintaan simulasi. Coba lagi sebentar.' },
  standardHeaders: true, legacyHeaders: false,
});
router.post('/skor/preview', previewLimiter, previewSkorBaris);
// Write endpoints — PRD §13 / US2 US3 US4 US7b
router.post('/indikator/:id/draft', draftIndikatorItems);
router.post('/indikator/:id/submit', submitIndikatorItems);
router.patch('/submission-item/:id', updateSubmissionItem);
router.post('/submission-item/:id/request-delete', requestDeleteSubmissionItem);
// Hapus permanen DRAFT milik operator — bebas cut-off (housekeeping), wajib audit log
router.delete('/submission-item/:id', deleteDraftSubmissionItem);

export default router;
