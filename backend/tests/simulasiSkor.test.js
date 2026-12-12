import { describe, it, expect } from 'vitest';
import { simulasiSkor } from '../src/services/scoringService.js';

const IND = [
  { id: 1, slug: 'diklat', tipeFormula: 'per_capaian' },
  { id: 2, slug: 'rasio', tipeFormula: 'persentase' },
];
const BOBOT = [
  { indikatorId: 1, nilaiBobot: 5 },
  { indikatorId: 2, nilaiBobot: 10 },
];
const it1 = (id, status) => ({ id, status, indikatorId: 1, indikator: IND[0] });
const rasio = (id, status, p, s) => ({ id, status, indikatorId: 2, indikator: IND[1], pembilang: p, penyebut: s });

describe('simulasiSkor', () => {
  it('potensi menghitung Menunggu + Draft; Ditolak tidak', () => {
    const r = simulasiSkor([it1(1, 'disetujui'), it1(2, 'menunggu'), it1(3, 'draft'), it1(4, 'ditolak')], BOBOT, IND);
    expect(r.indikator.diklat).toMatchObject({ sekarang: 5, potensi: 15, aturan: '5 poin per capaian' });
    expect(r.total).toEqual({ sekarang: 5, potensi: 15 });
  });

  it('sertakanDraft=false hanya menghitung Menunggu', () => {
    const r = simulasiSkor([it1(1, 'menunggu'), it1(2, 'draft')], BOBOT, IND, { sertakanDraft: false });
    expect(r.indikator.diklat.potensi).toBe(5);
  });

  it('persentase memakai rasio gabungan, bukan jumlah delta', () => {
    const r = simulasiSkor([rasio(1, 'disetujui', 40, 40), rasio(2, 'menunggu', 0, 40)], BOBOT, IND);
    expect(r.indikator.rasio.sekarang).toBe(10); // 100% × 10
    expect(r.indikator.rasio.potensi).toBe(5); // 40/80 = 50% × 10 (turun)
  });

  it('tanpa bobot → tanpaBobot, tanpa total', () => {
    expect(simulasiSkor([it1(1, 'disetujui')], [], IND)).toEqual({ tanpaBobot: true, total: null, indikator: {} });
  });

  it('indikator tanpa item tetap punya aturan (untuk form modal)', () => {
    const r = simulasiSkor([], BOBOT, IND);
    expect(r.indikator.rasio).toMatchObject({ sekarang: 0, potensi: 0, aturan: 'Persentase × 10' });
  });
});
