import { describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import Select from './Select.jsx';
import Modal from './Modal.jsx';

const OPSI = [
  { value: '', label: 'Semua' },
  { value: 'a', label: 'Alpha', hint: 'ringkasan a', badge: 'Aktif' },
  { value: 'b', label: 'Beta' },
  { value: 'c', label: 'Gamma', disabled: true },
];

function Wrap({ initial = '', onChange = () => {}, ...rest }) {
  const [v, setV] = useState(initial);
  return <Select aria-label="Uji" value={v} onChange={(x) => { setV(x); onChange(x); }} options={OPSI} {...rest} />;
}
const tombol = () => screen.getByRole('button', { name: 'Uji' });

describe('Select', () => {
  it('buka, pilih dengan klik, onChange menerima nilai, tombol menampilkan label', () => {
    const onChange = vi.fn();
    render(<Wrap onChange={onChange} />);
    expect(tombol()).toHaveTextContent('Semua');
    fireEvent.click(tombol());
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(screen.getByText('ringkasan a')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: /Alpha/ }));
    expect(onChange).toHaveBeenCalledWith('a');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(tombol()).toHaveTextContent('Alpha');
  });

  it('keyboard: panah + Enter memilih, opsi nonaktif dilewati, Esc menutup', () => {
    const onChange = vi.fn();
    render(<Wrap onChange={onChange} />);
    fireEvent.keyDown(tombol(), { key: 'ArrowDown' }); // buka
    fireEvent.keyDown(tombol(), { key: 'ArrowDown' });
    fireEvent.keyDown(tombol(), { key: 'ArrowDown' });
    fireEvent.keyDown(tombol(), { key: 'ArrowDown' }); // Gamma nonaktif → tetap di Beta
    fireEvent.keyDown(tombol(), { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('b');
    fireEvent.keyDown(tombol(), { key: 'Enter' });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    fireEvent.keyDown(tombol(), { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('typeahead melompat ke opsi berawalan huruf', () => {
    const onChange = vi.fn();
    render(<Wrap onChange={onChange} />);
    fireEvent.click(tombol());
    fireEvent.keyDown(tombol(), { key: 'b' });
    fireEvent.keyDown(tombol(), { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('b');
  });

  it('opsi nonaktif tidak bisa dipilih; disabled tidak membuka', () => {
    const onChange = vi.fn();
    const { rerender } = render(<Wrap onChange={onChange} />);
    fireEvent.click(tombol());
    fireEvent.click(screen.getByRole('option', { name: /Gamma/ }));
    expect(onChange).not.toHaveBeenCalled();
    rerender(<Wrap onChange={onChange} disabled />);
    expect(tombol()).toBeDisabled();
  });

  it('klik di luar menutup daftar', () => {
    render(<Wrap />);
    fireEvent.click(tombol());
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('filter: tanda aktif hanya bila nilai bukan kosong; field menampilkan placeholder', () => {
    const { rerender } = render(<Select aria-label="Uji" variant="filter" value="" onChange={() => {}} options={OPSI} />);
    expect(tombol().className).not.toContain('#d7ffb8');
    rerender(<Select aria-label="Uji" variant="filter" value="a" onChange={() => {}} options={OPSI} />);
    expect(tombol().className).toContain('#d7ffb8');
    rerender(<Select aria-label="Uji" variant="field" value="zzz" placeholder="Pilih indikator…" onChange={() => {}} options={OPSI} />);
    expect(tombol()).toHaveTextContent('Pilih indikator…');
  });

  it('kotak cari otomatis untuk > 8 opsi dan menyaring daftar', () => {
    const banyak = Array.from({ length: 10 }, (_, i) => ({ value: String(i), label: i === 7 ? 'Unik tujuh' : `Opsi ${i}` }));
    const onChange = vi.fn();
    render(<Select aria-label="Uji" value="" onChange={onChange} options={banyak} />);
    fireEvent.click(tombol());
    fireEvent.change(screen.getByLabelText('Cari opsi'), { target: { value: 'unik' } });
    expect(screen.getAllByRole('option')).toHaveLength(1);
    fireEvent.keyDown(screen.getByLabelText('Cari opsi'), { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('7');
  });

  it('label <label htmlFor> memegang tombol', () => {
    render(<><label htmlFor="x-1">Role</label><Select id="x-1" value="a" onChange={() => {}} options={OPSI} /></>);
    expect(screen.getByLabelText('Role')).toHaveTextContent('Alpha');
  });

  it('di dalam Modal: Esc hanya menutup daftar, modal tetap terbuka; Esc kedua menutup modal', () => {
    const onClose = vi.fn();
    render(<Modal open onClose={onClose} title="Uji modal"><Wrap /></Modal>);
    fireEvent.click(tombol());
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    fireEvent.keyDown(tombol(), { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(tombol(), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
