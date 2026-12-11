import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import PeriodeTimeline, { HasilBadge } from './PeriodeTimeline.jsx';

const P = (statusEfektif) => ({ namaPeriode: '2026/2027', statusEfektif, tanggalMulai: '2026-07-01T00:00:00Z', tanggalCutoff: '2026-11-30T00:00:00Z' });

describe('PeriodeTimeline', () => {
  it('tidak merender tanpa periode', () => {
    const { container } = render(<PeriodeTimeline periode={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('menandai tahap berjalan & teks audiens publik', () => {
    render(<PeriodeTimeline periode={P('penyelesaian_validasi')} audience="publik" />);
    const current = document.querySelector('[aria-current="step"]');
    expect(current?.textContent).toMatch(/Validasi Akhir/);
    expect(screen.getByText(/Skor masih sementara/)).toBeInTheDocument();
  });

  it('teks operator berbeda dari publik', () => {
    render(<PeriodeTimeline periode={P('aktif')} audience="operator" />);
    expect(screen.getByText(/Isi & kirim capaian/)).toBeInTheDocument();
  });

  it('belum dimulai: satu baris tanpa stepper', () => {
    render(<PeriodeTimeline periode={P('belum_dimulai')} />);
    expect(screen.getByText(/dimulai/)).toBeInTheDocument();
    expect(document.querySelector('ol')).toBeNull();
  });
});

describe('HasilBadge', () => {
  it('final vs sementara', () => {
    const { rerender } = render(<HasilBadge status="finalisasi" />);
    expect(screen.getByText(/Hasil Final/)).toBeInTheDocument();
    rerender(<HasilBadge status="cutoff" />);
    expect(screen.getByText(/Hasil Sementara/)).toBeInTheDocument();
  });
});
