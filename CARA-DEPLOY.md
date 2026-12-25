# Cara deploy Branchline lewat web

Tanpa Git, tanpa terminal. Yang diunggah hanya **satu file: `index.html`**. Semua kode, gaya, dan huruf sudah ada di dalamnya, jadi tidak ada folder yang bisa salah tempat.

## 1. Hapus repository lama (bila ada)

Buka repository `branchline` di GitHub, lalu **Settings**. Gulir ke paling bawah, pilih **Delete this repository**, dan ikuti konfirmasinya.

## 2. Buat repository baru

Buka https://github.com/new?name=branchline&visibility=public

- Nama: `branchline`
- Pilih **Public**. GitHub Pages pada akun gratis hanya jalan di repository publik.
- Jangan centang README, .gitignore, atau license.
- Klik **Create repository**.

## 3. Unggah index.html

1. Di halaman repository yang masih kosong, klik **uploading an existing file**.
2. Seret `index.html` ke halaman itu.
3. Klik **Commit changes**.

Setelah selesai, `index.html` harus langsung terlihat di halaman depan repository.

## 4. Tayangkan

1. Buka **Settings**, lalu **Pages**.
2. **Source**: pilih **Deploy from a branch**.
3. **Branch**: pilih `main` dan folder **`/ (root)`**, lalu klik **Save**.
4. Tunggu sebentar, lalu muat ulang halaman itu. Alamatnya akan muncul: `https://NAMA-AKUN.github.io/branchline/`

## 5. Cloudflare (opsional)

1. Unggah juga `wrangler.jsonc`, `.assetsignore`, dan `_headers` dari zip ke repository yang sama. `.assetsignore` diawali titik; di Mac tekan Cmd+Shift+titik supaya terlihat.
2. Di dashboard Cloudflare, buka **Workers & Pages**, lalu **Create application**.
3. Pilih GitHub, lalu repository `branchline`.
4. Nama Worker: `branchline`. Build command: kosongkan. Deploy command: `npx wrangler deploy`.
5. Klik **Save and Deploy**.

## Memperbarui ke versi baru

Repository tidak perlu dihapus. Cukup timpa satu file:

1. Buka repository `branchline` di GitHub.
2. Klik **Add file**, lalu **Upload files**.
3. Seret `index.html` yang baru. Namanya harus tetap `index.html`.
4. Klik **Commit changes**.
5. Tunggu 1 sampai 2 menit, lalu muat ulang situs dengan Ctrl+Shift+R (Cmd+Shift+R di Mac).

Versi yang benar terbuka dengan latar kertas krem (tema terang Washi Blueprint), dan di bagian bawah menu Pengaturan (ikon di kanan atas) tertulis **Versi 1.4.0**. Tema diganti lewat tiga lingkaran warna di kanan atas halaman awal. Nilai terbaik yang tersimpan di peramban tidak hilang.

Isi kasus ada di `src/js/cases.js` (enam lesi) dan `src/js/proc-*.js` (delapan tindakan). Setelah mengubahnya, jalankan `npm install` dan `npm run build` untuk membuat `index.html` yang baru.

## Kalau bermasalah

- **`No such file or directory ... /docs`**: folder di Settings, Pages masih `/docs`. Ganti ke `/ (root)`.
- **404**: pastikan `index.html` ada di halaman depan repository, bukan di dalam folder.
- **Masih tampil versi lama**: muat ulang dengan Ctrl+Shift+R (Cmd+Shift+R di Mac).
- **Layar kosong atau pesan WebGL**: aktifkan akselerasi perangkat keras di pengaturan peramban.
