import { describe, it, expect, vi } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import CapaianTable from './CapaianTable';

const row = (id, status) => ({ id, status, indikatorKode: 'diklat', indikatorNama: 'Diklat', summary: [`Kegiatan ${id}`], updatedAt: '2026-12-01', alasan: status === 'Ditolak' ? 'Bukti buram' : null });
const ROWS = [row(1, 'Draft'), row(2, 'Ditolak'), row(3, 'Menunggu'), row(4, 'Disetujui')];

function setup(props = {}) {
  const handlers = { onView: vi.fn(), onEdit: vi.fn(), onSubmit: vi.fn(), onDelete: vi.fn(), onRequestDelete: vi.fn(), onToggle: vi.fn(), onToggleAll: vi.fn() };
  render(<CapaianTable rows={ROWS} selected={new Set()} {...handlers} {...props} />);
  // desktop & mobile sama-sama dirender di jsdom — uji tabel desktop
  return { handlers, table: within(screen.getByRole('table')) };
}

const btn = (scope, rowName, label) => within(scope.getByText(rowName).closest('tr')).getByRole('button', { name: label });

describe('CapaianTable', () => {
  it('selalu merender 4 icon button di setiap baris', () => {
    const { table } = setup();
    for (const r of ROWS) {
      const tr = within(table.getByText(r.summary[0]).closest('tr'));
      const hapus = r.status === 'Disetujui' ? 'Ajukan hapus' : 'Hapus draft';
      ['Lihat detail', 'Edit capaian', 'Kirim untuk validasi', hapus].forEach((name) => expect(tr.getByRole('button', { name })).toBeInTheDocument());
    }
  });

  it('aksi aktif/nonaktif sesuai status', () => {
    const { table } = setup();
    expect(btn(table, 'Kegiatan 1', 'Hapus draft')).not.toHaveAttribute('aria-disabled');
    expect(btn(table, 'Kegiatan 2', 'Edit capaian')).not.toHaveAttribute('aria-disabled');
    expect(btn(table, 'Kegiatan 2', 'Hapus draft')).toHaveAttribute('aria-disabled', 'true');
    expect(btn(table, 'Kegiatan 3', 'Edit capaian')).toHaveAttribute('aria-disabled', 'true');
    expect(btn(table, 'Kegiatan 4', 'Kirim untuk validasi')).toHaveAttribute('aria-disabled', 'true');
    expect(btn(table, 'Kegiatan 4', 'Lihat detail')).not.toHaveAttribute('aria-disabled');
  });

  it('tooltip nonaktif menjelaskan alasan, klik nonaktif tidak memanggil handler', () => {
    const { table, handlers } = setup();
    const del = btn(table, 'Kegiatan 3', 'Hapus draft');
    expect(document.getElementById(del.getAttribute('aria-describedby'))).toHaveTextContent('Hanya draft yang bisa dihapus');
    fireEvent.click(del);
    expect(handlers.onDelete).not.toHaveBeenCalled();
    fireEvent.click(btn(table, 'Kegiatan 1', 'Hapus draft'));
    expect(handlers.onDelete).toHaveBeenCalledWith(ROWS[0]);
  });

  it('checkbox hanya aktif untuk Draft & Ditolak', () => {
    const { table } = setup();
    expect(table.getByRole('checkbox', { name: 'Pilih baris 1' })).toBeEnabled();
    expect(table.getByRole('checkbox', { name: 'Pilih baris 2' })).toBeEnabled();
    expect(table.getByRole('checkbox', { name: 'Pilih baris 3' })).toBeDisabled();
    expect(table.getByRole('checkbox', { name: 'Pilih baris 4' })).toBeDisabled();
  });

  it('saat cutoff semua aksi tulis nonaktif dengan alasan cutoff', () => {
    const { table } = setup({ locked: true });
    const edit = btn(table, 'Kegiatan 1', 'Edit capaian');
    expect(edit).toHaveAttribute('aria-disabled', 'true');
    expect(document.getElementById(edit.getAttribute('aria-describedby'))).toHaveTextContent('Input ditutup');
    expect(table.getByRole('checkbox', { name: 'Pilih baris 1' })).toBeDisabled();
  });

  it('menampilkan alasan penolakan di baris Ditolak', () => {
    const { table } = setup();
    expect(table.getByText('Ditolak: Bukti buram')).toBeInTheDocument();
  });

  it('baris Disetujui: ikon Ajukan hapus aktif (tetap aktif saat cut-off), nonaktif bila sudah menunggu', () => {
    const rows = [row(4, 'Disetujui'), { ...row(5, 'Disetujui'), hapusReq: { status: 'menunggu' } }];
    const { table, handlers } = setup({ rows, locked: true });
    fireEvent.click(btn(table, 'Kegiatan 4', 'Ajukan hapus'));
    expect(handlers.onRequestDelete).toHaveBeenCalledWith(rows[0]);
    const pending = btn(table, 'Kegiatan 5', 'Ajukan hapus');
    expect(pending).toHaveAttribute('aria-disabled', 'true');
    expect(table.getByText('Hapus diminta')).toBeInTheDocument();
  });

  it('badge Hapus ditolak tampil; readOnly hanya ikon Lihat dan tanpa checkbox', () => {
    const rows = [{ ...row(4, 'Disetujui'), hapusReq: { status: 'ditolak' } }];
    const { table } = setup({ rows, readOnly: true });
    expect(table.getByText('Hapus ditolak')).toBeInTheDocument();
    expect(table.queryByRole('checkbox')).toBeNull();
    expect(table.getAllByRole('button')).toHaveLength(1);
  });
});
