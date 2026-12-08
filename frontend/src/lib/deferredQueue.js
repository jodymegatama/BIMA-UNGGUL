/**
 * createDeferredQueue — tunda aksi per id selama `delay` ms agar bisa dibatalkan (toast "Batalkan").
 * schedule(id): jadwalkan commit(id) (no-op bila sudah terjadwal). cancel(id): batalkan, true bila sempat.
 * flush(): commit semua yang tertunda sekarang (dipakai saat unmount / pagehide supaya aksi tidak hilang).
 */
export function createDeferredQueue({ delay, commit }) {
  const timers = new Map();
  const run = (id) => { timers.delete(id); commit(id); };
  return {
    schedule(id) {
      if (timers.has(id)) return;
      timers.set(id, setTimeout(() => run(id), delay));
    },
    cancel(id) {
      const t = timers.get(id);
      if (t === undefined) return false;
      clearTimeout(t);
      timers.delete(id);
      return true;
    },
    flush() {
      for (const [id, t] of [...timers]) { clearTimeout(t); run(id); }
    },
    has: (id) => timers.has(id),
  };
}
