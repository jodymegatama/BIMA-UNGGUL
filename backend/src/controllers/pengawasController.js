/**
 * Pengawas Controller — validasi & permintaan hapus madrasah binaan, dashboard, binaan, riwayat, export.
 * Validasi memakai validationService yang sama dengan Admin + { pengawasId } (scope binaan → 403 di luar binaan).
 */
import * as validationService from '../services/validationService.js';
import * as pengawasService from '../services/pengawasService.js';
import * as exportService from '../services/exportService.js';

const ip = (req) => req.ip || req.socket?.remoteAddress || 'unknown';
const scope = (req) => ({ pengawasId: req.user.userId });
const actor = (req) => ({ id: req.params.id, adminId: req.user.userId, pengawasId: req.user.userId, alasan: req.body?.alasan, ip: ip(req) });

export async function dashboard(req, res) { res.json(await pengawasService.getDashboard(req.user.userId)); }
export async function binaan(req, res) { res.json(await pengawasService.listBinaan(req.user.userId, req.query)); }
export async function binaanDetail(req, res) { res.json(await pengawasService.getBinaanDetail(req.user.userId, req.params.id, req.query)); }
export async function riwayat(req, res) { res.json(await pengawasService.getRiwayatValidasi(req.user.userId, req.query)); }

export async function validasiQueue(req, res) { res.json(await validationService.getValidasiQueue(req.query, scope(req))); }
export async function approve(req, res) { res.json({ data: await validationService.approveSubmission(actor(req)) }); }
export async function reject(req, res) { res.json({ data: await validationService.rejectSubmission(actor(req)) }); }
export async function revoke(req, res) { res.json({ data: await validationService.revokeSubmission(actor(req)) }); }

export async function deleteQueue(req, res) { res.json(await validationService.getDeleteRequestsQueue(req.query, scope(req))); }
export async function approveDelete(req, res) { res.json({ data: await validationService.approveDeleteRequest(actor(req)) }); }
export async function rejectDelete(req, res) { res.json({ data: await validationService.rejectDeleteRequest(actor(req)) }); }

export async function exportPdf(req, res) {
  const buf = await exportService.buildPdfBuffer({ ...req.query, ...scope(req) });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=binaan-${req.query.periodeId || 'all'}.pdf`);
  res.send(buf);
}
export async function exportExcel(req, res) {
  const buf = await exportService.buildExcelBuffer({ ...req.query, ...scope(req) });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename=binaan-${req.query.periodeId || 'all'}.xlsx`);
  res.send(buf);
}
