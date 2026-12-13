import { useCallback, useEffect, useRef, useState } from 'react';
import { UserCircle, LockKey, Info, ShieldCheck, CheckCircle, Laptop, X, PencilSimple } from 'phosphor-react';
import { useAuth } from '../../context/AuthContext';
import PasswordChangeForm from '../../components/auth/PasswordChangeForm';
import Modal from '../../components/shared/Modal';

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

function InfoItem({ label, children, mono }) {
  return (
    <div className="rounded-[12px] bg-zinc-50 border-2 border-zinc-100 p-3">
      <div className="text-[11px] font-black tracking-wide text-faded uppercase">{label}</div>
      <div className={`text-[13px] font-black text-charcoal mt-1 break-words ${mono ? 'font-mono' : ''}`}>{children || '—'}</div>
    </div>
  );
}

function CardTitle({ icon: Icon, children, id }) {
  return (
    <h2 id={id} className="font-display font-black text-[14px] text-charcoal flex items-center gap-2">
      <span className="w-8 h-8 rounded-full bg-zinc-50 border-2 border-zinc-200 flex items-center justify-center">
        <Icon size={16} weight="regular" color="#777777" />
      </span>
      {children}
    </h2>
  );
}

/**
 * Modal ubah password. Esc / Batal / X menutup; klik backdrop sengaja tidak,
 * agar isian password tidak hilang karena salah klik. Fokus dikunci di dalam modal
 * dan dikembalikan ke tombol pemicu saat ditutup.
 */
function PasswordModal({ onClose, onSuccess }) {
  const panelRef = useRef(null);

  useEffect(() => {
    const trigger = document.activeElement;
    panelRef.current?.querySelector('input')?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key !== 'Tab' || !panelRef.current) return;
      const els = [...panelRef.current.querySelectorAll(FOCUSABLE)];
      if (!els.length) return;
      const first = els[0];
      const last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); trigger?.focus?.(); };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30" aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pw-modal-title"
        className="relative w-full max-w-[480px] max-h-[90dvh] flex flex-col rounded-[16px] border-2 border-zinc-200 bg-white shadow-float overflow-hidden"
      >
        <div className="h-14 px-5 flex items-center justify-between border-b-2 border-zinc-100 bg-zinc-50/60 shrink-0">
          <h3 id="pw-modal-title" className="font-display font-black text-[15px] text-charcoal flex items-center gap-2">
            <LockKey size={18} weight="regular" color="#777777" /> Ubah password
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-8 h-8 rounded-full bg-white border-2 border-zinc-200 flex items-center justify-center hover:bg-zinc-50 hover:border-zinc-300 active:translate-y-[1px] transition"
          >
            <X size={14} weight="bold" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">
          <PasswordChangeForm onCancel={onClose} onSuccess={onSuccess} />
        </div>
      </div>
    </div>
  );
}

const inputCls = 'mt-1.5 w-full h-10 px-3 rounded-[12px] border-2 border-zinc-200 bg-white text-[13px] font-bold text-charcoal focus:outline-none focus:ring-2 focus:border-ink focus:ring-zinc-200';

function ProfilModal({ open, user, onSave, onClose }) {
  const [form, setForm] = useState({ name: '', email: '', telepon: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setForm({ name: user?.name || '', email: user?.email || '', telepon: user?.telepon || '' });
      setErr('');
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      await onSave(form);
      onClose();
    } catch (ex) {
      setErr(ex.message || 'Gagal menyimpan.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Ubah data akun" icon={<UserCircle size={18} weight="regular" />} size="sm" dismissible={!busy}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="profil-nama" className="block text-[11px] font-black tracking-wide text-charcoal uppercase">Nama</label>
          <input id="profil-nama" data-autofocus required minLength={3} maxLength={100} value={form.name} onChange={set('name')} className={inputCls} />
        </div>
        <div>
          <label htmlFor="profil-email" className="block text-[11px] font-black tracking-wide text-charcoal uppercase">Email</label>
          <input id="profil-email" type="email" value={form.email} onChange={set('email')} placeholder="opsional" className={inputCls} />
        </div>
        <div>
          <label htmlFor="profil-telepon" className="block text-[11px] font-black tracking-wide text-charcoal uppercase">Kontak no. telepon</label>
          <input id="profil-telepon" type="tel" inputMode="tel" value={form.telepon} onChange={set('telepon')} placeholder="08xxxxxxxxxx" className={inputCls} />
        </div>
        {err && <div role="alert" className="rounded-[12px] bg-red-50 border-2 border-red-200 text-red-900 px-3 py-2 text-[12px] font-bold">{err}</div>}
        <div className="flex gap-2 justify-end">
          <button type="button" onClick={onClose} disabled={busy} className="h-9 px-4 rounded-full bg-white border-2 border-zinc-200 text-[12px] font-black hover:border-zinc-300">Batal</button>
          <button type="submit" disabled={busy} className="h-9 px-4 rounded-full bg-eager border-2 border-eager-dark text-white text-[12px] font-black shadow-sticker disabled:opacity-60">{busy ? 'Menyimpan…' : 'Simpan'}</button>
        </div>
      </form>
    </Modal>
  );
}

/**
 * AkunSaya — /operator/akun
 * Info akun (read-only, dari sesi) + ringkasan keamanan; ubah password lewat modal.
 */
export default function AkunSaya() {
  const { user, updateProfile } = useAuth();
  const [profilOpen, setProfilOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [changed, setChanged] = useState(false);
  const closeModal = useCallback(() => setModalOpen(false), []);

  const handleSuccess = () => {
    setModalOpen(false);
    setChanged(true);
  };

  return (
    <div className="space-y-6 max-w-[760px]">
      <div>
        <h1 className="font-display font-black tracking-[-0.02em] text-[20px] lg:text-[24px] leading-none text-charcoal">Akun Saya</h1>
        <p className="text-[12px] font-medium text-pencil mt-1">Informasi login dan keamanan akun operator Anda.</p>
      </div>

      <section className="rounded-[16px] border-2 border-zinc-200 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <CardTitle icon={UserCircle}>Informasi akun</CardTitle>
          <button
            type="button"
            onClick={() => setProfilOpen(true)}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-white border-2 border-zinc-200 text-charcoal font-black text-[12px] hover:border-zinc-300 active:translate-y-[1px] transition"
          >
            <PencilSimple size={14} weight="bold" /> Ubah data
          </button>
        </div>
        <div className="mt-4 grid sm:grid-cols-2 gap-3">
          <InfoItem label="Nama">{user?.name}</InfoItem>
          <InfoItem label="NSM (ID login)" mono>{user?.nsm}</InfoItem>
          <InfoItem label="Madrasah">{user?.namaMadrasah}</InfoItem>
          <InfoItem label="Email">{user?.email}</InfoItem>
          <InfoItem label="Kontak no. telepon">{user?.telepon}</InfoItem>
        </div>
        <div className="mt-3 rounded-[12px] bg-zinc-50 border-2 border-zinc-100 p-3 flex gap-2">
          <Info size={16} weight="regular" color="#777777" className="shrink-0 mt-0.5" />
          <p className="text-[11px] leading-5 font-medium text-pencil">Nama, email, dan no. telepon bisa Anda ubah sendiri. NSM dan madrasah hanya bisa diubah oleh Admin Seksi Pendma.</p>
        </div>
      </section>

      <section aria-labelledby="keamanan-title" className="rounded-[16px] border-2 border-zinc-200 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <CardTitle icon={ShieldCheck} id="keamanan-title">Keamanan akun</CardTitle>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-eager border-2 border-eager-dark text-white font-black text-[12px] shadow-sticker hover:brightness-[1.03] active:translate-y-[2px] active:shadow-none transition-all"
          >
            <PencilSimple size={14} weight="bold" color="white" /> Ubah password
          </button>
        </div>

        {changed && (
          <div role="status" className="mt-4 rounded-[12px] bg-emerald-50 border-2 border-emerald-200 text-emerald-900 px-4 py-3 flex gap-2.5 text-[13px] font-bold leading-5">
            <CheckCircle size={18} weight="fill" color="#059669" className="shrink-0 mt-0.5" />
            <span>Password berhasil diubah. Gunakan password baru saat login berikutnya. Perangkat lain akan keluar otomatis.</span>
          </div>
        )}

        <div className="mt-4 grid sm:grid-cols-2 gap-3">
          <div className="rounded-[12px] bg-zinc-50 border-2 border-zinc-100 p-3">
            <div className="text-[11px] font-black tracking-wide text-faded uppercase">Password</div>
            <div className="mt-1 inline-flex items-center gap-1.5 text-[13px] font-black text-charcoal">
              <CheckCircle size={16} weight="fill" color="#059669" />
              {changed ? 'Baru saja diubah' : 'Aktif'}
            </div>
            <div className="text-[11px] font-medium text-faded mt-0.5">Sudah bukan password awal (NSM).</div>
          </div>
          <div className="rounded-[12px] bg-zinc-50 border-2 border-zinc-100 p-3">
            <div className="text-[11px] font-black tracking-wide text-faded uppercase">Sesi perangkat ini</div>
            <div className="mt-1 inline-flex items-center gap-1.5 text-[13px] font-black text-charcoal">
              <Laptop size={16} weight="regular" color="#777777" />
              Sedang login
            </div>
            <div className="text-[11px] font-medium text-faded mt-0.5">Tetap login setelah password diubah.</div>
          </div>
        </div>

        <div className="mt-3 rounded-[12px] bg-zinc-50 border-2 border-zinc-100 p-3 flex gap-2">
          <Info size={16} weight="regular" color="#777777" className="shrink-0 mt-0.5" />
          <p className="text-[11px] leading-5 font-medium text-pencil">
            Mengubah password akan mengeluarkan perangkat lain yang masih login (paling lama 15 menit). Jangan pakai NSM, tanggal lahir, atau nama madrasah, dan jangan bagikan password kepada siapa pun.
          </p>
        </div>
      </section>

      <ProfilModal open={profilOpen} user={user} onSave={updateProfile} onClose={() => setProfilOpen(false)} />
      {modalOpen && <PasswordModal onClose={closeModal} onSuccess={handleSuccess} />}
    </div>
  );
}
