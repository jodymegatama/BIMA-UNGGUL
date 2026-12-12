import { useState } from 'react';

export const PAGE_SIZE = 20;
export const OPERATOR_PAGE_SIZE = 15; // tabel di zona operator

const BTN = 'h-7 min-w-[28px] px-2.5 rounded-full border-2 text-[11px] font-black transition active:translate-y-[1px] disabled:opacity-50 disabled:active:translate-y-0';
const IDLE = 'border-zinc-200 bg-white text-charcoal hover:border-charcoal disabled:hover:border-zinc-200';
const ACTIVE = 'bg-ink text-white border-black';

/** Nomor halaman yang tampil: 1, …, sekitar halaman aktif, …, terakhir. */
export function pageItems(page, totalPages) {
  const keep = new Set([1, totalPages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= totalPages));
  const nums = [...keep].sort((a, b) => a - b);
  const out = [];
  nums.forEach((n, i) => {
    if (i > 0 && n - nums[i - 1] > 1) out.push(n - nums[i - 1] === 2 ? n - 1 : `gap-${n}`);
    out.push(n);
  });
  return out;
}

/** Pagination bernomor + info "Menampilkan a–b dari total". page dihitung dari 1. */
export default function Pagination({ page, total, pageSize = PAGE_SIZE, onChange, className = '' }) {
  if (!total) return null; // tabel kosong sudah punya pesan sendiri
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <nav aria-label="Navigasi halaman tabel" className={`px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-faded border-t-2 border-zinc-100 ${className}`}>
      <span>Menampilkan {from}–{to} dari {total}</span>
      {totalPages > 1 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)} className={`${BTN} ${IDLE}`} aria-label="Halaman sebelumnya">Prev</button>
          {pageItems(page, totalPages).map((n) => (typeof n === 'string'
            ? <span key={n} className="px-1 text-faded" aria-hidden="true">…</span>
            : (
              <button key={n} type="button" onClick={() => onChange(n)} aria-label={`Halaman ${n}`} aria-current={n === page ? 'page' : undefined} className={`${BTN} ${n === page ? ACTIVE : IDLE}`}>{n}</button>
            )))}
          <button type="button" disabled={page >= totalPages} onClick={() => onChange(page + 1)} className={`${BTN} ${IDLE}`} aria-label="Halaman berikutnya">Next</button>
        </div>
      )}
    </nav>
  );
}

/**
 * Paginasi sisi klien untuk tabel yang datanya sudah dimuat semua.
 * Halaman kembali ke 1 saat resetKey (mis. filter/pencarian) berubah.
 */
export function useClientPage(items, resetKey = '', pageSize = PAGE_SIZE) {
  const [state, setState] = useState({ page: 1, key: resetKey });
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const page = state.key === resetKey ? Math.min(state.page, totalPages) : 1;
  const offset = (page - 1) * pageSize;
  return {
    page,
    offset,
    pageRows: items.slice(offset, offset + pageSize),
    setPage: (p) => setState({ page: p, key: resetKey }),
    total: items.length,
    pageSize,
  };
}

/** Kelas teks sel kolom No (padding mengikuti tabel masing-masing). */
export const NO_CELL = 'w-12 text-center text-[11px] font-bold text-faded tabular-nums';
