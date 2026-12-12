import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import SkorCard from './SkorCard.jsx';
import IndikatorTabs from './IndikatorTabs.jsx';
import { SkorSimulasiDetail, SkorSimulasiForm } from './SkorSimulasi.jsx';

const apiFetch = vi.fn();
vi.mock('../../lib/api', () => ({ apiFetch: (...a) => apiFetch(...a) }));

describe('SkorCard', () => {
  it('skor sekarang + simulasi + selisih', () => {
    render(<SkorCard skor={{ total: { sekarang: 40, potensi: 169.8 } }} />);
    expect(screen.getByText('40')).toBeInTheDocument();
    expect(screen.getByText('169.8')).toBeInTheDocument();
    expect(screen.getByText('(+129.8)')).toBeInTheDocument();
    expect(screen.getByText('Sementara')).toBeInTheDocument();
  });
  it('tanpa bobot → "-" + penjelasan; final → label Final', () => {
    render(<SkorCard skor={{ tanpaBobot: true, total: null }} final />);
    expect(screen.getByText('-')).toBeInTheDocument();
    expect(screen.getByText(/Bobot periode belum diatur/)).toBeInTheDocument();
    expect(screen.getByText('Final')).toBeInTheDocument();
  });
});

describe('IndikatorTabs simulasi', () => {
  const list = [{ kode: 'diklat', nama: 'Diklat', short: 'Diklat' }, { kode: 'rasio', nama: 'Rasio', short: 'Rasio' }];
  it('tampil sekarang→potensi hanya bila beda', () => {
    render(<IndikatorTabs indikatorList={list} activeKode={null} onChange={() => {}} skorMap={{ diklat: { sekarang: 3, potensi: 8 }, rasio: { sekarang: 5, potensi: 5 } }} />);
    expect(screen.getByTestId('sim-diklat')).toHaveTextContent('3→8');
    expect(screen.queryByTestId('sim-rasio')).toBeNull();
  });
  it('tanpa skorMap tidak ada simulasi', () => {
    render(<IndikatorTabs indikatorList={list} activeKode={null} onChange={() => {}} />);
    expect(screen.queryByTestId('sim-diklat')).toBeNull();
  });
});

describe('SkorSimulasiDetail', () => {
  const row = (status, p) => ({ status, _raw: { skorPreview: p } });
  it('teks sesuai status', () => {
    const p = { delta: 5, aturan: '5 poin per capaian' };
    const { rerender } = render(<SkorSimulasiDetail row={row('Disetujui', p)} />);
    expect(screen.getByText(/Menyumbang/)).toBeInTheDocument();
    rerender(<SkorSimulasiDetail row={row('Menunggu', p)} />);
    expect(screen.getByText(/Bila disetujui/)).toBeInTheDocument();
    rerender(<SkorSimulasiDetail row={row('Ditolak', p)} />);
    expect(screen.getByText(/saat ini tidak masuk skor/)).toBeInTheDocument();
  });
  it('tanpa bobot → peringatan; tanpa preview → kosong', () => {
    const { container, rerender } = render(<SkorSimulasiDetail row={row('Draft', { tanpaBobot: true })} />);
    expect(screen.getByText(/Bobot indikator ini belum diatur/)).toBeInTheDocument();
    rerender(<SkorSimulasiDetail row={{ status: 'Draft', _raw: {} }} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('SkorSimulasiForm', () => {
  beforeEach(() => { apiFetch.mockReset(); vi.useFakeTimers({ shouldAdvanceTime: true }); });

  it('strip statis + estimasi live setelah debounce; tidak ada estimasi saat belum terisi', async () => {
    apiFetch.mockResolvedValue({ preview: { delta: 7.5 } });
    const info = { sekarang: 0, potensi: 14.5, aturan: 'Persentase × 10' };
    const { rerender } = render(<SkorSimulasiForm info={info} indikatorId={9} values={{ pembilang: '', penyebut: '' }} />);
    expect(screen.getByText(/bila semua capaiannya terverifikasi/)).toBeInTheDocument();
    await act(async () => { vi.advanceTimersByTime(500); });
    expect(apiFetch).not.toHaveBeenCalled();
    rerender(<SkorSimulasiForm info={info} indikatorId={9} values={{ pembilang: '30', penyebut: '' }} />);
    await act(async () => { vi.advanceTimersByTime(500); });
    expect(apiFetch).not.toHaveBeenCalled(); // rasio butuh keduanya
    rerender(<SkorSimulasiForm info={info} indikatorId={9} values={{ pembilang: '30', penyebut: '40' }} />);
    await act(async () => { vi.advanceTimersByTime(500); });
    await waitFor(() => expect(screen.getByText('+7.5 poin')).toBeInTheDocument());
    vi.useRealTimers();
  });

  it('tanpa info → tidak render', () => {
    const { container } = render(<SkorSimulasiForm info={undefined} indikatorId={9} values={{}} />);
    expect(container).toBeEmptyDOMElement();
  });
});
