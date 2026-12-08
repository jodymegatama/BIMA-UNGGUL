/**
 * Impor data master madrasah (NSM) dari CSV Kemenag Kab. Pasuruan.
 * Sumber: prisma/data/madrasah-pasuruan.csv (1.014 baris, NSM 12 digit unik).
 *
 * Jalankan: node prisma/import-madrasah-nsm.mjs
 * Idempotent: upsert berdasarkan NSM, jadi aman dijalankan ulang.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PrismaClient } from '@prisma/client';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const prisma = new PrismaClient();

function parseCsvLine(line) {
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

function slugify(nama, nsm) {
  const base = nama
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base}-${nsm}`;
}

async function main() {
  const csvPath = path.join(__dirname, 'data', 'madrasah-pasuruan.csv');
  const lines = fs.readFileSync(csvPath, 'utf8').split(/\r?\n/).filter(Boolean);
  const [, ...rows] = lines;

  let created = 0;
  let updated = 0;
  const seen = new Set();

  for (const line of rows) {
    const [nsm, nama, jenjang, statusKepemilikan, alamat, kecamatan] = parseCsvLine(line);
    if (!/^\d{12}$/.test(nsm)) throw new Error(`NSM tidak valid: ${nsm}`);
    if (seen.has(nsm)) throw new Error(`NSM duplikat di CSV: ${nsm}`);
    seen.add(nsm);

    const data = {
      namaMadrasah: nama,
      jenjang,
      statusKepemilikan,
      alamat,
      kecamatan: kecamatan || null,
      kelompok: jenjang,
      slug: slugify(nama, nsm),
    };

    const existing = await prisma.madrasah.findUnique({ where: { nsm }, select: { id: true, slug: true } });
    if (existing) {
      // Slug tidak diubah saat update: URL madrasah yang sudah dibagikan
      // (leaderboard/profil) harus tetap hidup. Slug master hanya dipakai
      // untuk madrasah yang benar-benar baru.
      await prisma.madrasah.update({ where: { nsm }, data: { ...data, slug: existing.slug } });
      updated += 1;
    } else {
      await prisma.madrasah.create({ data: { nsm, ...data } });
      created += 1;
    }
  }

  console.log(`Selesai: ${created} dibuat, ${updated} diperbarui, total ${rows.length} baris.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
