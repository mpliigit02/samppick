# SampPick — ERD dan arsitektur sistem

Versi implementasi: 29 November 2026. Dokumen ini menjelaskan skema yang benar-benar dipakai aplikasi, bukan rencana tabel yang belum diimplementasikan.

## ERD

```mermaid
erDiagram
    users ||--o{ orders : membuat
    users ||--o{ order_events : memperbarui
    users ||--o{ wallet_ledger : memiliki
    users ||--o{ mission_claims : mengklaim
    users ||--o{ support_tickets : mengirim
    orders ||--|{ order_items : memuat
    orders ||--|{ order_events : mencatat
    waste_materials ||--o{ order_items : dirinci
    mission_definitions ||--o{ mission_claims : diselesaikan

    users {
        text id PK
        text email
        text name
        text phone
        text address
        text role
        integer quiz_passed
        text created_at
    }
    orders {
        text id PK
        text user_id FK
        text request_key
        text service
        text date
        text slot
        text address
        text notes
        real lat
        real lng
        real accuracy
        text status
        integer fee
        real actual_weight
        integer actual_cash
        integer actual_points
        integer rating
        text created_at
    }
    order_items {
        text id PK
        text order_id FK
        text material_id FK
        real estimated_weight
        real actual_weight
        integer price_snapshot
        integer points_snapshot
    }
    waste_materials {
        text id PK
        text name
        text category
        integer price
        integer points
        text preparation
    }
    order_events {
        text id PK
        text order_id FK
        text actor_id FK
        text status
        text created_at
    }
    wallet_ledger {
        text id PK
        text user_id FK
        text reference UK
        text title
        integer points
        integer cash
        text created_at
    }
    mission_definitions {
        text id PK
        text title
        text description
        integer reward
        real target
        text kind
    }
    mission_claims {
        text id PK
        text user_id FK
        text mission_id FK
        text created_at
    }
    support_tickets {
        text id PK
        text user_id FK
        text message
        text status
        text created_at
    }
```

`request_key` unik dalam pasangan `(user_id, request_key)`, bukan unik global. Klaim unik dalam pasangan `(user_id, mission_id)`. Dua misi material membaca berat aktual pada order_items dari pesanan selesai. Satu menghitung kilogram kardus dan satu menghitung jenis material berbeda. Nilai transaksi selalu rupiah bulat dan poin bulat; berat menggunakan kilogram desimal. Tanggal jadwal memakai YYYY-MM-DD zona WIB; waktu kejadian disimpan sebagai ISO UTC dan ditampilkan dalam WIB.

## Fungsi dan aturan setiap entitas

| Entitas | Tanggung jawab | Integritas |
| --- | --- | --- |
| users | Profil, kontak, peran, hasil kuis | Identitas stabil dari login; peran customer secara default |
| orders | Lokasi, tanggal, biaya, status, total aktual | Pemilik wajib; request idempotent per akun |
| order_items | Jenis dan estimasi/aktual berat | FK pesanan dan material; harga/poin disalin saat pemesanan |
| waste_materials | Enam jenis sampah dan harga acuan | Konfigurasi versi kode diprovisikan di luar migrasi |
| order_events | Jejak perkembangan status | Actor dan pesanan tercatat; riwayat tidak dihapus saat pembatalan |
| wallet_ledger | Buku besar saldo dan poin | Referensi transaksi unik; saldo dihitung dari penjumlahan ledger |
| mission_definitions | Tujuh side quest dan syaratnya | Target/reward berasal dari konfigurasi server |
| mission_claims | Klaim hadiah yang sudah diberikan | Satu hadiah per pengguna per misi |
| support_tickets | Permintaan bantuan | Terikat akun; operator dapat menandai selesai |

Harga dan definisi misi merupakan katalog berversi dalam `lib/domain.ts`. Tabel master menjaga relasi FK, sementara server menggunakan konfigurasi tersebut sebagai otoritas bisnis. Aplikasi ini belum menyediakan editor harga; perubahan harga harus diselaraskan dengan tabel master lewat proses data terkontrol. Harga yang telah dikutip pada pesanan tetap memakai snapshot.

## Alur bisnis

```mermaid
stateDiagram-v2
    [*] --> Diajukan: Permintaan valid
    Diajukan --> Dikonfirmasi: Operator menyetujui
    Diajukan --> Dibatalkan: Pengguna membatalkan
    Dikonfirmasi --> MenujuLokasi: Operator berangkat
    MenujuLokasi --> Penimbangan: Tiba di lokasi
    Penimbangan --> Selesai: Berat aktual diverifikasi
    Selesai --> [*]
    Dibatalkan --> [*]
```

Tanggal dapat diubah pengguna hanya ketika status masih Diajukan. Penyelesaian penjemputan menyimpan berat aktual per material, total, transaksi ledger, dan kejadian status dalam satu transaksi batch. Kondisi status lama pada SQL mencegah penimbangan diproses dua kali. Pesanan yang dibatalkan atau selesai tidak dapat diaktifkan kembali. Penilaian hanya sekali setelah selesai.

Perhitungan hasil bersih = maksimum(0, jumlah berat aktual × harga snapshot − biaya layanan). Poin = jumlah pembulatan ke bawah(berat material × poin snapshot). Selisih biaya yang melebihi nilai sampah belum ditagihkan lewat aplikasi; operator perlu mengonfirmasi secara operasional sebelum menerima permintaan. Tidak ada pemindahan uang eksternal.

Klaim misi dan kredit ledger berada dalam batch atomik. Pengguna tidak mengirim jumlah poin, saldo, nilai hasil, atau status selesai. Server menghitung dan memeriksa semuanya dari data akun.

## Arsitektur

| Lapisan | Implementasi |
| --- | --- |
| Antarmuka | React + TypeScript, layout responsif, SVG dan ikon garis sederhana |
| Runtime | Vinext pada Cloudflare Workers |
| Identitas | Sign in with ChatGPT milik platform; tidak menyimpan kata sandi |
| API | GET dan POST `/api/action`; seluruh mutasi diperiksa server |
| Basis data | Cloudflare D1 / SQLite melalui Drizzle |
| Peta | Leaflet + OpenStreetMap; GPS browser dan pin manual |
| Pengujian | Handler API asli dengan adapter SQLite in-memory dan identitas uji |

## Area layanan dan peta

Area rintisan menggunakan kotak koordinat lintang −1,15 s.d. −0,70 dan bujur 100,20 s.d. 100,60 di sekitar Padang. Kotak ini adalah pagar geografis kasar, bukan batas administrasi Kota Padang atau jaminan cakupan armada. Perlu polygon/daftar kelurahan resmi dan kebijakan cakupan mitra sebelum operasional komersial.

GPS menyimpan lintang, bujur, dan akurasi perangkat. Pin manual tidak mengaku memiliki akurasi GPS. Alamat diketik pengguna, tidak diganti dengan alamat hard-coded atau hasil geocoding tebakan. Peta menampilkan titik pengambilan; tidak ada marker petugas, ETA, atau rute perjalanan yang direkayasa. Jika tile gagal, koordinat tetap dapat dipakai.

## Batas integrasi

Belum terhubung: GPS armada, notifikasi push, payment gateway, pencairan saldo, mitra voucher, donasi, kontrak layanan rutin, dan pengenalan gambar. Fitur simulasi lama yang mengklaim keberhasilan layanan tersebut dihapus dari alur. SampPick dapat menyimpan permintaan dan mengelola progres operator, tetapi belum membuktikan ketersediaan layanan fisik.

Keamanan akses akun ditangani platform dan pemeriksaan kepemilikan server. Beranda dapat dibuka publik. Identitas terverifikasi mendaftarkan nama untuk membuat satu baris users. Akses berikutnya memakai profil yang sama. Operasional skala besar masih memerlukan batas frekuensi permintaan, paginasi menyeluruh, kebijakan retensi/penghapusan data, pemantauan, rekonsiliasi finansial, SLA, dan integrasi mitra.
