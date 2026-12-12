import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import PasswordChangeForm from './PasswordChangeForm.jsx';

const changePassword = vi.fn();
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ changePassword }) }));

const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const submit = () => fireEvent.click(screen.getByRole('button', { name: /simpan password/i }));
const rule = (text) => screen.getByText(text).closest('li');

function fillValid() {
  type('Password saat ini', 'Lama12345');
  type('Password baru', 'Baru67890');
  type('Konfirmasi password baru', 'Baru67890');
}

describe('PasswordChangeForm', () => {
  beforeEach(() => { changePassword.mockReset(); });

  it('checklist berubah saat mengetik, sesuai aturan backend', () => {
    render(<PasswordChangeForm />);
    type('Password baru', 'abc');
    expect(rule('Huruf kecil')).toHaveTextContent('(terpenuhi)');
    expect(rule('Huruf besar')).toHaveTextContent('(belum)');
    expect(rule('Minimal 8 karakter')).toHaveTextContent('(belum)');
    type('Password baru', 'Abcdefg1');
    for (const t of ['Minimal 8 karakter', 'Huruf kecil', 'Huruf besar', 'Angka', 'Simbol hanya @ $ ! % * ? &']) {
      expect(rule(t)).toHaveTextContent('(terpenuhi)');
    }
    type('Password baru', 'Abcdefg1 #');
    expect(rule('Simbol hanya @ $ ! % * ? &')).toHaveTextContent('(belum)');
  });

  it('indikator konfirmasi cocok / belum sama', () => {
    render(<PasswordChangeForm />);
    type('Password baru', 'Baru67890');
    type('Konfirmasi password baru', 'Baru6');
    expect(screen.getByText('Belum sama')).toBeInTheDocument();
    type('Konfirmasi password baru', 'Baru67890');
    expect(screen.getByText('Cocok')).toBeInTheDocument();
  });

  it('validasi klien mencegah request bila syarat belum terpenuhi', () => {
    render(<PasswordChangeForm />);
    type('Password baru', 'pendek');
    submit();
    expect(screen.getByText('Password saat ini wajib diisi.')).toBeInTheDocument();
    expect(changePassword).not.toHaveBeenCalled();
  });

  it('sukses: form dikosongkan, banner tampil, onSuccess dipanggil', async () => {
    changePassword.mockResolvedValue({});
    const onSuccess = vi.fn();
    render(<PasswordChangeForm successMessage="Password berhasil diubah." onSuccess={onSuccess} />);
    fillValid();
    submit();
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Password berhasil diubah.'));
    expect(changePassword).toHaveBeenCalledWith('Lama12345', 'Baru67890');
    expect(onSuccess).toHaveBeenCalled();
    expect(screen.getByLabelText('Password saat ini')).toHaveValue('');
    expect(screen.getByLabelText('Password baru')).toHaveValue('');
  });

  it('INVALID_CURRENT_PASSWORD tampil di field password saat ini', async () => {
    changePassword.mockImplementation(async () => { throw Object.assign(new Error('Password saat ini salah'), { code: 'INVALID_CURRENT_PASSWORD', status: 400 }); });
    render(<PasswordChangeForm />);
    fillValid();
    submit();
    const input = screen.getByLabelText('Password saat ini');
    await waitFor(() => expect(input).toHaveAttribute('aria-invalid', 'true'));
    expect(input).toHaveAccessibleDescription(/Password saat ini salah/);
    expect(input).toHaveFocus();
  });

  it('SAME_AS_CURRENT tampil di field password baru', async () => {
    changePassword.mockImplementation(async () => { throw Object.assign(new Error('Password baru harus berbeda dari password saat ini'), { code: 'SAME_AS_CURRENT', status: 400 }); });
    render(<PasswordChangeForm />);
    fillValid();
    submit();
    await waitFor(() => expect(screen.getByLabelText('Password baru')).toHaveAttribute('aria-invalid', 'true'));
    expect(screen.getByText('Password baru harus berbeda dari password saat ini')).toBeInTheDocument();
  });

  it('429 menampilkan banner dan mengunci tombol', async () => {
    changePassword.mockImplementation(async () => { throw Object.assign(new Error('Terlalu banyak percobaan ganti password. Coba lagi dalam 15 menit.'), { code: 'TOO_MANY_ATTEMPTS', status: 429 }); });
    render(<PasswordChangeForm />);
    fillValid();
    submit();
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Terlalu banyak percobaan'));
    expect(screen.getByRole('button', { name: /simpan password/i })).toBeDisabled();
  });
});
