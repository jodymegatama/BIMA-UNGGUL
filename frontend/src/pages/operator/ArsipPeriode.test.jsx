import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import ArsipPeriode from './ArsipPeriode.jsx';

const apiFetch = vi.fn();
vi.mock('../../lib/api', () => ({ apiFetch: (...a) => apiFetch(...a) }));

const P = (o) => ({ id: 2, namaPeriode: '2024/2025', status: 'arsip', tanggalMulai: '2024-07-01', tanggalCutoff: '2025-06-30', totalCapaian: 3, draft: 0, menunggu: 1, disetujui: 2, ditolak: 0, skor: 12.5, ...o });
const ITEM = { id: 9, status: 'disetujui', namaKegiatan: 'Diklat "A", B', indikator: { id: 1, slug: 'diklat', nama: 'Diklat' }, updatedAt: '2025-01-02T00:00:00Z', linkBukti: 'https://x.id' };

// routing mock per URL: /periode, /prestasi (default kosong), /submission-item
const route = ({ periode, items = [], prestasi = [] }) => apiFetch.mockImplementation((url) => {
  if (url.startsWith('/api/operator/periode')) return Promise.resolve({ data: periode });
  if (url.startsWith('/api/operator/prestasi')) return typeof prestasi === 'function' ? prestasi() : Promise.resolve({ data: prestasi });
  return Promise.resolve({ data: items });
});

describe('ArsipPeriode', () => {
  beforeEach(() => { apiFetch.mockReset(); });

  it('menampilkan periode arsip, skor, dan 3 ikon aksi; periode berjalan tidak tampil', async () => {
    route({ periode: [P(), P({ id: 3, namaPeriode: '2025/2026', status: 'finalisasi', skor: null }), P({ id: 1, namaPeriode: '2026/2027', status: 'aktif' })] });
    render(<ArsipPeriode />);
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.queryByText('2026/2027')).toBeNull();
    const row = within(screen.getAllByText('2025/2026').map((e) => e.closest('tr')).find(Boolean));
    expect(row.getByText('-')).toBeInTheDocument(); // skor tanpa bobot
    expect(row.getByRole('button', { name: 'Lihat detail' })).toBeInTheDocument();
    expect(row.getByRole('button', { name: 'Unduh Excel' })).toBeInTheDocument();
    expect(row.getByRole('button', { name: 'Unduh PDF' })).toBeInTheDocument();
  });

  it('kosong → pesan; Lihat detail memuat capaian periode itu di modal', async () => {
    route({ periode: [] });
    const { unmount } = render(<ArsipPeriode />);
    expect(await screen.findByText('Belum ada arsip periode')).toBeInTheDocument();
    unmount();

    route({ periode: [P()], items: [ITEM] });
    render(<ArsipPeriode />);
    fireEvent.click(await screen.findByRole('button', { name: 'Lihat detail' }));
    await waitFor(() => expect(apiFetch).toHaveBeenLastCalledWith('/api/operator/submission-item?periodeId=2', { auth: true }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('Periode 2024/2025');
  });

  it('/prestasi gagal → tabel tetap tampil, timeline tidak', async () => {
    route({ periode: [P()], prestasi: () => Promise.reject(new Error('x')) });
    render(<ArsipPeriode />);
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.queryByText(/Timeline prestasi/)).toBeNull();
  });
});
