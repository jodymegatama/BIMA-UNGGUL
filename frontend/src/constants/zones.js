/**
 * Konfigurasi zona panel berbasis AdminLayout (Admin & Pengawas).
 * Layout, Sidebar, TopBar, AntreanValidasi, ExportLaporan, dan Notifikasi dipakai
 * ulang — yang berbeda hanya prefix route, prefix API, label, dan menu.
 */
import {
  SquaresFour, ClipboardText, Calendar, Sliders, Users, FileArrowDown, Scroll, ChartBar,
  Trash, Buildings, WarningCircle, Trophy, ClockCounterClockwise, UserCircle, Megaphone,
} from 'phosphor-react';

export const ADMIN_ZONE = {
  base: '/admin',
  api: '/api/admin',
  periodeUrl: '/api/admin/periode',
  label: 'Admin',
  brandSub: 'Admin • Seksi Pendma',
  groups: [
    {
      title: 'Validasi',
      items: [
        { to: '/admin', label: 'Dashboard', icon: SquaresFour, end: true },
        { to: '/admin/validasi', label: 'Antrian Validasi', icon: ClipboardText, badge: true },
      ],
    },
    {
      title: 'Konfigurasi',
      items: [
        { to: '/admin/periode', label: 'Manajemen Periode', icon: Calendar },
        { to: '/admin/bobot', label: 'Konfigurasi Bobot', icon: Sliders },
        { to: '/admin/akun', label: 'Manajemen Akun & MA', icon: Users },
        { to: '/admin/pengumuman', label: 'Pengumuman', icon: Megaphone },
      ],
    },
    {
      title: 'Laporan',
      items: [
        { to: '/admin/pengawas', label: 'Monitoring Pengawas', icon: ChartBar },
        { to: '/admin/laporan', label: 'Laporan / Export', icon: FileArrowDown },
        { to: '/admin/audit-log', label: 'Audit Log', icon: Scroll },
      ],
    },
  ],
  titles: {
    '/admin': 'Dashboard',
    '/admin/validasi': 'Antrian Validasi',
    '/admin/periode': 'Manajemen Periode',
    '/admin/bobot': 'Konfigurasi Bobot',
    '/admin/akun': 'Manajemen Akun & Madrasah',
    '/admin/laporan': 'Laporan / Export',
    '/admin/pengumuman': 'Pengumuman',
    '/admin/pengawas': 'Monitoring Pengawas',
  },
};

export const PENGAWAS_ZONE = {
  base: '/pengawas',
  api: '/api/pengawas',
  periodeUrl: '/api/periode',
  label: 'Pengawas',
  brandSub: 'Pengawas Madrasah',
  terimaPengumuman: true,
  groups: [
    {
      title: 'Validasi',
      items: [
        { to: '/pengawas', label: 'Dashboard', icon: SquaresFour, end: true },
        { to: '/pengawas/validasi', label: 'Antrian Validasi', icon: ClipboardText, badge: true },
        { to: '/pengawas/hapus-data', label: 'Permintaan Hapus Data', icon: Trash },
        { to: '/pengawas/riwayat', label: 'Riwayat Validasi', icon: ClockCounterClockwise },
      ],
    },
    {
      title: 'Madrasah Binaan',
      items: [
        { to: '/pengawas/binaan', label: 'Madrasah Binaan', icon: Buildings },
        { to: '/pengawas/belum-aktif', label: 'Madrasah Belum Aktif', icon: WarningCircle },
        { to: '/pengawas/leaderboard', label: 'Leaderboard Binaan', icon: Trophy },
      ],
    },
    {
      title: 'Lainnya',
      items: [
        { to: '/pengawas/pengumuman', label: 'Pengumuman', icon: Megaphone, baru: true },
        { to: '/pengawas/laporan', label: 'Laporan / Export', icon: FileArrowDown },
        { to: '/pengawas/profil', label: 'Profil', icon: UserCircle },
      ],
    },
  ],
  titles: {
    '/pengawas': 'Dashboard',
    '/pengawas/validasi': 'Antrian Validasi',
    '/pengawas/hapus-data': 'Permintaan Hapus Data',
    '/pengawas/riwayat': 'Riwayat Validasi',
    '/pengawas/binaan': 'Madrasah Binaan',
    '/pengawas/belum-aktif': 'Madrasah Belum Aktif',
    '/pengawas/leaderboard': 'Leaderboard Binaan',
    '/pengawas/laporan': 'Laporan / Export',
    '/pengawas/pengumuman': 'Pengumuman',
    '/pengawas/profil': 'Profil',
    '/pengawas/notifikasi': 'Notifikasi',
  },
};

/** Judul ramah untuk tipe notifikasi (PRD §12) — dipakai TopBar & halaman Notifikasi. */
export const NOTIF_TITLE = {
  account_approved: 'Akun disetujui',
  submission_approved: 'Capaian Disetujui',
  submission_rejected: 'Capaian Ditolak',
  submission_revoked: 'Capaian Dicabut',
  delete_request_approved: 'Permintaan Hapus Disetujui',
  delete_request_rejected: 'Permintaan Hapus Ditolak',
  submission_baru: 'Capaian Baru Menunggu Validasi',
  delete_request_baru: 'Permintaan Hapus Baru',
  account_registered: 'Pendaftaran Akun Baru',
};
