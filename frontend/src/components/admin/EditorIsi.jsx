import { useEditor, useEditorState, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { TextBolder, TextItalic, TextUnderline, TextH, ListBullets, ListNumbers, LinkSimple } from 'phosphor-react';

// Harus sama dengan tag yang diloloskan server (pengumumanService HTML_AMAN).
const EXTENSIONS = [StarterKit.configure({
  heading: { levels: [3] },
  blockquote: false, code: false, codeBlock: false, horizontalRule: false, strike: false,
  link: { openOnClick: false, defaultProtocol: 'https' },
})];

function tautkan(editor) {
  // shortcut: prompt bawaan browser; ganti popover bila admin butuh ubah teks tautan sekaligus
  const url = window.prompt('Alamat tautan (kosongkan untuk menghapus)', editor.getAttributes('link').href || 'https://');
  if (url === null) return;
  const rantai = editor.chain().focus().extendMarkRange('link');
  if (!url.trim() || url.trim() === 'https://') rantai.unsetLink().run();
  else rantai.setLink({ href: url.trim() }).run();
}

const TOMBOL = [
  { key: 'bold', label: 'Tebal', icon: TextBolder, jalankan: (e) => e.chain().focus().toggleBold().run() },
  { key: 'italic', label: 'Miring', icon: TextItalic, jalankan: (e) => e.chain().focus().toggleItalic().run() },
  { key: 'underline', label: 'Garis bawah', icon: TextUnderline, jalankan: (e) => e.chain().focus().toggleUnderline().run() },
  { key: 'heading', label: 'Judul bagian', icon: TextH, jalankan: (e) => e.chain().focus().toggleHeading({ level: 3 }).run() },
  { key: 'bulletList', label: 'Daftar titik', icon: ListBullets, jalankan: (e) => e.chain().focus().toggleBulletList().run() },
  { key: 'orderedList', label: 'Daftar nomor', icon: ListNumbers, jalankan: (e) => e.chain().focus().toggleOrderedList().run() },
  { key: 'link', label: 'Tautan', icon: LinkSimple, jalankan: tautkan },
];

/** Editor WYSIWYG untuk isi pengumuman. `value` hanya dibaca saat pertama dipasang. */
export default function EditorIsi({ value, onChange }) {
  const editor = useEditor({
    extensions: EXTENSIONS,
    content: value,
    editorProps: { attributes: { role: 'textbox', 'aria-label': 'Isi', 'aria-multiline': 'true', class: 'isi-pengumuman min-h-[160px] max-h-[320px] overflow-y-auto px-3 py-2 text-[13px] leading-[1.6] font-medium text-charcoal focus:outline-none' } },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? '' : editor.getHTML()),
  });
  const aktif = useEditorState({
    editor,
    selector: ({ editor }) => Object.fromEntries(TOMBOL.map((t) => [t.key, !!editor?.isActive(t.key)])),
  });
  if (!editor) return null;

  return (
    <div className="mt-1.5 rounded-[12px] border-2 border-zinc-200 bg-white focus-within:border-eager">
      <div role="toolbar" aria-label="Format teks" className="flex flex-wrap gap-1 border-b-2 border-zinc-100 p-1.5">
        {TOMBOL.map(({ key, label, icon: Icon, jalankan }) => (
          <button
            key={key}
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={!!aktif?.[key]}
            onClick={() => jalankan(editor)}
            className={`w-8 h-8 rounded-[8px] border-2 flex items-center justify-center transition ${aktif?.[key] ? 'bg-[#d7ffb8] border-[#89E219] text-[#3c3c3c]' : 'border-transparent text-charcoal hover:border-zinc-200'}`}
          >
            <Icon size={16} weight="bold" />
          </button>
        ))}
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
