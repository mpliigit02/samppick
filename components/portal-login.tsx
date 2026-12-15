"use client";

import { useState } from "react";
import Link from "next/link";
import { Lock, ShieldCheck, Truck, User } from "lucide-react";

type PortalType = "customer" | "operator" | "courier";

const PORTAL_META: Record<
  PortalType,
  {
    eyebrow: string;
    title: string;
    subtitle: string;
    btnLabel: string;
    altLinkHref: string;
    altLinkLabel: string;
  }
> = {
  customer: {
    eyebrow: "PORTAL PELANGGAN",
    title: "Masuk Pelanggan SampPick",
    subtitle: "Kelola penjemputan sampah, pantau jadwal resmi, dan cek saldo SampWallet.",
    btnLabel: "Masuk sebagai Pelanggan",
    altLinkHref: "/#dashboard",
    altLinkLabel: "Kembali ke Beranda & Daftar Akun",
  },
  operator: {
    eyebrow: "PORTAL ADMIN OPERASIONAL",
    title: "Masuk Admin SampPick",
    subtitle: "Khusus akun petugas Admin Operasional yang terdaftar melalui setup administratif.",
    btnLabel: "Masuk ke Ruang Admin",
    altLinkHref: "/login",
    altLinkLabel: "Masuk sebagai Pelanggan",
  },
  courier: {
    eyebrow: "PORTAL KURIR LAPANGAN",
    title: "Masuk Kurir SampPick",
    subtitle: "Akses daftar tugas penjemputan harian dan laporkan perkembangan di lapangan.",
    btnLabel: "Masuk ke Tugas Kurir",
    altLinkHref: "/login",
    altLinkLabel: "Masuk sebagai Pelanggan",
  },
};

export function PortalLogin({ portal }: { portal: PortalType }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const meta = PORTAL_META[portal];

  const Icon =
    portal === "operator" ? ShieldCheck : portal === "courier" ? Truck : User;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") || "").trim();
    const password = String(f.get("password") || "");
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, portal }),
      });
      const data: any = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal masuk. Periksa kembali kredensial Anda.");
      }
      window.location.href = data.redirectTo || "/";
    } catch (err: any) {
      setError(err?.message || "Terjadi kesalahan saat masuk.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="app-shell inner-shell" style={{ display: "grid", placeItems: "center", padding: 24 }}>
      <div className="panel" style={{ width: "min(460px, 100%)", padding: "32px 28px" }}>
        <div className="row" style={{ marginBottom: 14 }}>
          <span className="tag green">
            <Icon size={14} /> {meta.eyebrow}
          </span>
          <Link href="/" className="text-button">
            SampPick
          </Link>
        </div>
        <h1 style={{ fontSize: "1.9rem", marginBottom: 8 }}>{meta.title}</h1>
        <p className="muted" style={{ marginBottom: 22 }}>
          {meta.subtitle}
        </p>

        <form onSubmit={onSubmit}>
          <label className="field">
            Email
            <input
              name="email"
              type="email"
              autoComplete="email"
              placeholder="nama@email.com"
              required
            />
          </label>
          <label className="field">
            Kata sandi
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="Masukkan kata sandi"
              required
            />
          </label>
          {error && (
            <p className="account-error" role="alert" style={{ marginBottom: 12 }}>
              {error}
            </p>
          )}
          <button className="button primary full" disabled={busy}>
            <Lock size={15} /> {busy ? "Memeriksa…" : meta.btnLabel}
          </button>
        </form>

        <div
          style={{
            marginTop: 18,
            display: "flex",
            justifyContent: "center",
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          <Link href={meta.altLinkHref} className="text-button">
            {meta.altLinkLabel}
          </Link>
          {portal !== "courier" && (
            <Link href="/kurir/login" className="text-button">
              Portal Kurir
            </Link>
          )}
          {portal !== "operator" && (
            <Link href="/admin/login" className="text-button">
              Portal Admin
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
