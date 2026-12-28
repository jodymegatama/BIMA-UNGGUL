import { useEffect, useState } from 'react';
import { apiFetch } from './api';

const kunci = (userId, id) => `pengumuman:${id}:${userId}`;

export function sudahDibaca(userId, id) {
  try { return localStorage.getItem(kunci(userId, id)) === '1'; } catch { return false; }
}

export function tandaiDibaca(userId, id) {
  try { localStorage.setItem(kunci(userId, id), '1'); } catch { /* mode privat: popup muncul lagi */ }
}

/** Pengumuman untuk zona ini (`/api/operator` atau `/api/pengawas`), terbaru dulu. Gagal muat → kosong. */
export function usePengumuman(api) {
  const [data, setData] = useState({ list: [], loading: !!api });
  useEffect(() => {
    if (!api) return undefined;
    let ignore = false;
    apiFetch(`${api}/pengumuman`, { auth: true })
      .then((res) => { if (!ignore) setData({ list: Array.isArray(res?.data) ? res.data : [], loading: false }); })
      .catch(() => { if (!ignore) setData({ list: [], loading: false }); });
    return () => { ignore = true; };
  }, [api]);
  return data;
}
