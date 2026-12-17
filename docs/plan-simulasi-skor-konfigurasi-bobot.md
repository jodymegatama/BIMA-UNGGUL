# Plan: Simulasi skor di Konfigurasi Bobot

Tujuan: teks statis "Contoh: 10 poin per capaian disetujui • 0 = indikator nonaktif" di tiap kartu
`BobotIndikatorForm` diganti **simulasi skor** yang ikut berubah saat admin mengetik bobot, supaya admin
tahu skor yang didapat madrasah bila bobot itu diterapkan.

## Keputusan

- **Frontend saja.** Tidak ada endpoint atau perubahan backend. Admin tidak perlu data madrasah; simulasi memakai angka contoh.
- **Rumus = cermin `computeSkorBreakdown`** (`backend/src/services/scoringService.js:32`). Satu fungsi murni di frontend, diuji
  terhadap angka yang sama dengan backend agar tidak melenceng.
- **Angka contoh tetap**, bukan input tambahan. Tiap tipe punya 3 baris contoh. Alasan: kartu sudah padat dengan input bobot.
  (Pertanyaan terbuka: bila ingin jumlah capaian bisa diisi sendiri, tambahkan 1 input kecil "Jumlah contoh" per kartu. Di luar plan ini.)
- Bobot kosong atau 0 → "Nonaktif — tidak menambah skor". Periode terkunci tetap menampilkan simulasi (read-only) dari bobot tersimpan.
- Warna mengikuti kartu hijau lembut `SkorPreviewCard` (`bg-story/60 border-[#b8eb8a]`) agar seragam dengan halaman validator.

## Rumus per tipe (acuan backend)

| Tipe | Rumus backend | Baris contoh yang ditampilkan |
|---|---|---|
| `per_capaian` | `jumlah capaian × nilai` | `1 capaian = a · 3 capaian = 3a · 5 capaian = 5a` |
| `persentase` | `(pembilang / penyebut) × nilai` | `25% = 0.25n · 50% = 0.5n · 100% = n` (mis. penyebut 40 siswa) |
| `per_tingkat` | `Σ capaian × bobot tingkat` | satu baris per tingkat: `1 capaian Kab = kab · Prov = prov · Nasional = nas · Inter = int` |
| `per_jenjang` | `Σ jumlah lulusan × bobot jenjang` | `10 lulusan S1 = 10·s1 · S2 = 10·s2 · S3 = 10·s3` |

Catatan: `per_jenjang` dikalikan **jumlah lulusan** (item.jumlah), bukan jumlah capaian. Teks contoh harus menyebut "lulusan".
Chip statis di bawah input (`Kab 1x / Prov 2x / Nasional 3x` dan `S1 / S2 x1.5 / S3 x2`) menyesatkan karena tidak mengikuti
bobot yang diketik; **dihapus** dan digantikan simulasi ini.

## Langkah

1. **Fungsi murni** `frontend/src/lib/simulasiBobot.js`
   - `simulasiBobot(item)` → `{ nonaktif: boolean, baris: [{ label, skor }] }`.
   - Input = bentuk `data[slug]` yang sudah ada di `KonfigurasiBobot` (`tipe`, `nilai`, `kabupaten…`, `s1…`).
   - Pembulatan 2 desimal, buang nol belakang (pola `fmt` di `SkorPreview.jsx`).
   - Nilai `''` atau bukan angka dianggap belum diisi → `baris: []`, tampil "Isi bobot untuk melihat simulasi".
2. **Tes** `frontend/src/lib/simulasiBobot.test.js` (vitest, pola `periode.test.js`)
   - per_capaian 10 → 10 / 30 / 50.
   - persentase 0.5 pada 50% → 0.25; 100% → 0.5.
   - per_tingkat `{kab 1, prov 2, nas 3, int 5}` → tiap baris benar.
   - per_jenjang `{s1 1, s2 1.5, s3 2}` × 10 lulusan → 10 / 15 / 20.
   - bobot 0 → `nonaktif`; kosong → `baris: []`.
3. **Komponen** `SimulasiBobot` di `BobotIndikatorForm.jsx` (komponen lokal kecil, bukan file baru)
   - Header kecil "Simulasi skor" + ikon `Calculator` (phosphor, dipakai `SkorPreview.jsx`).
   - Daftar baris `label → +skor` (`tabular-nums`, skor tebal hijau).
   - Footer satu baris: tetap ada "0 = indikator nonaktif".
4. **Ganti** di `BobotIndikatorForm.jsx`
   - `per_capaian`: hapus baris `Contoh: 10 poin per capaian…` (baris 64), pasang `<SimulasiBobot item={item} />`.
   - `persentase`: hapus baris 86, pasang komponen yang sama.
   - `per_tingkat`: hapus blok chip statis (baris 117-121), pasang komponen.
   - `per_jenjang`: hapus blok chip statis (baris 151-155), pasang komponen.
   - Hapus teks angka `{item[t.k] ?? 0}x` di bawah input tingkat (baris 113) bila ikut tergantikan simulasi.
5. **Verifikasi**
   - `npm test` frontend (tes baru hijau).
   - Buka `/admin/bobot` di dev server: ketik bobot → simulasi berubah langsung; ubah ke periode Finalisasi → kartu terkunci tapi simulasi tetap tampil.
   - Cek layar sempit (mobile) agar baris simulasi tidak meluber di kolom 2.
   - `graphify update .` setelah selesai (aturan proyek).

## File

- Baru: `frontend/src/lib/simulasiBobot.js`, `frontend/src/lib/simulasiBobot.test.js`
- Ubah: `frontend/src/components/admin/BobotIndikatorForm.jsx`
- Tidak berubah: `KonfigurasiBobot.jsx`, seluruh backend.

## Di luar cakupan

- Simulasi memakai data madrasah nyata (itu sudah ada di Input Capaian — lihat `plan-skor-simulasi-input-capaian.md`).
- Simulasi total skor semua indikator di bar simpan.
