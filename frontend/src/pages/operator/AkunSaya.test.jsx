import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import AkunSaya from './AkunSaya.jsx';

const changePassword = vi.fn();
vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { role: 'operator', name: 'Operator Uji', nsm: '999999990001', namaMadrasah: 'MI Uji' },
    changePassword,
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
