/**
 * Pengumuman — dibuat Admin, tampil sebagai popup & tanda "Baru" di zona Operator/Pengawas.
 */
import sanitizeHtml from 'sanitize-html';
import { prisma } from '../db/prisma.js';
import { HttpError } from '../utils/httpError.js';
import { recordAuditLog } from './auditService.js';

const PENERIMA = ['operator', 'pengawas', 'semua'];
const KOLOM = { id: true, judul: true, isi: true, penerima: true, mulaiTayang: true, selesaiTayang: true };

// Harus sama dengan tombol di editor frontend (EditorIsi.jsx). Isi dirender sebagai HTML di browser penerima.
const HTML_AMAN = {
  allowedTags: ['p', 'br', 'strong', 'em', 'u', 'h3', 'ul', 'ol', 'li', 'a'],
  allowedAttributes: { a: ['href', 'target', 'rel'] },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowProtocolRelative: false,
  transformTags: { a: sanitizeHtml.simpleTransform('a', { target: '_blank', rel: 'noopener noreferrer' }) },
};
const teksSaja = (html) => sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).trim();

function validasi(body = {}) {
  const judul = String(body.judul ?? '').trim();
  const isi = sanitizeHtml(String(body.isi ?? ''), HTML_AMAN).trim();
  const panjang = teksSaja(isi).length;
  const { penerima } = body;
  const mulaiTayang = new Date(body.mulaiTayang || NaN);
  const selesaiTayang = new Date(body.selesaiTayang || NaN);
  const gagal = (pesan) => { throw new HttpError(400, 'VALIDATION_ERROR', pesan); };
  if (!judul || judul.length > 150) gagal('Judul wajib diisi, maksimal 150 karakter');
  // 20000: batas HTML agar muat di kolom TEXT
  if (!panjang || panjang > 5000 || isi.length > 20000) gagal('Isi wajib diisi, maksimal 5000 karakter');
  if (!PENERIMA.includes(penerima)) gagal('Penerima tidak dikenal');
  if (Number.isNaN(mulaiTayang.getTime()) || Number.isNaN(selesaiTayang.getTime())) gagal('Tanggal tayang tidak valid');
  if (selesaiTayang <= mulaiTayang) gagal('Selesai tayang harus setelah mulai tayang');
  return { judul, isi, penerima, mulaiTayang, selesaiTayang };
}

async function cari(id) {
  const n = Number(id);
  const row = Number.isInteger(n) && n > 0
    ? await prisma.pengumuman.findFirst({ where: { id: n, deletedAt: null }, select: KOLOM })
    : null;
  if (!row) throw new HttpError(404, 'NOT_FOUND', 'Pengumuman tidak ditemukan');
  return row;
}

const catat = (action, row, { userId, ip }, extra, tx) => recordAuditLog(
  { userId, action, entity: 'Pengumuman', entityId: row.id, ipAddress: ip, ...extra },
  tx,
);

export function listSemua() {
  return prisma.pengumuman.findMany({ where: { deletedAt: null }, select: KOLOM, orderBy: [{ mulaiTayang: 'desc' }, { id: 'desc' }] });
}

/** Yang sudah mulai tayang untuk satu peran; `tayang` dihitung dari jam server. */
export async function listUntuk(role, now = new Date()) {
  const rows = await prisma.pengumuman.findMany({
    where: { deletedAt: null, penerima: { in: [role, 'semua'] }, mulaiTayang: { lte: now } },
    select: KOLOM,
    orderBy: [{ mulaiTayang: 'desc' }, { id: 'desc' }],
  });
  return rows.map((r) => ({ ...r, tayang: r.selesaiTayang > now }));
}

export function buat(body, actor) {
  const data = validasi(body);
  return prisma.$transaction(async (tx) => {
    const row = await tx.pengumuman.create({ data, select: KOLOM });
    await catat('create_pengumuman', row, actor, { dataSesudah: row }, tx);
    return row;
  });
}

export async function ubah(id, body, actor) {
  const lama = await cari(id);
  const data = validasi({ ...lama, ...body });
  return prisma.$transaction(async (tx) => {
    const row = await tx.pengumuman.update({ where: { id: lama.id }, data, select: KOLOM });
    await catat('update_pengumuman', row, actor, { dataSebelum: lama, dataSesudah: row }, tx);
    return row;
  });
}

export async function hapus(id, actor) {
  const lama = await cari(id);
  await prisma.$transaction(async (tx) => {
    await tx.pengumuman.update({ where: { id: lama.id }, data: { deletedAt: new Date() } });
    await catat('delete_pengumuman', lama, actor, { dataSebelum: lama }, tx);
  });
  return { id: lama.id };
}
