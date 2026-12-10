# Panduan Database PostgreSQL (SampPick)

Direktori ini menyimpan skema SQL, migrasi Drizzle, dan seeder untuk PostgreSQL.

## 1. Membuat & Restore Database di pgAdmin
1. Buka **pgAdmin** → klik kanan **Databases** → **Create → Database...** → beri nama `samppick`.
2. Klik kanan database `samppick` → **Query Tool**.
3. Buka dan jalankan seluruh isi file `database/schema.sql` (mencakup 12 tabel, relasi FK, constraint `CHECK`, index, `deleted_at` untuk soft delete, serta data awal `waste_materials` dan `mission_definitions`).

## 2. Alternatif via CLI (Drizzle Kit)
Pastikan `.env.local` sudah berisi `DATABASE_URL` yang valid, lalu jalankan:
```bash
npm run db:push
npm run db:seed
```
`db:seed` akan mengisi data awal material, misi, serta akun contoh (`operator@samppick.id` / `Operator123!` dan `warga@samppick.id` / `Warga123!`) dengan password yang di-hash menggunakan **bcrypt**.
