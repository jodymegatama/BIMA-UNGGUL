import { describe, it, expect } from 'vitest';
import { simulasiBobot } from './simulasiBobot';

const skor = (item) => simulasiBobot(item).baris.map((b) => b.skor);

describe('simulasiBobot', () => {
  it('per_capaian: jumlah × bobot', () => {
    expect(skor({ tipe: 'per_capaian', nilai: 10 })).toEqual([10, 30, 50]);
  });

  it('persentase: rasio × bobot', () => {
    expect(skor({ tipe: 'persentase', nilai: 0.5 })).toEqual([0.13, 0.25, 0.5]);
  });

  it('per_tingkat: satu baris per tingkat terisi', () => {
    const r = simulasiBobot({ tipe: 'per_tingkat', kabupaten: 1, provinsi: 2, nasional: 3, internasional: 5 });
    expect(r.baris.map((b) => b.skor)).toEqual([1, 2, 3, 5]);
    expect(r.baris[0].label).toBe('1 capaian Kab');
  });

  it('per_jenjang: 10 lulusan × bobot', () => {
    expect(skor({ tipe: 'per_jenjang', s1: 1, s2: 1.5, s3: 2 })).toEqual([10, 15, 20]);
  });

  it('bobot 0 semua → nonaktif', () => {
    expect(simulasiBobot({ tipe: 'per_capaian', nilai: 0 }).status).toBe('nonaktif');
    expect(simulasiBobot({ tipe: 'per_jenjang', s1: 0, s2: 0, s3: 0 }).status).toBe('nonaktif');
  });

  it('kosong → belum; sebagian terisi tetap tampil yang terisi', () => {
    expect(simulasiBobot({ tipe: 'per_capaian', nilai: '' }).status).toBe('belum');
    expect(simulasiBobot({ tipe: 'per_tingkat', kabupaten: '', provinsi: '', nasional: '', internasional: '' }).status).toBe('belum');
    expect(skor({ tipe: 'per_tingkat', kabupaten: 1, provinsi: '', nasional: 3, internasional: '' })).toEqual([1, 3]);
  });
});
