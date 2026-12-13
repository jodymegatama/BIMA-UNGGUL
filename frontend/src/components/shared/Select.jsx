import { useState, useRef, useEffect, useId, useLayoutEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { CaretDown, Check, MagnifyingGlass, CalendarBlank } from 'phosphor-react';

/**
 * Select — dropdown seragam bergaya Duolingo, pengganti <select> bawaan.
 *
 * variant: 'hero'   → tombol hijau + tepi 3D (pilihan utama halaman; pakai `label` & `icon`)
 *          'filter' → pill putih untuk toolbar (hijau muda saat filter aktif = value ≠ '')
 *          'field'  → kotak isian form (size 'md' h-10 | 'lg' h-12; `error` string → tepi merah)
 * options: [{ value, label, hint?, badge?, disabled? }]
 * netral: nilai yang berarti "tanpa filter" (default ''); selain itu varian filter ditandai aktif.
 * onChange(value) menerima nilai opsi langsung (bukan event).
 * Daftar dirender lewat portal (fixed) agar tidak terpotong modal/drawer. Esc hanya menutup daftar
 * (stopPropagation) sehingga modal induk tidak ikut tertutup. Fokus tetap di tombol
 * (aria-activedescendant), kecuali ada kotak cari (otomatis bila opsi > 8).
 */

const TRIGGER = {
  hero: 'h-12 pl-3 pr-4 rounded-[14px] bg-[#58CC02] border-2 border-[#58A700] shadow-[0_4px_0_#58A700] text-white hover:brightness-105 active:translate-y-[2px] active:shadow-[0_2px_0_#58A700]',
  filter: 'h-9 px-3.5 rounded-full border-2 text-[12px] font-black shadow-[0_2px_0_#e5e5e5] hover:border-charcoal',
  field: 'w-full px-3 rounded-[12px] border-2 bg-white text-[13px] font-bold text-charcoal focus:outline-none focus:ring-2',
};

function triggerClass(variant, { size, error, filterAktif, disabled }) {
  if (variant === 'filter') {
    return `${TRIGGER.filter} ${size === 'lg' ? '!h-11 !rounded-[12px]' : ''} ${filterAktif
      ? 'bg-[#d7ffb8] border-[#89E219] text-[#3c3c3c] dark:bg-[#1d3a10] dark:border-[#58A700] dark:text-[#e7eaf8]'
      : 'bg-white border-zinc-200 text-charcoal'}`;
  }
  if (variant === 'field') {
    const h = size === 'lg' ? 'h-12' : 'h-10';
    const tone = error ? 'border-red-400 focus:ring-red-100' : 'border-zinc-200 focus:border-eager focus:ring-eager/20';
    return `${TRIGGER.field} ${h} ${tone} ${disabled ? 'bg-zinc-50 text-faded cursor-not-allowed' : ''}`;
  }
  return TRIGGER.hero;
}

export default function Select({
  variant = 'filter', value, onChange, options = [], label, icon: Icon = CalendarBlank, placeholder = 'Pilih…',
  id, name, 'aria-label': ariaLabel, disabled = false, error, netral = '', size = 'md', searchable = 'auto', align = 'start',
}) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [aktif, setAktif] = useState(0);
  const [q, setQ] = useState('');
  const [pos, setPos] = useState(null);
  const btn = useRef(null);
  const panel = useRef(null);
  const cari = useRef(null);
  const ketik = useRef({ s: '', t: 0 });

  const dapatCari = searchable === true || (searchable === 'auto' && options.length > 8);
  const terpilih = options.find((o) => String(o.value) === String(value));
  const tampil = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? options.filter((o) => `${o.label} ${o.hint || ''}`.toLowerCase().includes(t)) : options;
  }, [options, q]);

  const buka = () => {
    if (disabled) return;
    setQ('');
    setAktif(Math.max(0, options.findIndex((o) => String(o.value) === String(value))));
    setOpen(true);
  };
  const tutup = (fokus = true) => { setOpen(false); if (fokus) btn.current?.focus(); };
  const pilih = (o) => { if (o.disabled) return; onChange?.(o.value); tutup(); };

  // posisi panel: di bawah tombol, membalik ke atas bila ruang bawah sempit
  useLayoutEffect(() => {
    if (!open) return undefined;
    const hitung = () => {
      const r = btn.current?.getBoundingClientRect();
      if (!r) return;
      const lebar = variant === 'hero' ? Math.max(r.width, 300) : Math.max(r.width, variant === 'filter' ? 220 : 0);
      const bawah = window.innerHeight - r.bottom - 12;
      const atas = r.top - 12;
      const keAtas = bawah < 220 && atas > bawah;
      const left = align === 'end' ? Math.max(8, r.right - lebar) : Math.min(r.left, Math.max(8, window.innerWidth - lebar - 8));
      setPos({ left, width: Math.min(lebar, window.innerWidth - 16), maxH: Math.min(340, keAtas ? atas : bawah), ...(keAtas ? { bottom: window.innerHeight - r.top + 8 } : { top: r.bottom + 8 }) });
    };
    hitung();
    window.addEventListener('resize', hitung);
    window.addEventListener('scroll', hitung, true);
    return () => { window.removeEventListener('resize', hitung); window.removeEventListener('scroll', hitung, true); };
  }, [open, variant, align]);

  useEffect(() => {
    if (!open) return undefined;
    const luar = (e) => { if (!btn.current?.contains(e.target) && !panel.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', luar);
    return () => document.removeEventListener('mousedown', luar);
  }, [open]);

  useEffect(() => { if (open && dapatCari && pos) cari.current?.focus(); }, [open, dapatCari, !!pos]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (open) document.getElementById(`${uid}-o${aktif}`)?.scrollIntoView?.({ block: 'nearest' }); }, [open, aktif, uid]);

  const geser = (arah) => {
    // lompati opsi nonaktif; bila tidak ada opsi aktif di arah itu, tetap di tempat
    for (let n = aktif + arah; n >= 0 && n < tampil.length; n += arah) {
      if (!tampil[n].disabled) { setAktif(n); return; }
    }
  };

  const onKey = (e) => {
    if (e.key === 'Escape') { if (open) { e.stopPropagation(); tutup(); } return; }
    if (e.key === 'Tab') { if (open) setOpen(false); return; }
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); buka(); }
      return;
    }
    if (e.key === 'ArrowDown') { e.preventDefault(); geser(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); geser(-1); }
    else if (e.key === 'Home') { e.preventDefault(); setAktif(0); }
    else if (e.key === 'End') { e.preventDefault(); setAktif(Math.max(0, tampil.length - 1)); }
    else if (e.key === 'Enter' || (e.key === ' ' && !dapatCari)) { e.preventDefault(); if (tampil[aktif]) pilih(tampil[aktif]); }
    else if (!dapatCari && e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      // typeahead: ketik huruf awal untuk melompat ke opsi
      const now = Date.now();
      ketik.current = { s: (now - ketik.current.t < 600 ? ketik.current.s : '') + e.key.toLowerCase(), t: now };
      const i = tampil.findIndex((o) => !o.disabled && o.label.toLowerCase().startsWith(ketik.current.s));
      if (i >= 0) setAktif(i);
    }
  };

  const filterAktif = variant === 'filter' && terpilih && String(terpilih.value) !== String(netral);
  const teks = terpilih ? terpilih.label : placeholder;

  const daftar = open && pos && createPortal(
    <div
      ref={panel}
      style={{ position: 'fixed', left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom, maxHeight: pos.maxH, zIndex: 70 }}
      className="flex flex-col rounded-[16px] border-2 border-zinc-200 bg-white p-1.5 shadow-[0_4px_0_#e5e5e5,0_16px_32px_-12px_rgba(0,0,0,0.25)]"
    >
      {dapatCari && (
        <div className="relative mb-1.5 shrink-0">
          <MagnifyingGlass size={14} weight="bold" className="absolute left-3 top-1/2 -translate-y-1/2 text-faded" />
          <input
            ref={cari} value={q} onChange={(e) => { setQ(e.target.value); setAktif(0); }} onKeyDown={onKey}
            placeholder="Cari…" aria-label="Cari opsi" aria-controls={`${uid}-list`}
            className="w-full h-9 pl-8 pr-3 rounded-[10px] border-2 border-zinc-200 bg-white text-[13px] font-bold text-charcoal focus:outline-none focus:border-eager"
          />
        </div>
      )}
      <ul id={`${uid}-list`} role="listbox" aria-label={ariaLabel || label || 'Pilihan'} className="overflow-y-auto min-h-0">
        {tampil.length === 0 && <li className="px-3 py-3 text-[12px] font-bold text-faded">Tidak ada hasil</li>}
        {tampil.map((o, i) => {
          const dipilih = String(o.value) === String(value);
          return (
            <li
              key={String(o.value)} id={`${uid}-o${i}`} role="option" aria-selected={dipilih} aria-disabled={o.disabled || undefined}
              onMouseEnter={() => setAktif(i)} onClick={() => pilih(o)}
              className={`flex items-center gap-3 px-3 ${o.hint ? 'py-2.5' : 'py-2'} rounded-[12px] border-2 transition ${o.disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'} ${dipilih ? 'bg-[#d7ffb8] border-[#89E219] dark:bg-[#1d3a10] dark:border-[#58A700]' : aktif === i ? 'bg-zinc-50 border-zinc-200' : 'border-transparent'}`}
            >
              <span className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center ${dipilih ? 'bg-[#58CC02] text-white' : 'bg-zinc-100 text-transparent'}`}><Check size={14} weight="bold" /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-display font-black text-[#3c3c3c] dark:text-[#e7eaf8] truncate">{o.label}</span>
                {o.hint && <span className="block text-[11px] font-medium text-[#777777] dark:text-[#aab3dd]">{o.hint}</span>}
              </span>
              {o.badge && <span className="shrink-0 h-5 px-2 rounded-full bg-zinc-50 border-2 border-zinc-100 text-[10px] font-black text-pencil inline-flex items-center">{o.badge}</span>}
            </li>
          );
        })}
      </ul>
    </div>,
    document.body,
  );

  return (
    <>
      <button
        ref={btn} id={id} type="button" disabled={disabled}
        aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? `${uid}-list` : undefined}
        aria-activedescendant={open && !dapatCari && tampil[aktif] ? `${uid}-o${aktif}` : undefined}
        aria-label={ariaLabel} aria-invalid={error ? true : undefined}
        onClick={() => (open ? tutup(false) : buka())} onKeyDown={onKey}
        className={`${variant === 'field' ? 'flex' : 'inline-flex'} items-center gap-2 text-left transition ${triggerClass(variant, { size, error, filterAktif, disabled })}`}
      >
        {variant === 'hero' ? (
          <>
            <span className="w-7 h-7 rounded-[9px] bg-[rgba(255,255,255,0.22)] flex items-center justify-center shrink-0"><Icon size={16} weight="fill" /></span>
            <span className="leading-tight">
              {label && <span className="block text-[10px] font-black tracking-[0.1em] uppercase text-[#d7ffb8]">{label}</span>}
              <span className="block text-[14px] font-display font-black">{teks}</span>
            </span>
          </>
        ) : (
          <span className={`min-w-0 flex-1 truncate ${variant === 'field' && !terpilih ? 'text-faded' : ''}`}>{teks}</span>
        )}
        <CaretDown size={variant === 'hero' ? 16 : 14} weight="bold" className={`shrink-0 transition-transform ${variant === 'hero' ? 'ml-1' : ''} ${open ? 'rotate-180' : ''}`} />
      </button>
      {name && <input type="hidden" name={name} value={value ?? ''} />}
      {daftar}
    </>
  );
}
