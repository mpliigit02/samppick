# Laporan pengujian SampPick

Tanggal: 29 November 2026.

## Pengujian integrasi

36 pemeriksaan lulus pada handler API asli dengan identitas uji dan SQLite in-memory. Skrip: `tests/integration.mjs`. Tidak membuat akun atau transaksi produksi.

| Area | Hasil yang diverifikasi |
| --- | --- |
| Autentikasi | Akses tanpa identitas ditolak |
| Akun baru | Saldo/poin nol, tanpa pesanan contoh |
| Profil | Nomor telepon divalidasi, perubahan tersimpan |
| Misi | Misi belum selesai ditolak; klaim ulang ditolak dan tidak menambah poin |
| Kuis | Jawaban keliru ditolak; keberhasilan tersimpan dan membuka hadiah |
| Pemesanan | Kontak wajib, koordinat area, berat positif, material tidak berulang |
| Idempotensi | Retry request key yang sama tidak menggandakan pesanan |
| Isolasi | Akun kedua tidak membaca atau membatalkan pesanan akun pertama |
| Otorisasi | Pelanggan tidak bisa menjalankan operasi petugas |
| Jadwal | Perubahan tanggal valid tersimpan |
| Operasional | Operator melihat antrean; status tidak dapat meloncat |
| Penimbangan | Set material harus sesuai pesanan; berat aktual per jenis disimpan |
| Keuangan | Hasil bersih setelah biaya benar, settlement hanya sekali |
| Progres | Penimbangan terverifikasi membuka misi berat, kardus, dan keragaman material lintas pesanan |
| Riwayat | Lima status selesai tercatat, pesanan selesai tidak dapat dibatalkan |
| Penilaian | Hanya sekali setelah pesanan selesai |
| Bantuan | Tiket tersimpan pada akun pengirim |
| Asal permintaan | POST lintas origin ditolak |

Adapter uji membuktikan logika handler dan SQL SQLite; tidak menggantikan pengujian beban atau konsistensi di infrastruktur produksi Cloudflare.

Pendaftaran mencakup kewajiban verifikasi dan pengisian nama, kepemilikan akun, serta percobaan daftar ulang tanpa mengganti profil lama.

## Pemeriksaan browser

Pada revisi navigasi, kedelapan halaman aktivitas dibuka dari sidebar desktop dan menu ponsel 390 × 844. Filter katalog dan tombol jemput meneruskan pilihan kaca ke formulir. Filter tanggal dan navigasi minggu diuji pada kalender. Kedua pintu akun menampilkan tautan verifikasi yang membawa pengguna kembali ke halaman asal.

Beranda dibuka pada ukuran desktop 1440 × 900 dan ponsel 390 × 844. Pengujian mencakup pergantian kartu Vue, tombol kembali browser, menu ponsel, pintu masuk login, dan alur beranda ke formulir. Koordinat GPS uji ditampilkan dengan radius 9 meter. Setelah pin digeser atau lokasi baru diklik, akurasi GPS dilepas. Pencarian katalog mengurangi daftar ke hasil yang sesuai. Tombol dari katalog meneruskan jenis sampah ke wizard. Melanjutkan tanpa alamat/tanggal/konfirmasi pin ditolak. Leaflet memuat kontrol zoom, marker, dan atribusi OpenStreetMap. Halaman misi/dompet/riwayat dan dialog login ditinjau tanpa memalsukan identitas. Peta tidak menampilkan koordinat petugas palsu.

## Batas pemeriksaan

Login platform end-to-end memakai akun pengguna, GPS fisik perangkat, dan operasi armada/payment gateway tidak disimulasikan sebagai keberhasilan produksi. Situs belum memiliki mitra armada atau pembayaran. Pemeriksaan ponsel menggunakan emulasi viewport Chromium. Pengujian beban dan audit keamanan independen belum dilakukan.
