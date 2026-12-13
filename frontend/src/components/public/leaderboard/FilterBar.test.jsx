import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import FilterBar from './FilterBar.jsx';

const periodes = [
  { id: 2, namaPeriode: '2026/2027', statusEfektif: 'aktif', tanggalMulai: '2026-01-01', tanggalCutoff: '2026-12-31' },
  { id: 1, namaPeriode: '2024/2025', statusEfektif: 'arsip', tanggalMulai: '2024-01-01', tanggalCutoff: '2024-12-31' },
];
const props = { kelompok: 'MI', onKelompok: () => {}, periodes };
const tombol = () => screen.getByRole('button', { name: 'Periode penilaian' });

describe('FilterBar — dropdown periode', () => {
  it('semua periode (berjalan dan arsip) dipilih lewat satu dropdown', () => {
    const onPeriode = vi.fn();
    render(<FilterBar {...props} periode="2026/2027" onPeriode={onPeriode} />);
    expect(tombol()).toHaveTextContent('2026/2027');
    fireEvent.click(tombol());
    expect(screen.getAllByRole('option')).toHaveLength(2);
    fireEvent.click(screen.getByRole('option', { name: /2024\/2025/ }));
    expect(onPeriode).toHaveBeenCalledWith('2024/2025');
  });

  it('tidak tertutup saat scroll, tertutup saat klik di luar', () => {
    render(<FilterBar {...props} periode="2026/2027" onPeriode={() => {}} />);
    fireEvent.click(tombol());
    fireEvent.scroll(window);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('periode arsip terpilih → tombol menampilkan namanya', () => {
    render(<FilterBar {...props} periode="2024/2025" onPeriode={() => {}} />);
    expect(tombol()).toHaveTextContent('2024/2025');
  });
});
