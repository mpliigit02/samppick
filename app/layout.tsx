import type { Metadata } from "next";
import { DM_Sans, Manrope } from "next/font/google";
import "./globals.css";
import "./editorial.css";
import "./activity.css";
import "./glass.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dm-sans",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SampPick — Pilah, Jemput, Berdampak",
  description:
    "Kelola penjemputan sampah, simpan progres, dan bangun kebiasaan baik bersama SampPick.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${dmSans.variable} ${manrope.variable}`}>
      <head>
        <link rel="preload" as="image" href="/pilah.webp" />
      </head>
      <body>{children}</body>
    </html>
  );
}
