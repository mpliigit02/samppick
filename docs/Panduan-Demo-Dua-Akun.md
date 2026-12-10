# Panduan Demo Dua Akun & Operasional SampPick

## 1. Rute Masuk & Portal Peran

| Peran | Halaman Masuk | Tujuan Setelah Masuk |
| --- | --- | --- |
| **Pelanggan** | `/login` (atau tombol **Daftar** / **Masuk** di `/`) | Area Pelanggan (`/#dashboard`, `/#booking`, `/#tracking`) |
| **Admin Operasional** | `/admin/login` | Ruang Kerja Admin (`/admin`) |
| **Kurir Lapangan** | `/kurir/login` | Tugas Hari Ini (`/kurir`) |

## 2. Menyiapkan Dua Akun Demonstrasi (Tanpa Kredensial Hardcoded)

1. **Akun Admin Operasional** (dibuat langsung sebagai `operator` melalui CLI tepercaya):
   ```bash
   npm run admin:create
   ```
   Masukkan email, nama, nomor HP (`08...`), dan kata sandi saat diminta (atau lewat variabel lingkungan `ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_PHONE`, `ADMIN_PASSWORD`). Skrip otomatis men-hash kata sandi dengan **bcrypt**, menolak input tidak valid, dan aman dijalankan ulang tanpa menduplikasi akun.

2. **Akun Pelanggan**:
   - Buka `/` → klik **Daftar** → isi nama, nomor HP aktif, email (berbeda dari email Admin), dan kata sandi.
   - Pendaftaran publik **selalu** menetapkan peran `customer` di server dan mengabaikan field `role` apa pun dari klien.

## 3. Aturan Kapasitas & Mekanisme Pembaruan
- **Pesanan Aktif**: Pesanan dengan `deleted_at IS NULL` dan `status NOT IN ('Selesai', 'Dibatalkan', 'Gagal jemput')`.
- **Batas Kapasitas Slot**: Maksimal **3 pesanan aktif** per kurir pada tanggal dan slot waktu yang sama, divalidasi di server dalam transaksi PostgreSQL (`db.transaction`).
- **Pembaruan Berkala (Polling)**: Area pelanggan dan admin melakukan sinkronisasi otomatis ke `/api/action` setiap **8 detik** saat tab aktif (bukan WebSocket), disertai tombol **Muat ulang** / **Perbarui** manual.
- **Pencarian Alamat & Peta**: Menggunakan endpoint `/api/geocode` (Nominatim atau Google Geocoding API jika `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` diisi) dan pratinjau Google Maps (Embed / JS API).
- **SampWallet & Pembayaran**: SampWallet mencatat nilai hasil timbang dan poin di dalam aplikasi. Integrasi pencairan E-Wallet (GoPay/OVO/DANA/ShopeePay) berstatus **Beta / Simulasi** dan belum terhubung ke payment gateway produksi (Midtrans/Xendit).

## 4. Alur Demonstrasi Inti Dua Arah
1. **Pelanggan** masuk di `/login` → buat pesanan penjemputan di `/#booking`.
2. **Admin** masuk di `/admin/login` → buka **Pesanan & Jadwal** → pilih **Kurir**, **Tanggal Resmi**, **Slot Resmi** → **Setujui Jadwal & Tugaskan**.
3. **Admin** uji **Usulan Jadwal** atau **Koreksi Pin** → **Pelanggan** menanggapi (*Terima / Tolak* atau kirim pin baru) di `/#tracking`.
4. **Admin** majukan status (`Menuju lokasi` → `Sampah diambil` → `Penimbangan` → `Selesai` dengan berat aktual) → **Pelanggan** melihat bukti timbang dan satu kredit atomik pada **SampWallet**.
