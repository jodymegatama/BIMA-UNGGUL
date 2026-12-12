import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import { ringkasan, buildArsipExcel, buildArsipPdf } from '../src/services/arsipExportService.js';

const madrasah = { namaMadrasah: 'MI Uji', nsm: '111111111111' };
const periode = { namaPeriode: '2024/2025', tanggalMulai: '2024-07-01', tanggalCutoff: '2025-06-30' };
const items = [
  { status: 'disetujui', namaKegiatan: 'Diklat, "A"', tingkatWilayah: 'nasional', linkBukti: 'https://x.id/1', updatedAt: new Date(), indikator: { nama: 'Diklat' } },
  { status: 'ditolak', pembilang: 29, penyebut: 40, alasanPenolakan: 'Buram', updatedAt: new Date(), indikator: { nama: 'Rasio' } },
];

describe('arsipExportService', () => {
  it('ringkasan: field dinamis + rasio persen', () => {
    expect(ringkasan(items[0])).toBe('Diklat, "A" • Nasional');
    expect(ringkasan(items[1])).toBe('29 dari 40 = 72.5%');
  });

  it('Excel: header, baris, tautan bukti', async () => {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await buildArsipExcel({ madrasah, periode, items }));
    const ws = wb.getWorksheet('Capaian');
    const head = ws.getRow(6).values.slice(1);
    expect(head).toEqual(['No', 'Indikator', 'Kegiatan / Isian', 'Status', 'Link Bukti', 'Alasan Penolakan', 'Diperbarui']);
    expect(ws.getRow(7).getCell(3).value).toBe('Diklat, "A" • Nasional');
    expect(ws.getRow(7).getCell(5).value.hyperlink).toBe('https://x.id/1');
    expect(ws.getRow(8).getCell(6).value).toBe('Buram');
  });

  it('Excel: hanya link http(s) yang jadi hyperlink', async () => {
    const bad = [{ ...items[0], linkBukti: 'file:///C:/rahasia.txt' }, { ...items[0], linkBukti: 'javascript:alert(1)' }];
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await buildArsipExcel({ madrasah, periode, items: bad }));
    const ws = wb.getWorksheet('Capaian');
    for (const n of [7, 8]) {
      const v = ws.getRow(n).getCell(5).value;
      expect(typeof v).toBe('string');
    }
  });

  it('Excel: baris Peringkat hanya bila ranking ada', async () => {
    const read = async (ranking) => { const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await buildArsipExcel({ madrasah, periode, items, ranking })); return wb.getWorksheet('Capaian'); };
    const withR = await read({ rank: 3, total: 24, kelompok: 'MI', skor: 58 });
    expect(withR.getRow(4).getCell(1).value).toBe('Peringkat');
    expect(withR.getRow(4).getCell(2).value).toBe('#3 dari 24 madrasah MI • Skor 58');
    expect((await read(null)).getRow(4).getCell(1).value).toBe('Diunduh');
  });

  it('PDF: buffer PDF valid', async () => {
    const buf = await buildArsipPdf({ madrasah, periode, items: Array.from({ length: 60 }, (_, i) => ({ ...items[i % 2] })) });
    expect(buf.subarray(0, 4).toString()).toBe('%PDF');
  });
});
