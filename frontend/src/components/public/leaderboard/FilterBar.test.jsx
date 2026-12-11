import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import FilterBar from './FilterBar.jsx';

const periodes = [
  { id: 2, namaPeriode: '2026/2027', statusEfektif: 'aktif', tanggalMulai: '2026-01-01', tanggalCutoff: '2026-12-31' },
  { id: 1, namaPeriode: '2024/2025', statusEfektif: 'arsip', tanggalMulai: '2024-01-01', tanggalCutoff: '2024-12-31' },
];

describe('FilterBar — menu Arsip', () => {
  it('periode arsip tidak tampil sebagai chip utama, dipilih lewat menu Arsip', () => {
    const onPeriode = vi.fn();
    render(<FilterBar periode="2026/2027" kelompok="MI" onPeriode={onPeriode} onKelompok={() => {}} periodes={periodes} />);
    expect(screen.getByRole('button', { name: '2026/2027' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '2024/2025' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Arsip/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: '2024/2025' }));
    expect(onPeriode).toHaveBeenCalledWith('2024/2025');
  });

  it('menu Arsip tidak tertutup saat scroll, tertutup saat klik di luar', () => {
    render(<FilterBar periode="2026/2027" kelompok="MI" onPeriode={() => {}} onKelompok={() => {}} periodes={periodes} />);
    fireEvent.click(screen.getByRole('button', { name: /Arsip/ }));
    fireEvent.scroll(window);
    expect(screen.getByRole('menu', { name: 'Periode arsip' })).toBeInTheDocument();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('tanpa periode arsip, tombol Arsip tidak dirender', () => {
    render(<FilterBar periode="2026/2027" kelompok="MI" onPeriode={() => {}} onKelompok={() => {}} periodes={[periodes[0]]} />);
    expect(screen.queryByRole('button', { name: /Arsip/ })).toBeNull();
  });

  it('periode arsip terpilih → tombol menampilkan nama periodenya', () => {
    render(<FilterBar periode="2024/2025" kelompok="MI" onPeriode={() => {}} onKelompok={() => {}} periodes={periodes} />);
    expect(screen.getByRole('button', { name: /Arsip: 2024\/2025/ })).toBeInTheDocument();
  });
});
