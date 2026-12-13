import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ArsipRingkasan from './ArsipRingkasan.jsx';
import PrestasiTimeline from './PrestasiTimeline.jsx';

const A = { id: 3, namaPeriode: '2025/2026', status: 'finalisasi', totalCapaian: 10, disetujui: 7, skor: null, ranking: null, indikatorTerkuat: null };
const B = { id: 2, namaPeriode: '2024/2025', status: 'arsip', totalCapaian: 24, disetujui: 15, skor: 58, ranking: { rank: 3, total: 24, kelompok: 'MI' }, indikatorTerkuat: { kode: 'diklat', nama: 'Diklat', skor: 10 } };

describe('ArsipRingkasan', () => {
  it('"-" + keterangan tanpa ranking/skor; ganti periode memperbarui kartu', () => {
    render(<ArsipRingkasan periodes={[A, B]} />);
    expect(screen.getByText('Menunggu finalisasi periode')).toBeInTheDocument();
    expect(screen.getByText('Bobot periode belum tersedia')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Periode' }));
    fireEvent.click(screen.getByRole('option', { name: /2024\/2025/ }));
    expect(screen.getByText('#3')).toBeInTheDocument();
    expect(screen.getByText('dari 24 madrasah MI')).toBeInTheDocument();
    expect(screen.getByText('58')).toBeInTheDocument();
  });
});

describe('PrestasiTimeline', () => {
  const mk = (id, periodeId, tgl) => ({ id, status: 'disetujui', namaKegiatan: `Kegiatan ${id}`, indikator: { id: 1, slug: 'diklat', nama: 'Diklat' }, periode: { id: periodeId, namaPeriode: `P${periodeId}`, status: 'arsip' }, tanggalSetuju: tgl, updatedAt: tgl });

  it('batas 5 per periode + tampilkan semua; klik item memanggil onOpen', () => {
    const items = Array.from({ length: 7 }, (_, i) => mk(i + 1, 2, `2025-0${i + 1}-10T00:00:00Z`));
    const onOpen = vi.fn();
    render(<PrestasiTimeline items={items} onOpen={onOpen} onOpenPeriode={() => {}} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    fireEvent.click(screen.getByRole('button', { name: /Tampilkan semua \(7\)/ }));
    expect(screen.getAllByRole('listitem')).toHaveLength(7);
    fireEvent.click(screen.getByText('Kegiatan 1'));
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }));
  });

  it('kosong → pesan', () => {
    render(<PrestasiTimeline items={[]} onOpen={() => {}} onOpenPeriode={() => {}} />);
    expect(screen.getByText(/Belum ada prestasi terverifikasi/)).toBeInTheDocument();
  });
});
