# SampPick — Pilah, Jemput, Berdampak

**SampPick** adalah platform layanan penjemputan sampah terpilah berbasis web dengan pelacakan status penjemputan, misi lingkungan (*gamification*), dompet daur ulang (**SampWallet** + integrasi E-Wallet Beta), pemantauan grafik dampak sampah, notifikasi real-time, serta peran ganda (**Customer/Warga** dan **Operator/Driver**).

---

## Struktur Repositori

```text
SampPick/
├── app/                  # Entrypoint Next.js App Router (halaman & route API untuk Vercel)
├── frontend/             # Data & aset frontend terstruktur (teamMembers.ts, images/team/)
├── backend/              # Middleware otentikasi/RBAC & layanan backend
├── database/             # Skema PostgreSQL (schema.sql), migrasi, seeder, & panduan restore
├── db/                   # Konfigurasi Drizzle ORM & pool PostgreSQL (pg)
├── components/           # Komponen UI modular (GoogleMapView, DashboardInsights, TeamProfile, dll.)
├── docs/                 # Dokumentasi arsitektur, ERD, laporan pengujian, & screenshots/
├── public/               # Aset statis publik (gambar material, ikon, foto tim)
├── .env.example          # Template variabel lingkungan tanpa kredensial rahasia
├── .gitignore            # Daftar file/folder yang dikecualikan dari Git
└── package.json          # Dependensi & skrip proyek
```

---

## Alasan Teknis Pemilihan Tech Stack

Secara konseptual proyek ini mendukung standar HTML/CSS/JS, Node.js, Vue.js, dan PostgreSQL. Implementasi SampPick menggunakan **Next.js (App Router) + React + TypeScript + Vue 3 (sub-komponen interaktif) + Drizzle ORM + PostgreSQL** dengan pertimbangan teknis berikut:
1. **Satu Codebase Full-Stack (Frontend + REST API)**: Next.js App Router menggantikan kebutuhan memelihara dua server terpisah (Express.js + Vite/Vue) sehingga siap di-deploy langsung ke **Vercel** secara *serverless* dengan performa optimal.
2. **Keamanan & Validasi Ketat**: TypeScript + **Zod** memastikan validasi input dan tipe data konsisten antara frontend, REST API, dan skema database.
3. **PostgreSQL + Drizzle ORM**: Menggunakan PostgreSQL relasional murni (`pg` + `drizzle-orm/node-postgres`) dengan dukungan transaksi ACID, *foreign key*, *check constraint*, *soft delete* (`deleted_at`), dan kompatibel penuh dengan **pgAdmin** lokal maupun Postgres cloud (Neon/Supabase/Vercel Postgres).
4. **Enkripsi & RBAC**: Kata sandi di-hash menggunakan **bcrypt** (`bcryptjs`), sesi disimpan di tabel PostgreSQL dengan cookie `HttpOnly`, dan pembatasan peran (`customer` vs `operator`) diverifikasi di middleware backend (`backend/middleware.ts`).

---

## Cara Instalasi & Menjalankan

### 1. Prasyarat
- **Node.js** `>= 20.0.0`
- **PostgreSQL** (lokal via pgAdmin atau cloud PostgreSQL)

### 2. Konfigurasi Lingkungan
Salin `.env.example` menjadi `.env.local` dan isi kredensialmu:
```bash
cp .env.example .env.local
```
Isi variabel di `.env.local`:
- `DATABASE_URL`: String koneksi PostgreSQL (contoh: `postgresql://postgres:PASSWORD@localhost:5432/samppick`)
- `AUTH_SECRET`: String acak panjang untuk menandatangani token sesi
- `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`: *(Opsional)* API Key Google Maps JS untuk mode geser pin interaktif (mode Embed tetap berjalan tanpa key)

### 3. Setup Database PostgreSQL
1. Buat database `samppick` di **pgAdmin**.
2. Jalankan isi `database/schema.sql` melalui **Query Tool** pgAdmin, **atau** jalankan dari terminal:
   ```bash
   npm install
   npm run db:push
   npm run db:seed
   ```

### 4. Menjalankan Aplikasi
- **Mode Pengembangan**:
  ```bash
  npm run dev
  ```
  Buka `http://localhost:3000`.
- **Build Produksi (Vercel-ready)**:
  ```bash
  npm run build
  npm run start
  ```

---

## Fitur Utama
- **Autentikasi & RBAC**: Daftar (wajib nomor HP aktif), Masuk, Keluar, dan otorisasi peran `customer` vs `operator` di backend.
- **Pemesanan Berbasis Alamat & Google Maps**: Pencarian alamat otomatis (ala Gojek/Shopee) + izin lokasi GPS otomatis + pratinjau Google Maps.
- **Alur Penjemputan Lengkap & Real-Time**: *Diajukan → Dikonfirmasi → Menuju lokasi → Penimbangan → Selesai*, dengan polling real-time & notifikasi pesan dari driver/sistem.
- **SampWallet & E-Wallet (Beta)**: Penukaran SampPoints (`1 poin = Rp 100`) dan penarikan saldo ke GoPay, OVO, DANA, atau ShopeePay (mode uji coba).
- **Statistik Dampak & Wawasan Go Green**: Grafik Recharts tren sampah & CO₂e yang dihindari serta berita Go Green.
- **Profil Tim**: Halaman profil anggota tim berbasis data terpisah (`frontend/src/data/teamMembers.ts`) dengan fallback avatar otomatis.
