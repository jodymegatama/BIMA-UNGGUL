/**
 * Arsip Export Service — unduhan capaian satu madrasah pada satu periode (operator): Excel (exceljs) & PDF (pdfkit).
 * Semua status ikut (sama dengan modal arsip); link bukti hanya untuk pemilik data (endpoint operator).
 */
import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';

const STATUS = { draft: 'Draft', menunggu: 'Menunggu', disetujui: 'Disetujui', ditolak: 'Ditolak' };
const TINGKAT = { kecamatan: 'Kecamatan', kabupaten: 'Kabupaten', provinsi: 'Provinsi', nasional: 'Nasional', internasional: 'Internasional' };
const PEGAWAI = { asn: 'ASN', non_asn: 'non-ASN' };
const NAVY = '#1e3a8a';

/** Ringkasan isi capaian (selaras rowSummary di frontend/lib/capaianRows.js). */
export function ringkasan(r) {
  const parts = [];
  if (r.namaKegiatan) parts.push(r.namaKegiatan);
  if (r.institusi) parts.push(r.institusi);
  if (r.namaPeserta) parts.push(r.namaPeserta);
  if (r.statusPegawai) parts.push(PEGAWAI[r.statusPegawai] || r.statusPegawai);
  if (r.tingkatWilayah) parts.push(TINGKAT[r.tingkatWilayah] || r.tingkatWilayah);
  if (r.jp != null) parts.push(`${r.jp} JP`);
  if (r.akreditasi) parts.push('Akreditasi A');
  if (r.jenjangPendidikan) parts.push(String(r.jenjangPendidikan).toUpperCase());
  if (r.jumlah != null) parts.push(`Jumlah Pendidik dan Tenaga Kependidikan Lulus Jenjang Lanjutan: ${r.jumlah}`);
  if (r.pembilang != null && r.penyebut != null) {
    const pct = r.penyebut > 0 ? ((r.pembilang / r.penyebut) * 100).toFixed(1).replace(/\.0$/, '') : '0';
    parts.push(`${r.pembilang} dari ${r.penyebut} = ${pct}%`);
  }
  return parts.join(' • ');
}

const tgl = (d) => new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

function rowsOf(items) {
  return items.map((r, i) => ({
    no: i + 1,
    indikator: r.indikator?.nama || '-',
    kegiatan: ringkasan(r) || '-',
    status: STATUS[r.status] || r.status,
    link: r.linkBukti || '',
    alasan: r.alasanPenolakan || '',
    diubah: tgl(r.updatedAt),
  }));
}

function metaLines({ madrasah, periode, ranking }) {
  return [
    ['Madrasah', `${madrasah.namaMadrasah} (NSM ${madrasah.nsm})`],
    ['Periode', `${periode.namaPeriode} — ${tgl(periode.tanggalMulai)} s.d. ${tgl(periode.tanggalCutoff)}`],
    ...(ranking ? [['Peringkat', `#${ranking.rank} dari ${ranking.total} madrasah ${ranking.kelompok} • Skor ${ranking.skor}`]] : []),
    ['Diunduh', tgl(new Date())],
  ];
}

export async function buildArsipExcel({ madrasah, periode, items, ranking }) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'BIMA UNGGUL';
  wb.created = new Date();
  const ws = wb.addWorksheet('Capaian');
  ws.columns = [
    { key: 'no', width: 6 }, { key: 'indikator', width: 34 }, { key: 'kegiatan', width: 60 },
    { key: 'status', width: 12 }, { key: 'link', width: 38 }, { key: 'alasan', width: 34 }, { key: 'diubah', width: 18 },
  ];
  const title = ws.addRow(['Arsip Capaian Madrasah — BIMA UNGGUL']);
  ws.mergeCells(title.number, 1, title.number, 7);
  title.font = { bold: true, size: 14 };
  for (const [k, v] of metaLines({ madrasah, periode, ranking })) {
    const row = ws.addRow([k, v]);
    ws.mergeCells(row.number, 2, row.number, 7);
    row.getCell(1).font = { bold: true };
  }
  ws.addRow([]);
  const head = ws.addRow(['No', 'Indikator', 'Kegiatan / Isian', 'Status', 'Link Bukti', 'Alasan Penolakan', 'Diperbarui']);
  head.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
    c.alignment = { vertical: 'middle' };
  });
  for (const r of rowsOf(items)) {
    // hyperlink hanya http(s): skema lain (file:, javascript:, UNC) tetap tampil sebagai teks biasa
    const klik = /^https?:\/\//i.test(r.link);
    const row = ws.addRow({ ...r, link: klik ? { text: r.link, hyperlink: r.link } : r.link });
    row.alignment = { vertical: 'top', wrapText: true };
    if (klik) row.getCell(5).font = { color: { argb: 'FF1D4ED8' }, underline: true };
  }
  ws.views = [{ state: 'frozen', ySplit: head.number }];
  return Buffer.from(await wb.xlsx.writeBuffer());
}

const COLS = [
  { k: 'no', h: 'No', w: 24, align: 'center' },
  { k: 'indikator', h: 'Indikator', w: 120 },
  { k: 'kegiatan', h: 'Kegiatan / Isian', w: 250 },
  { k: 'status', h: 'Status', w: 60 },
  { k: 'link', h: 'Link Bukti', w: 160 },
  { k: 'diubah', h: 'Diperbarui', w: 90 },
]; // total 704 = lebar A4 landscape 842 - 2×40 margin ≈ 762; sisa dipakai kolom kegiatan

export async function buildArsipPdf({ madrasah, periode, items, ranking }) {
  const doc = new PDFDocument({ margin: 40, size: 'A4', layout: 'landscape' });
  const chunks = [];
  doc.on('data', (c) => chunks.push(c));
  const done = new Promise((resolve, reject) => { doc.on('end', () => resolve(Buffer.concat(chunks))); doc.on('error', reject); });
  const width = 762;
  const scale = width / COLS.reduce((s, c) => s + c.w, 0);
  const cols = COLS.map((c) => ({ ...c, w: c.w * scale }));

  doc.font('Helvetica-Bold').fontSize(14).fillColor('#111827').text('Arsip Capaian Madrasah — BIMA UNGGUL', 40, 40, { width });
  doc.font('Helvetica').fontSize(9).fillColor('#374151');
  for (const [k, v] of metaLines({ madrasah, periode, ranking })) doc.text(`${k}: ${v}`, 40, doc.y + 2, { width });
  doc.moveDown(0.8);

  const header = (y) => {
    doc.save().rect(40, y, width, 16).fill(NAVY);
    doc.fillColor('#fff').font('Helvetica-Bold').fontSize(8);
    let x = 40;
    cols.forEach((c) => { doc.text(c.h, x + 4, y + 4, { width: c.w - 8, align: c.align || 'left', lineBreak: false }); x += c.w; });
    doc.restore();
    return y + 16;
  };

  let y = header(doc.y);
  rowsOf(items).forEach((r, idx) => {
    doc.font('Helvetica').fontSize(8);
    const h = Math.max(...cols.map((c) => doc.heightOfString(String(r[c.k] ?? ''), { width: c.w - 8 }))) + 8;
    if (y + h > 555) { doc.addPage(); y = header(40); }
    if (idx % 2) doc.save().rect(40, y, width, h).fill('#f4f4f5').restore();
    doc.fillColor('#000');
    let x = 40;
    cols.forEach((c) => { doc.text(String(r[c.k] ?? ''), x + 4, y + 4, { width: c.w - 8, align: c.align || 'left' }); x += c.w; });
    y += h;
  });
  doc.end();
  return done;
}

export default { ringkasan, buildArsipExcel, buildArsipPdf };
