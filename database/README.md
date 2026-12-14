# Panduan Database PostgreSQL (SampPick)
Direktori ini berisi file yang berkaitan dengan pengelolaan database SampPick, meliputi skema SQL, migrasi database menggunakan Drizzle ORM, serta seeder untuk mengisi data awal ke dalam database PostgreSQL.

1. Membuat dan Mengatur Database melalui pgAdmin
    Ikuti langkah-langkah berikut untuk membuat database dan menjalankan skema SQL melalui pgAdmin.
    a. Buka aplikasi pgAdmin dan hubungkan ke PostgreSQL Server.
    b. Pada panel Browser, klik kanan Databases → Create → Database....
    c. Masukkan nama database samppick, kemudian klik Save.
    d. Klik kanan database samppick, lalu pilih Query Tool.
    e. Buka file database/schema.sql pada proyek SampPick.
    f. Salin seluruh isi file tersebut ke dalam Query Tool.
    g. Klik tombol Execute (F5) untuk menjalankan seluruh perintah SQL.
    h. Setelah proses selesai, lakukan refresh pada bagian Schemas → public → Tables untuk melihat tabel yang berhasil dibuat.

    # File database/schema.sql mencakup:
        1. 12 tabel utama beserta relasi antar tabel menggunakan Foreign Key.
        2. Constraint CHECK untuk menjaga validitas data.
        3. Index untuk membantu meningkatkan efisiensi pencarian data.
        4. Kolom deleted_at untuk mendukung mekanisme soft delete.
        5. Data awal (seed data) untuk tabel waste_materials dan mission_definitions.

2. Alternatif Membuat Database melalui Drizzle Kit
    Selain menggunakan pgAdmin, struktur database juga dapat dibuat secara otomatis melalui Drizzle Kit.
Pastikan PostgreSQL Server sudah berjalan dan file .env.local telah dikonfigurasi dengan DATABASE_URL yang mengarah ke database samppick.
Contoh konfigurasi:
DATABASE_URL="postgresql://postgres:password@localhost:5432/samppick"

Sesuaikan postgres, password, dan konfigurasi lainnya dengan pengaturan PostgreSQL pada komputer masing-masing.
Selanjutnya, jalankan perintah berikut melalui terminal:

    A. Langkah 1. Sinkronisasi skema database
        npm run db:push

    Perintah ini digunakan untuk menyinkronkan struktur tabel pada database PostgreSQL berdasarkan skema yang didefinisikan menggunakan Drizzle ORM.

    B. Langkah 2. Mengisi data awal database
    npm run db:seed

    Perintah ini digunakan untuk memasukkan data awal ke dalam database, meliputi:
        A. Data material sampah (waste materials).
        B.Data definisi misi (mission definitions).


# Catatan Penting

    1. Pastikan PostgreSQL Server sudah aktif sebelum menjalankan aplikasi.
    2. Pastikan nama database dan konfigurasi DATABASE_URL sudah sesuai.
    3. Jalankan proses pembuatan skema database sebelum melakukan seeding.
    4. Hindari menjalankan kedua metode pembuatan skema secara bergantian pada database yang sudah berisi data tanpa memahami dampaknya.