# Web Elcastment: Daftar, Login, Area Pelanggan & Admin

Satu web di Vercel yang menggantikan halaman web app Google Apps Script (GAS) untuk **pendaftaran** dan **konfirmasi pembayaran**, ditambah **login** dengan dua peran: Admin dan Pelanggan.

- **Data** tetap di Google Sheets (dua file: Billing_System dan Onboarding). Vercel membaca dan menulis langsung lewat Google Sheets API.
- **Email** dikirim dari Gmail Elcastment (App Password).
- **GAS tetap dipakai** untuk jadwal otomatis (tagihan tanggal 25, suspend tanggal 5) dan tombol verifikasi di Telegram. Hanya *halaman* GAS yang tidak dipakai lagi.

## Isi web

| Halaman | Untuk | Fungsi |
|---|---|---|
| `/` | Publik | Beranda lama. Tombol Daftar/Pilih Paket kini ke `/daftar`, ditambah tombol **Masuk** |
| `/daftar` | Publik | Form pendaftaran → baris `Pending` di Onboarding_Master + email tagihan + Telegram |
| `/konfirmasi?id=...` | Publik | Konfirmasi bayar dengan **User ID** (pelanggan, bisa pilih 1/3/6/9/12 bulan) atau **Registration ID** (pendaftar baru) |
| `/masuk` | Semua | Login dengan kode 6 angka yang dikirim ke email (tanpa password) |
| `/akun` | Pelanggan | Status layanan & tanggal aktif, peringatan jatuh tempo, Bayar/Perpanjang, riwayat pembayaran, status konfirmasi |
| `/admin` | Admin | Ringkasan · **Verifikasi** (setujui 1–12 bulan / tolak) · **Pendaftar** (isi link/akun → aktifkan & kirim email, otomatis masuk Billing_Master) · **Pelanggan** (cari, ubah status, ubah Paid Until) |

## Cara kerjanya bersama sistem lama

- **Tombol Telegram tetap berfungsi.** Konfirmasi dari web mengirim tombol dengan format yang sama seperti GAS. Admin boleh menyetujui lewat Telegram **atau** web. Yang kedua akan ditolak dengan pesan "sudah diproses".
- **Logika Paid Until** sama persis dengan `code.gs` V3 (siklus tanggal 25, pembayaran di muka tidak hilang). Ini sudah diuji dengan kasus yang sama.
- **Ubah status di web mengirim email sendiri**, karena trigger onEdit GAS tidak berjalan untuk perubahan dari API:
  - Suspend: email penangguhan + penanda kolom M (format V3). Kalau email gagal, job harian GAS mengulangnya.
  - Inactive: email Goodbye + kolom L.
- **Kolom tidak digeser.** Billing_Confirmation mendapat kolom H (durasi pilihan pelanggan), dan GAS tidak membaca kolom itu. Sheet baru `Web_Login` dibuat otomatis di file Billing untuk kode login (disimpan sebagai hash).

## Langkah pemasangan (sekali saja)

### 1. Service account Google (agar Vercel bisa membuka Sheet)
1. Buka https://console.cloud.google.com → buat project, misalnya `elcastment-web`.
2. **APIs & Services → Library** → cari **Google Sheets API** → **Enable**.
3. **IAM & Admin → Service Accounts → Create service account** (beri nama `elcastment-web`, tanpa role tambahan).
4. Buka service account tersebut → **Keys → Add key → Create new key → JSON**. File JSON akan terunduh. **Simpan rahasia; jangan diunggah ke GitHub.**
5. Salin email service account (contoh `elcastment-web@...iam.gserviceaccount.com`).
6. Buka **kedua spreadsheet** (Billing_System dan Onboarding) → **Bagikan** → tempel email tadi → peran **Editor** → matikan "Beri tahu".
7. Di kedua spreadsheet: **File → Setelan → Zona waktu** harus **(GMT+07:00) Jakarta**, agar tanggal terbaca benar.

### 2. App Password Gmail
1. Login ke Elcastment@gmail.com → https://myaccount.google.com/security → aktifkan **Verifikasi 2 Langkah**.
2. Buka https://myaccount.google.com/apppasswords → buat App Password bernama `Vercel` → salin 16 hurufnya.

### 3. Unggah ke GitHub lalu Vercel
1. Buat repository baru (Private) di GitHub → **uploading an existing file** → seret semua isi folder ini (tanpa `node_modules` dan tanpa file JSON kunci) → Commit.
2. Di Vercel: **Add New → Project → Import** repository tersebut. Framework Preset: **Other**. Jangan isi build command.
3. Sebelum Deploy, buka **Environment Variables** dan isi sesuai `.env.example`:

| Nama | Isi |
|---|---|
| `SITE_URL` | `https://elcastment.vercel.app` |
| `SHEET_BILLING_ID` | ID spreadsheet Billing (bagian di antara `/d/` dan `/edit`) |
| `SHEET_ONBOARDING_ID` | ID spreadsheet Onboarding |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | **Seluruh isi** file JSON langkah 1 |
| `GMAIL_USER` | `elcastment@gmail.com` |
| `GMAIL_APP_PASSWORD` | App Password langkah 2 |
| `ADMIN_EMAILS` | Email admin, pisahkan dengan koma |
| `SESSION_SECRET` | Teks acak ≥ 32 karakter (misalnya dari https://1password.com/password-generator) |

4. Deploy. Kalau domain `elcastment.vercel.app` masih terpasang di project lama, pindahkan domain itu ke project baru (Settings → Domains).

### 4. Arahkan email lama ke web baru
Di sheet **Settings** pada **kedua** spreadsheet, ubah nilai `WebAppURL` menjadi:
```
https://elcastment.vercel.app/konfirmasi
```
Tombol "Konfirmasi Sudah Bayar" di email tagihan rutin dan reminder dari GAS pun akan membuka web baru (`/konfirmasi?id=EL0024`). **Jangan** mengubah webhook Telegram: webhook itu tetap ke GAS.

### 5. Uji setelah deploy
1. Buka `/masuk` dengan email admin, lalu cek apakah kode masuk diterima di email.
2. Di `/admin`, cek apakah angka ringkasan cocok dengan sheet.
3. Daftar memakai email Anda sendiri di `/daftar`, lalu konfirmasi dari tombol di email. Cek bahwa notifikasi Telegram masuk dan pendaftar muncul di Admin → Pendaftar.
4. Batalkan pendaftaran uji tersebut dari Admin.

## Pengujian yang sudah dijalankan

- `node tests/run.js` → **26/26 lulus**. Semua endpoint diuji terhadap emulator Google Sheets API, dengan Gmail dan Telegram tiruan. Cakupannya: pendaftaran, konfirmasi, login OTP (batas percobaan, kedaluwarsa, cookie palsu), isolasi data antar-pelanggan, hak admin, verifikasi dan approve ganda, aktivasi pendaftar, ubah status, kesamaan perhitungan dengan V3, dan escape HTML. Tujuh mutasi sengaja pada pengaman penting semuanya tertangkap.
- `node tests/browser.js` → **6/6 lulus**. Alur lengkap dijalankan di Chromium ukuran HP (390×844), tanpa error JavaScript.
- **Belum diuji dengan Google Sheets, Gmail, dan Vercel sungguhan.** Lakukan langkah 5 di atas. Tampilan juga belum diperiksa dengan styling Tailwind karena CDN tidak bisa diakses dari lingkungan uji.

## Batasan & catatan

- **Gmail** membatasi sekitar 500 email/hari. Ini cukup untuk skala sekarang.
- **Approve bersamaan.** Kalau dua admin menekan Setujui untuk konfirmasi yang sama di web dan Telegram pada detik yang sama, keduanya bisa lolos karena Sheets API tidak punya lock bersama dengan GAS. Peluangnya kecil; cek Payment_History bila ada invoice ganda.
- **Belum ada:** unggah bukti bayar, menu Harga & Layanan, dashboard pendapatan, log aktivitas. Semuanya untuk tahap berikutnya. Sementara itu, harga diubah langsung di sheet `Paket_Pricing`.
- **Harga di halaman beranda masih statis.** Form daftar sudah mengambil harga dari `Paket_Pricing`. Apple Music di beranda tertulis "Rp25.000 / 3 bulan", sedangkan sheet berisi 25.000 per bulan, jadi samakan salah satunya.
- **Pendaftar yang diaktifkan sebelum tanggal 25** akan disarankan Paid Until tanggal 25 bulan berjalan (logika V3). Ubah tanggal di form aktivasi bila perlu.
- **Halaman web app GAS lama** masih bisa dibuka untuk email lama, dan boleh dibiarkan.
