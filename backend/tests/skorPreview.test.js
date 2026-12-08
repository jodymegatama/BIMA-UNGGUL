/**
 * previewSkorItem — pratinjau kontribusi skor 1 submission (murni, tanpa DB).
 */
import { describe, it, expect } from 'vitest';
import { previewSkorItem } from '../src/services/scoringService.js';

const ind = (id, slug, tipeFormula) => ({ id, slug, tipeFormula });
const DIKLAT = ind(1, 'diklat', 'per_capaian');
const PRESTASI = ind(2, 'prestasi_siswa', 'per_tingkat_wilayah');
const JENJANG = ind(3, 'lulus_jenjang_lanjutan', 'per_jenjang');
const RAPOR = ind(4, 'rapor_rata_rata', 'persentase');
const item = (id, indikator, extra = {}) => ({ id, indikatorId: indikator.id, indikator, ...extra });

describe('previewSkorItem', () => {
  it('per_capaian: +nilaiBobot per capaian', () => {
    const bobots = [{ indikatorId: 1, nilaiBobot: 5 }];
    const p = previewSkorItem(item(10, DIKLAT), [item(1, DIKLAT), item(2, DIKLAT)], bobots);
    expect(p).toMatchObject({ delta: 5, sebelum: 10, sesudah: 15, aturan: '5 poin per capaian', tanpaBobot: false });
  });

  it('item yang sudah disetujui tidak dihitung dua kali', () => {
    const bobots = [{ indikatorId: 1, nilaiBobot: 5 }];
    const self = item(10, DIKLAT);
    expect(previewSkorItem(self, [self, item(2, DIKLAT)], bobots)).toMatchObject({ delta: 5, sebelum: 5, sesudah: 10 });
  });

  it('per_tingkat_wilayah memakai bobot tingkat item', () => {
    const bobots = [{ indikatorId: 2, bobotTingkatWilayah: { kabupaten: 2, provinsi: 4 } }];
    const p = previewSkorItem(item(10, PRESTASI, { tingkatWilayah: 'provinsi' }), [item(1, PRESTASI, { tingkatWilayah: 'kabupaten' })], bobots);
    expect(p).toMatchObject({ delta: 4, sebelum: 2, sesudah: 6, aturan: 'Tingkat provinsi: 4 poin' });
  });

  it('per_jenjang: bobot jenjang × jumlah', () => {
    const bobots = [{ indikatorId: 3, bobotJenjang: { s1: 1, s2: 3 } }];
    const p = previewSkorItem(item(10, JENJANG, { jenjangPendidikan: 's2', jumlah: 2 }), [], bobots);
    expect(p).toMatchObject({ delta: 6, sebelum: 0, sesudah: 6 });
  });

  it('persentase: rasio gabungan, bisa menurunkan skor', () => {
    const bobots = [{ indikatorId: 4, nilaiBobot: 10 }];
    const p = previewSkorItem(item(10, RAPOR, { pembilang: 1, penyebut: 4 }), [item(1, RAPOR, { pembilang: 3, penyebut: 4 })], bobots);
    expect(p).toMatchObject({ sebelum: 7.5, sesudah: 5, delta: -2.5 });
  });

  it('bobot belum diatur → 0 dan tanpaBobot', () => {
    expect(previewSkorItem(item(10, DIKLAT), [], [])).toMatchObject({ delta: 0, tanpaBobot: true, aturan: null });
  });

  it('item indikator lain tidak memengaruhi', () => {
    const bobots = [{ indikatorId: 1, nilaiBobot: 5 }, { indikatorId: 4, nilaiBobot: 10 }];
    const p = previewSkorItem(item(10, DIKLAT), [item(1, RAPOR, { pembilang: 1, penyebut: 1 })], bobots);
    expect(p).toMatchObject({ delta: 5, sebelum: 0 });
  });
});
