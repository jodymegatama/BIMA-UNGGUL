# Plan: Ubah Password oleh Operator (sudah login)

Tanggal: 2026-12-12 · Status: dikerjakan (inti + opsional) di branch `feat/operator-ubah-password`
Revisi: menggantikan plan sebelumnya (reset password oleh admin). Bagian admin dipindah ke "Di luar scope".

## Ringkasan

Operator yang sudah login bisa mengubah password sendiri dari area operator. Form ada di halaman
baru **Akun Saya** (`/operator/akun`), bukan di halaman terpisah tanpa sidebar.

## Kondisi sekarang

Hampir semua bagian sudah ada. Yang belum ada hanya **pintu masuk** dari area operator.

| Hal | Kondisi | Lokasi |
|---|---|---|
| Endpoint ubah password | Ada. Cek password lama, validasi kekuatan, tolak = NSM, terbitkan token baru, audit `change_password` | `POST /api/auth/change-password` → `authService.changePassword` |
| Fungsi frontend | Ada. Memperbarui token & user | `AuthContext.changePassword` |
| Form | Ada, dengan mode non-wajib "Ubah password" | `pages/auth/GantiPassword.jsx` (`/ganti-password`) |
| Link dari area operator | **Tidak ada.** Sidebar, TopBar, dan Profil tidak menautkan ke sana | `components/operator/Sidebar.jsx` |
| Tampilan | `/ganti-password` berdiri sendiri, di luar `OperatorLayout` (tanpa sidebar) | `router.jsx:80` |
| Batas percobaan password lama | **Tidak ada.** Sesi yang dicuri bisa menebak password lama tanpa batas | `routes/auth.routes.js:46` |
| Password baru = password lama | **Diterima** | `authService.changePassword` |
| Perangkat lain setelah ganti | Tetap login sampai refresh token habis (7 hari) | `authController.refresh` |

## Keputusan desain

1. **Halaman baru di dalam layout operator, bukan kartu di Profil Madrasah.** Profil Madrasah berisi
   data lembaga dan punya tombol **Simpan** sendiri di header. Kalau form password digabung di sana,
   operator bisa mengira tombol Simpan itu ikut menyimpan password. Akun pribadi dan data madrasah
   adalah dua hal yang berbeda.
2. **Form diekstrak jadi satu komponen dan dipakai di dua tempat:** `/ganti-password` (wajib, saat
   login pertama) dan `/operator/akun` (opsional). Validasi dan pesan error tetap satu sumber.
3. **`/ganti-password` tetap dipakai untuk mode wajib.** Halaman yang berdiri sendiri cocok untuk
   mode itu karena operator memang belum boleh memakai fitur lain.
4. **Tanpa migrasi DB di tahap inti.** Mencabut sesi di perangkat lain (butuh kolom `tokenVersion`)
   dijadikan tahap opsional.

## Backend (kecil)

### 1. Rate limit ubah password
Di `backend/src/routes/auth.routes.js`, limiter dipasang **setelah** `authMiddleware` supaya
`req.user` sudah tersedia:
```js
import { rateLimit } from 'express-rate-limit';

// Batasi tebakan password lama dari sesi yang dicuri: 5 gagal / 15 menit per akun.
const changePasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,          // hanya status >= 400 yang dihitung
  keyGenerator: (req) => `user:${req.user.userId}`,
  message: { error: 'Terlalu banyak percobaan. Coba lagi dalam 15 menit.', code: 'TOO_MANY_ATTEMPTS' },
  standardHeaders: true,
  legacyHeaders: false,
});

router.post('/change-password', authMiddleware, changePasswordLimiter, authController.changePassword);
```
Acuan Context7 (express-rate-limit v8.6.2):
- `keyGenerator` boleh mengembalikan ID user untuk request yang sudah terautentikasi.
- `skipSuccessfulRequests` tidak menghitung respons dengan status di bawah 400.
- Karena key-nya bukan IP, validasi `ERR_ERL_KEY_GEN_IPV6` tidak relevan.

### 2. Tolak password baru yang sama dengan password lama
Di `authService.changePassword`, setelah cek password lama:
```js
if (await comparePassword(newPassword, user.password)) {
  throw new HttpError(400, 'SAME_AS_CURRENT', 'Password baru harus berbeda dari password saat ini');
}
```
Untuk ini dipakai `bcrypt.compare(plain, hash) → Promise<boolean>` (bcryptjs v3) lewat helper
`comparePassword` yang sudah ada.

### 3. (Opsional) Keluarkan perangkat lain
- Tambah `tokenVersion Int @default(0)` di model `User`, lalu jalankan migrasi.
- Ubah password menaikkan `tokenVersion` (Prisma `{ increment: 1 }`).
- Token baru ikut membawa `tv`. `refresh` menolak token dengan `tv` lama (`?? 0` supaya token lama
  sebelum deploy tetap valid).
- Perangkat yang sedang dipakai tetap login karena langsung menerima refresh token baru dari respons.
  Perangkat lain keluar paling lambat 15 menit kemudian (umur access token).

## Frontend: UI/UX

### A. Komponen `PasswordChangeForm` (baru, `components/auth/PasswordChangeForm.jsx`)
Logika dan field diambil dari `GantiPassword.jsx`: state, validasi klien, toggle tampil password,
dan pemanggilan `changePassword`.
Props: `{ forced, idAwal, onSuccess }`.

Perbaikan UX saat ekstraksi:
- **Checklist kekuatan password yang berubah langsung saat mengetik**, ditaruh di bawah field
  password baru:
  `○ Minimal 8 karakter` · `○ Ada huruf` · `○ Ada angka` · `○ Beda dari password saat ini`.
  Tiap item berubah jadi ✓ hijau saat terpenuhi. Item terakhir hanya dicek di server, jadi tetap
  netral di klien. Operator langsung tahu syaratnya, tidak perlu menunggu pesan error setelah submit.
- **Indikator konfirmasi:** ✓ "Cocok" atau ✗ "Belum sama", muncul setelah field konfirmasi diisi.
- **Error di field yang tepat.** `INVALID_CURRENT_PASSWORD` tampil di bawah field password saat ini
  dan field itu difokuskan. `WEAK_PASSWORD`, `SAME_AS_NSM`, dan `SAME_AS_CURRENT` tampil di bawah
  field password baru. `TOO_MANY_ATTEMPTS` (429) tampil sebagai banner dan tombol di-disable.
- `autoComplete`: `current-password` dan `new-password`, supaya password manager browser bisa
  menawarkan dan menyimpan password.
- Tombol submit memakai spinner (`SpinnerGap`) dan di-disable selama request.
- Aksesibilitas: setiap error dihubungkan lewat `aria-describedby`, dan checklist memakai
  `aria-live="polite"`.

### B. Halaman `pages/operator/AkunSaya.jsx` (baru, route `/operator/akun`)
> **Revisi saat implementasi:** form tidak tampil langsung di halaman. Card kedua menjadi
> "Keamanan akun" (status password, sesi perangkat ini, catatan keamanan) dengan tombol
> **Ubah password** yang membuka modal berisi `PasswordChangeForm` + tombol Batal.
> Modal ditutup lewat Batal, X, atau Escape; klik backdrop tidak menutup agar isian tidak hilang.

Layout dua kartu, gaya sama dengan Profil Madrasah (`rounded-[16px] border-2 shadow-card`):

```
┌ Akun Saya ─────────────────────────────────────────────┐
│                                                         │
│ ┌ Informasi akun ─────────────────────────────────────┐ │
│ │ 👤 Siti Aminah                                       │ │
│ │ NSM (ID login)   111235140001                        │ │
│ │ Madrasah         MI Nurul Huda                       │ │
│ │ Email            siti@…  (atau "—")                  │ │
│ │ ℹ Data ini diubah oleh Admin Seksi Pendma.           │ │
│ └──────────────────────────────────────────────────────┘ │
│                                                         │
│ ┌ 🔒 Ubah password ───────────────────────────────────┐ │
│ │ Password saat ini     [••••••••        👁]          │ │
│ │ Password baru         [••••••••        👁]          │ │
│ │   ✓ Minimal 8 karakter  ✓ Ada huruf  ○ Ada angka    │ │
│ │ Konfirmasi password   [••••••••]   ✗ Belum sama     │ │
│ │                                                     │ │
│ │                          [ 🔒 Simpan password ]      │ │
│ └──────────────────────────────────────────────────────┘ │
│                                                         │
│ ⓘ Tips: jangan pakai NSM, tanggal lahir, atau nama      │
│   madrasah. Jangan bagikan password ke orang lain.      │
└─────────────────────────────────────────────────────────┘
```
- Informasi akun bersifat read-only dan diambil dari `useAuth().user`, jadi tidak perlu request tambahan.
- Kalau berhasil: form dikosongkan, lalu muncul banner hijau di kartu "Password berhasil diubah.
  Gunakan password baru saat login berikutnya." Operator **tidak** diarahkan ke halaman lain dan
  **tidak** dikeluarkan dari sesi.
- Kalau tahap opsional 3 dikerjakan, banner ditambah kalimat "Perangkat lain akan keluar otomatis."

### C. Navigasi
- **Sidebar** (`components/operator/Sidebar.jsx`): item baru `{ to: '/operator/akun', label: 'Akun Saya', icon: UserCircle }`
  diletakkan setelah "Profil Madrasah". Ikon `User` yang dipakai Profil Madrasah diganti `Buildings`
  supaya kedua item mudah dibedakan.
- **TopBar** (`components/operator/TopBar.jsx`): tambah `'/operator/akun': 'Akun Saya'` di `titleMap`.
- **Router** (`router.jsx`): `<Route path="akun" element={<Zone><AkunSaya /></Zone>} />` di dalam zona
  operator, dengan `lazy(() => import('./pages/operator/AkunSaya'))`.

### D. `/ganti-password` dirapikan
- Halaman ini memakai `PasswordChangeForm` dengan `forced={user.mustChangePassword}`.
- Jika **tidak** forced dan role-nya operator, arahkan ke `/operator/akun`
  (`<Navigate to="/operator/akun" replace />`). Dengan begitu hanya ada satu halaman ubah password
  untuk operator, dan link lama tetap berfungsi.

## Urutan pengerjaan

1. Backend: limiter dan cek `SAME_AS_CURRENT`.
2. Test backend (vitest, `backend/tests/`): ubah password berhasil; password lama salah → 400;
   password baru = lama → 400 `SAME_AS_CURRENT`; percobaan gagal ke-6 → 429; login dengan password
   baru berhasil.
3. Ekstrak `PasswordChangeForm` dan pasang di `/ganti-password`. Mode wajib tidak boleh berubah perilakunya.
4. Halaman `AkunSaya`, route, item sidebar, dan judul di TopBar.
5. Test frontend: checklist berubah saat mengetik, error tampil di field yang benar, form dikosongkan
   setelah sukses (mock `changePassword`).
6. Cek manual di browser: login operator → Akun Saya → ubah password → logout → login dengan password baru.
7. (Opsional) `tokenVersion` untuk mengeluarkan perangkat lain.

## Di luar scope

- Reset password oleh admin untuk operator yang lupa password (plan sebelumnya, bisa dibuat terpisah).
- Link "Lupa password?" di halaman login, yang masih mati.
- Mengubah nama atau email oleh operator sendiri.

## Pertanyaan terbuka

1. Tahap opsional (keluarkan perangkat lain setelah ganti password) mau ikut dikerjakan sekarang?
