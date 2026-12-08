import { cloneElement, useId } from 'react';

/**
 * Tooltip — label halus saat hover/fokus keyboard. Murni CSS (group-hover), tanpa portal.
 * align: 'center' | 'end' (end = rata kanan, untuk ikon di tepi kanan tabel agar tidak meluber).
 */
export default function Tooltip({ label, children, align = 'center' }) {
  const id = useId();
  if (!label) return children;
  const pos = align === 'end' ? 'right-0' : 'left-1/2 -translate-x-1/2';
  return (
    <span className="relative inline-flex group/tt">
      {cloneElement(children, { 'aria-describedby': id })}
      <span
        role="tooltip"
        id={id}
        className={`pointer-events-none absolute bottom-full mb-1.5 z-30 whitespace-nowrap rounded-[8px] bg-ink px-2 py-1 text-[11px] font-bold text-white shadow-float opacity-0 translate-y-0.5 transition duration-150 group-hover/tt:opacity-100 group-hover/tt:translate-y-0 group-focus-within/tt:opacity-100 group-focus-within/tt:translate-y-0 ${pos}`}
      >
        {label}
      </span>
    </span>
  );
}
