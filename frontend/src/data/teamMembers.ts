export type TeamMember = {
  nim: string;
  name: string;
  role: string;
  photo: string;
  contribution: string;
  highlights: string[];
};

export const teamMembers: TeamMember[] = [
  {
    nim: "23367034",
    name: "Muhammad Rafli",
    role: "Project Lead & Full-Stack Architect",
    photo: "/images/team/23367034.jpeg",
    contribution:
      "Merancang arsitektur sistem SampPick, integrasi PostgreSQL/Drizzle ORM, sistem autentikasi & RBAC backend, serta integrasi Google Maps & E-Wallet Beta.",
    highlights: ["Arsitektur Full-Stack", "PostgreSQL & API", "Google Maps & Auth"],
  },
  {
    nim: "23367015",
    name: "Dival Evka Putra",
    role: "Backend & Database Engineer",
    photo: "/images/team/23367015.jpeg",
    contribution:
      "Menyusun skema basis data relasional, transaksi atomik, mekanisme soft delete, serta validasi endpoint REST API.",
    highlights: ["Skema Relasional", "Transaksi ACID", "Soft Delete & Validasi"],
  },
  {
    nim: "23367024",
    name: "Hafidz Al-Syirazi",
    role: "Frontend & UI/UX Designer",
    photo: "/images/team/23367024.jpeg",
    contribution:
      "Mengembangkan antarmuka glassmorphism responsif multi-device, transisi halaman halus, dan komponen pemesanan penjemputan.",
    highlights: ["Desain Glassmorphism", "Responsif Multi-Device", "Alur Pemesanan"],
  },
  {
    nim: "23367064",
    name: "Disa Azzahra",
    role: "Product & Data Visualization",
    photo: "/images/team/23367064.jpeg",
    contribution:
      "Merancang fitur pemantauan statistik dampak sampah (Recharts), sistem misi gamifikasi, serta kurasi konten edukasi & berita Go Green.",
    highlights: ["Grafik Dampak", "Misi Lingkungan", "Konten Go Green"],
  },
  {
    nim: "24367035",
    name: "Cecilia Loren",
    role: "Quality Assurance & Documentation",
    photo: "/images/team/24367035.jpeg",
    contribution:
      "Menyusun dokumentasi arsitektur, ERD, pengujian alur bisnis end-to-end, serta memastikan konsistensi Bahasa Indonesia baku pada seluruh antarmuka.",
    highlights: ["Dokumentasi & ERD", "Pengujian End-to-End", "Standarisasi UI"],
  },
];
