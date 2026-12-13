import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CapaianFormModal from './CapaianFormModal';

const INDS = [{ kode: 'giat_inovatif', nama: 'Giat Inovatif', id: 8 }, { kode: 'diklat', nama: 'Diklat', id: 1 }];

const setup = (props = {}) => {
  const onSave = vi.fn().mockResolvedValue();
  const onClose = vi.fn();
  render(<CapaianFormModal open indikators={INDS} defaultKode="giat_inovatif" onSave={onSave} onClose={onClose} {...props} />);
  return { onSave, onClose };
};

describe('CapaianFormModal', () => {
  it('Simpan Draft menerima isian parsial (mode draft)', async () => {
    const { onSave } = setup();
    fireEvent.change(screen.getByLabelText(/Nama Giat Inovatif/), { target: { value: 'Literasi' } });
    fireEvent.click(screen.getByRole('button', { name: /Simpan draft/i }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ kode: 'giat_inovatif', target: 'draft', values: expect.objectContaining({ namaKegiatan: 'Literasi' }) })));
  });

  it('Simpan Draft kosong ditolak di klien', () => {
    const { onSave } = setup();
    fireEvent.click(screen.getByRole('button', { name: /Simpan draft/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('Isi minimal satu kolom');
    expect(onSave).not.toHaveBeenCalled();
  });

  it('Simpan & Kirim mewajibkan field lalu meminta konfirmasi', async () => {
    const { onSave } = setup();
    fireEvent.click(screen.getByRole('button', { name: /Simpan & kirim/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('Lengkapi field wajib');
    fireEvent.change(screen.getByLabelText(/Nama Giat Inovatif/), { target: { value: 'Literasi' } });
    fireEvent.change(screen.getByLabelText(/Link Bukti Fisik/), { target: { value: 'https://drive.google.com/x' } });
    fireEvent.click(screen.getByRole('button', { name: /Simpan & kirim/i }));
    fireEvent.click(screen.getByRole('button', { name: /Ya, Kirim/ }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ target: 'submit' })));
  });

  it('error validasi server dipetakan ke field', async () => {
    const err = Object.assign(new Error('Baris 1: linkBukti tidak valid'), { data: { fields: [{ field: 'linkBukti', message: 'linkBukti harus URL' }] } });
    setup({ onSave: vi.fn().mockRejectedValue(err) });
    fireEvent.change(screen.getByLabelText(/Nama Giat Inovatif/), { target: { value: 'Literasi' } });
    fireEvent.click(screen.getByRole('button', { name: /Simpan draft/i }));
    expect(await screen.findByText('linkBukti harus URL')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Baris 1: linkBukti tidak valid');
  });

  it('tanpa defaultKode operator memilih indikator dulu', () => {
    setup({ defaultKode: null });
    expect(screen.queryByLabelText(/Nama Giat Inovatif/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(/Indikator/));
    fireEvent.click(screen.getByRole('option', { name: /Giat Inovatif/i }));
    expect(screen.getByLabelText(/Nama Giat Inovatif/)).toBeInTheDocument();
  });

  it('menutup dengan perubahan belum disimpan meminta konfirmasi buang', () => {
    const { onClose } = setup();
    fireEvent.change(screen.getByLabelText(/Nama Giat Inovatif/), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Buang' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('baris Ditolak menampilkan alasan penolakan', () => {
    setup({ row: { id: 5, indikatorKode: 'giat_inovatif', status: 'Ditolak', alasan: 'Bukti tahun lalu', namaKegiatan: 'A' } });
    expect(screen.getByText('Bukti tahun lalu')).toBeInTheDocument();
    expect(screen.getByLabelText(/Nama Giat Inovatif/)).toHaveValue('A');
  });
});
