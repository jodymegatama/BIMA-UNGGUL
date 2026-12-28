/** Isi pengumuman (HTML). Sudah disaring server saat disimpan — jangan beri HTML dari sumber lain. */
export default function IsiPengumuman({ html, className = '' }) {
  return <div className={`isi-pengumuman text-[13px] leading-[1.6] font-medium text-charcoal ${className}`} dangerouslySetInnerHTML={{ __html: html || '' }} />;
}
