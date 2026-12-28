import { useState } from 'react';
import { Megaphone } from 'phosphor-react';
import Modal from './Modal';
import IsiPengumuman from './IsiPengumuman';
import { sudahDibaca, tandaiDibaca } from '../../lib/pengumuman';

/** Popup pengumuman terbaru yang masih tayang — sampai "Saya mengerti" (per akun, per perangkat). */
export default function PengumumanPopup({ userId, list }) {
  const [ditutup, setDitutup] = useState(null);
  const terbaru = list.find((p) => p.tayang);
  const open = !!terbaru && ditutup !== terbaru.id && !sudahDibaca(userId, terbaru.id);

  // X / Esc hanya menutup sementara; "Saya mengerti" menandai sudah dibaca.
  const tutup = () => setDitutup(terbaru.id);
  const mengerti = () => { tandaiDibaca(userId, terbaru.id); tutup(); };

  return (
    <Modal
      open={open}
      onClose={tutup}
      title={terbaru?.judul}
      eyebrow="Pengumuman"
      icon={(
        <span className="w-11 h-11 rounded-[12px] bg-story border-2 border-[#b8eb8a] flex items-center justify-center shrink-0 text-eager-dark">
          <Megaphone size={22} weight="fill" />
        </span>
      )}
      footer={(
        <div className="flex justify-end">
          <button type="button" data-autofocus onClick={mengerti} className="h-10 px-5 rounded-[12px] bg-eager border-2 border-eager-dark text-white font-black text-[13px] shadow-sticker active:translate-y-[2px] active:shadow-none transition">
            Saya mengerti
          </button>
        </div>
      )}
    >
      <IsiPengumuman html={terbaru?.isi} />
    </Modal>
  );
}
