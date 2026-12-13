import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import AkunSaya from './AkunSaya.jsx';

const changePassword = vi.fn();
const updateProfile = vi.fn();
vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { role: 'operator', name: 'Operator Uji', nsm: '999999990001', namaMadrasah: 'MI Uji', email: 'uji@example.com', telepon: '081234567890' },
    changePassword,
    updateProfile,
  }),
}));

const openModal = () => fireEvent.click(screen.getByRole('button', { name: /ubah password/i }));
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('AkunSaya', () => {
  beforeEach(() => { changePassword.mockReset(); });

  it('form tidak tampil langsung; card keamanan punya tombol Ubah password', () => {
    render(<AkunSaya />);
    expect(screen.getByText('Keamanan akun')).toBeInTheDocument();
    expect(screen.queryByLabelText('Password saat ini')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('tombol membuka modal berisi form lengkap, fokus di field pertama', () => {
    render(<AkunSaya />);
    openModal();
    const dialog = screen.getByRole('dialog', { name: /ubah password/i });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByLabelText('Password saat ini')).toHaveFocus();
    expect(screen.getByLabelText('Password baru')).toBeInTheDocument();
    expect(screen.getByLabelText('Konfirmasi password baru')).toBeInTheDocument();
    expect(screen.getByText('Simbol hanya @ $ ! % * ? &')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Batal' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /simpan password/i })).toBeInTheDocument();
  });

  it('Batal dan Escape menutup modal tanpa request', () => {
    render(<AkunSaya />);
    openModal();
    fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    openModal();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(changePassword).not.toHaveBeenCalled();
  });

  it('sukses: modal tertutup dan banner tampil di card keamanan', async () => {
    changePassword.mockResolvedValue({});
    render(<AkunSaya />);
    openModal();
    type('Password saat ini', 'Lama12345');
    type('Password baru', 'Baru67890');
    type('Konfirmasi password baru', 'Baru67890');
    fireEvent.click(screen.getByRole('button', { name: /simpan password/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('status')).toHaveTextContent('Password berhasil diubah');
    expect(screen.getByText('Baru saja diubah')).toBeInTheDocument();
  });
});

describe('AkunSaya — ubah data', () => {
  beforeEach(() => { updateProfile.mockReset(); });

  it('menampilkan kontak telepon dan form terisi data sekarang', () => {
    render(<AkunSaya />);
    expect(screen.getByText('081234567890')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /ubah data/i }));
    expect(screen.getByLabelText('Nama')).toHaveValue('Operator Uji');
    expect(screen.getByLabelText('Email')).toHaveValue('uji@example.com');
    expect(screen.getByLabelText('Kontak no. telepon')).toHaveValue('081234567890');
  });

  it('simpan memanggil updateProfile lalu menutup modal', async () => {
    updateProfile.mockResolvedValue({});
    render(<AkunSaya />);
    fireEvent.click(screen.getByRole('button', { name: /ubah data/i }));
    fireEvent.change(screen.getByLabelText('Nama'), { target: { value: 'Nama Baru' } });
    fireEvent.change(screen.getByLabelText('Kontak no. telepon'), { target: { value: '085555555555' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    await waitFor(() => expect(updateProfile).toHaveBeenCalledWith({ name: 'Nama Baru', email: 'uji@example.com', telepon: '085555555555' }));
    await waitFor(() => expect(screen.queryByLabelText('Nama')).not.toBeInTheDocument());
  });

  it('error server tampil di dalam modal dan modal tetap terbuka', async () => {
    updateProfile.mockRejectedValue(new Error('Email sudah terdaftar'));
    render(<AkunSaya />);
    fireEvent.click(screen.getByRole('button', { name: /ubah data/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Email sudah terdaftar');
    expect(screen.getByLabelText('Nama')).toBeInTheDocument();
  });
});
