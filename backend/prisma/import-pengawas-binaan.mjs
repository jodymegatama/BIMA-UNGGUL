/**
 * Impor pengawas madrasah + madrasah binaannya.
 * Sumber: prisma/data/pengawas-binaan.csv (nsm,nip,nama_pengawas — format: pengawas-binaan.example.csv), diekspor dari
 * sheet "Pencocokan" file Pencocokan_Madrasah_Binaan_Pengawas.xlsx (SK pembagian
 * binaan RA/MI + MTs/MA Kab. Pasuruan). 4 NIP sudah dikoreksi manual 8 Des 2026.
 *
 * - Akun pengawas dibuat per NIP: role pengawas, status aktif,
 *   password awal = NIP, mustChangePassword = true (wajib ganti saat login pertama).
 * - Madrasah.pengawasId diisi sesuai NSM. Madrasah yang tidak ada di CSV TIDAK
 *   diubah (penugasan manual Admin lewat UI tetap utuh).
 *
 * Jalankan: node prisma/import-pengawas-binaan.mjs [path-csv]
 * File CSV TIDAK ada di git (berisi NIP = password awal, repo publik) — salin manual ke server.
 * Idempotent: aman dijalankan ulang (akun yang ada hanya diperbarui namanya).
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const prisma = new PrismaClient();
const BCRYPT_ROUNDS = parseInt(process.env.BCRYPT_ROUNDS || '10', 10);

export function parseCsvLine(line) {
  const cells = [];
  let cur = '';
  let inQuote = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuote) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i += 1; }
      else if (ch === '"') inQuote = false;
      else cur += ch;
    } else if (ch === '"') inQuote = true;
    else if (ch === ',') { cells.push(cur); cur = ''; }
    else cur += ch;
  }
  cells.push(cur);
  return cells;
}

/** Validasi CSV penuh sebelum menulis apa pun: NSM 12 digit unik, NIP 18 digit, 1 NIP = 1 nama. */
export function parseBinaanCsv(text) {
  const [, ...rows] = text.split(/\r?\n/).filter(Boolean);
  const assignments = [];
  const pengawas = new Map(); // nip -> nama
  const seenNsm = new Set();
  rows.forEach((line, i) => {
    const [nsm, nip, nama] = parseCsvLine(line).map((c) => c.trim());
    const at = `baris ${i + 2}`;
    if (!/^\d{12}$/.test(nsm)) throw new Error(`${at}: NSM tidak valid (${nsm})`);
    if (!/^\d{18}$/.test(nip)) throw new Error(`${at}: NIP harus 18 digit (${nip})`);
    if (!nama) throw new Error(`${at}: nama pengawas kosong`);
    if (seenNsm.has(nsm)) throw new Error(`${at}: NSM duplikat (${nsm})`);
    if (pengawas.has(nip) && pengawas.get(nip) !== nama) {
      throw new Error(`${at}: NIP ${nip} dipakai dua nama (${pengawas.get(nip)} / ${nama})`);
    }
    seenNsm.add(nsm);
    pengawas.set(nip, nama);
    assignments.push({ nsm, nip });
  });
  return { assignments, pengawas };
}

async function main() {
  const csvPath = process.argv[2] ? path.resolve(process.argv[2]) : path.join(__dirname, 'data', 'pengawas-binaan.csv');
  if (!fs.existsSync(csvPath)) {
    throw new Error(`CSV tidak ditemukan: ${csvPath}. File tidak disimpan di git — salin dari sumber resmi atau beri path: npm run db:import-pengawas -- <path-csv>`);
  }
  const { assignments, pengawas } = parseBinaanCsv(fs.readFileSync(csvPath, 'utf8'));

  // NIP yang sudah dipakai akun non-pengawas (mis. admin) tidak boleh diambil alih.
  const existing = await prisma.user.findMany({
    where: { nip: { in: [...pengawas.keys()] } },
    select: { id: true, nip: true, role: true },
  });
  const clash = existing.filter((u) => u.role !== 'pengawas');
  if (clash.length) throw new Error(`NIP sudah dipakai akun lain: ${clash.map((u) => `${u.nip} (${u.role})`).join(', ')}`);

  const idByNip = new Map(existing.map((u) => [u.nip, u.id]));
  let created = 0;
  for (const [nip, name] of pengawas) {
    if (idByNip.has(nip)) {
      await prisma.user.update({ where: { nip }, data: { name } });
    } else {
      const user = await prisma.user.create({
        data: {
          nip,
          name,
          password: await bcrypt.hash(nip, BCRYPT_ROUNDS),
          role: 'pengawas',
          status: 'aktif',
          mustChangePassword: true,
        },
      });
      idByNip.set(nip, user.id);
      created += 1;
    }
  }

  let assigned = 0;
  const missing = [];
  for (const { nsm, nip } of assignments) {
    const res = await prisma.madrasah.updateMany({ where: { nsm }, data: { pengawasId: idByNip.get(nip) } });
    if (res.count) assigned += 1;
    else missing.push(nsm);
  }

  // AuditLog.userId wajib — catat atas nama admin pertama (impor dijalankan Admin).
  const admin = await prisma.user.findFirst({ where: { role: 'admin' }, orderBy: { id: 'asc' }, select: { id: true } });
  if (admin) await prisma.auditLog.create({
    data: {
      userId: admin.id,
      action: 'import_pengawas_binaan',
      entity: 'Madrasah',
      entityId: 'bulk-pengawas',
      dataSesudah: { pengawas: pengawas.size, akunBaru: created, madrasahDitugaskan: assigned, nsmTidakDitemukan: missing.length },
      ipAddress: '127.0.0.1',
    },
  });

  console.log(`Pengawas: ${pengawas.size} (${created} akun baru). Madrasah ditugaskan: ${assigned}/${assignments.length}.`);
  if (missing.length) console.log(`NSM tidak ada di tabel Madrasah (${missing.length}): ${missing.join(', ')}`);
}

// Jalankan hanya bila dieksekusi langsung (bukan saat di-import oleh tes).
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main()
    .catch((err) => {
      console.error(err.message || err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
