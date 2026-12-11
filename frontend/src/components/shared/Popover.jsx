import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * Popover — panel kecil berposisi `fixed` di dekat elemen anchor (rect dari getBoundingClientRect),
 * jadi tidak terpotong oleh `overflow-x-auto` tabel. Rata kanan ke anchor; naik ke atas bila ruang
 * bawah tidak cukup. Tutup via Esc, klik di luar, atau scroll/resize (posisi fixed tidak ikut scroll).
 */
export default function Popover({ anchorRect, onClose, width = 300, children, label }) {
  const ref = useRef(null);
  const [pos, setPos] = useState(null);

  useLayoutEffect(() => {
    if (!anchorRect || !ref.current) return;
    const h = ref.current.offsetHeight;
    const below = anchorRect.bottom + 6;
    const top = below + h > window.innerHeight - 8 ? Math.max(8, anchorRect.top - h - 6) : below;
    const left = Math.min(Math.max(8, anchorRect.right - width), window.innerWidth - width - 8);
    setPos({ top, left }); // ukur DOM lalu posisikan (layout effect)
  }, [anchorRect, width]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
    const onMove = () => onClose();
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('resize', onMove);
      window.removeEventListener('scroll', onMove, true);
    };
  }, [onClose]);

  // preventScroll: saat fokus, panel masih di posisi -9999 — tanpa ini halaman ikut scroll & popover langsung tertutup
  useEffect(() => { ref.current?.querySelector('textarea, button, input')?.focus({ preventScroll: true }); }, []);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={label}
      onClick={(e) => e.stopPropagation()}
      style={{ width, top: pos?.top ?? -9999, left: pos?.left ?? -9999 }}
      className="fixed z-[60] rounded-[14px] border-2 border-zinc-200 bg-white p-3 shadow-float"
    >
      {children}
    </div>
  );
}
