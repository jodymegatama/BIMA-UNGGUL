import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import KriteriaIndikator from './KriteriaIndikator';
import { INDIKATORS, KRITERIA, teksPoin } from '../../constants/indikator';

vi.mock('../../lib/api', () => ({
  apiFetch: vi.fn().mockResolvedValue({ data: [{ slug: 'diklat', tipeFormula: 'per_capaian', nilaiBobot: 10 }] }),
}));

describe('kriteria indikator', () => {
  it('setiap indikator punya kriteria lengkap', () => {
    for (const { kode } of INDIKATORS) {
      expect(KRITERIA[kode]?.deskripsi && KRITERIA[kode].dokumen && KRITERIA[kode].verifikasi, kode).toBeTruthy();
    }
  });

  it('poin mengikuti bobot', () => {
    expect(teksPoin({ tipeFormula: 'per_tingkat_wilayah', bobotTingkatWilayah: { kecamatan: 5, nasional: 20 } })).toBe('Kecamatan 5, Nasional 20');
    expect(teksPoin({ tipeFormula: 'per_jenjang', bobotJenjang: { s1: 10, s2: 20 } })).toBe('S1 10, S2 20 poin per orang');
    expect(teksPoin({ tipeFormula: 'persentase', nilaiBobot: 100 })).toBe('Persentase × 100');
    expect(teksPoin(undefined)).toBe('Bobot periode belum tersedia.');
  });

  it('menampilkan empat bagian dengan poin dari server', async () => {
    render(<KriteriaIndikator kode="diklat" apiBase="/api/operator" />);
    expect(await screen.findByText('10 poin per capaian')).toBeTruthy();
    expect(screen.getByText(KRITERIA.diklat.deskripsi)).toBeTruthy();
    expect(screen.getByText('Catatan verifikasi')).toBeTruthy();
  });
});
