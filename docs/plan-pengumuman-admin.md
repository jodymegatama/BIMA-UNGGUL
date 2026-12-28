# Plan: Pengumuman oleh Admin Pendma

Status: sudah diimplementasikan di branch `feat/masukan-pengawas`, kedua tahap digabung (belum dirilis).

Penyesuaian saat implementasi: pengumuman aturan 15 Januari diisi oleh migrasi `20261228010000_pengumuman` sehingga bisa diubah admin; pengawas membuka daftar lewat menu **Pengumuman**; tombol "Lihat capaian saya" di popup dihapus.

## Keputusan

| Topik | Keputusan |
|---|---|
| Masa tayang | Diatur per pengumuman, bawaan 3 hari sejak mulai tayang |
| Setelah "Saya mengerti" | Popup berhenti muncul; tanda "Baru" tetap ada sampai masa tayang habis |
| Setelah masa tayang habis | Popup dan tanda hilang; isi tetap bisa dibuka dari Panduan |
| Penerima | Dipilih admin: operator, pengawas, atau keduanya |
| Isi | Teks berformat (Tiptap); HTML disaring server dengan `sanitize-html` |
| Rilis | Sekaligus dengan perubahan masukan pengawas |

## Rancangan

### A. Database (satu migrasi)
`Pengumuman`: `id`, `judul` (maks 150), `isi` (Text, maks 5.000), `penerima` (enum `operator`, `pengawas`, `semua`), `mulaiTayang`, `selesaiTayang`, `createdById`, `createdAt`, `updatedAt`, `deletedAt`.

Status dibaca tetap di `localStorage` per akun dan per perangkat, dengan kunci memakai `id` pengumuman. Tabel status dibaca baru diperlukan bila admin ingin tahu siapa yang sudah membaca.

### B. Backend
- Admin: `GET`, `POST`, `PATCH`, `DELETE` di `/api/admin/pengumuman`; `DELETE` menandai `deletedAt`; setiap perubahan dicatat di audit log.
- Operator dan pengawas: satu endpoint baca yang mengembalikan pengumuman untuk peran pengguna, dengan penanda masih tayang atau tidak (dihitung dari jam server).
- Validasi: judul dan isi wajib, `selesaiTayang` setelah `mulaiTayang`.

### C. Frontend
- Menu admin "Pengumuman": daftar (status Terjadwal, Tayang, Selesai), form buat dan ubah dengan pratinjau popup, tombol hentikan tayang.
- `PengumumanPembaruan.jsx` menjadi komponen umum yang menampilkan data dari server, dipakai di `OperatorLayout` dan di `AdminLayout` zona pengawas.
- Bila ada beberapa pengumuman tayang: popup menampilkan yang terbaru; sisanya ada di daftar pada Panduan.
- Isi berupa HTML berformat; server menyaringnya sebelum disimpan.

### D. Pengumuman aturan yang lama
Teks yang tertanam di kode dihapus. Admin membuatnya ulang lewat menu bila masih ingin disimpan.

## Di luar lingkup
Editor berformat, lampiran, sasaran per jenjang, laporan siapa sudah membaca, notifikasi WhatsApp atau email.

## Verifikasi
- Test backend: hak akses (hanya admin yang menulis), saringan penerima, batas masa tayang.
- Test frontend: popup, tanda "Baru", dan daftar pada Panduan.
- Cek browser dengan akun admin, operator, dan pengawas di database uji.
