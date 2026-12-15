"use client";
import { useState } from "react";

type EntryProps = {
  mode: string;
  switchMode: (value: string) => void;
  onComplete: () => Promise<void> | void;
};

export function AccountEntry({ mode, switchMode, onComplete }: EntryProps) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const signup = mode === "signup";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");
    const name = String(form.get("name") || "").trim();
    const phone = String(form.get("phone") || "").trim();

    setSaving(true);
    setError("");
    try {
      const endpoint = signup ? "/api/auth/signup" : "/api/auth/login";
      const payload = signup ? { name, email, phone, password } : { email, password };
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data: any = await response.json();
      if (!response.ok) {
        throw Error(data.error || (signup ? "Pendaftaran gagal." : "Gagal masuk."));
      }
      if (!signup && data.redirectTo && data.redirectTo !== "/") {
        window.location.href = data.redirectTo;
        return;
      }
      await onComplete();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Terjadi kesalahan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="account-photo" aria-hidden="true">
        <span>SampPick</span>
      </div>
      <div className="account-modal-body">
        <div className="account-switch" aria-label="Akses akun">
          <button
            type="button"
            aria-pressed={!signup}
            onClick={() => {
              setError("");
              switchMode("login");
            }}
          >
            Masuk
          </button>
          <button
            type="button"
            aria-pressed={signup}
            onClick={() => {
              setError("");
              switchMode("signup");
            }}
          >
            Daftar
          </button>
        </div>
        <h2 id="modal-title">
          {signup ? "Mulai dari rumah." : "Selamat datang kembali."}
        </h2>
        <p>
          {signup
            ? "Daftar untuk menyimpan lokasi jemput, mencatat hasil timbang, dan mengikuti misi."
            : "Masuk untuk membuka jadwal, SampWallet, dan progres misimu."}
        </p>
        <form onSubmit={handleSubmit}>
          {signup && (
            <>
              <label className="field">
                Nama lengkap
                <input
                  name="name"
                  autoComplete="name"
                  placeholder="Contoh: Budi Santoso"
                  minLength={2}
                  maxLength={80}
                  required
                />
              </label>
              <label className="field">
                Nomor HP aktif (untuk koordinasi driver)
                <input
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="081234567890"
                  pattern="(\+62|0)[0-9]{8,13}"
                  required
                />
              </label>
            </>
          )}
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
              autoComplete={signup ? "new-password" : "current-password"}
              placeholder="Minimal 6 karakter"
              minLength={6}
              maxLength={100}
              required
            />
          </label>
          {error && (
            <p className="account-error" role="alert">
              {error}
            </p>
          )}
          <button className="button primary full" disabled={saving}>
            {saving
              ? signup
                ? "Mendaftarkan…"
                : "Memeriksa…"
              : signup
                ? "Buat akun SampPick"
                : "Masuk ke SampPick"}
          </button>
        </form>
        {!signup && (
          <div
            style={{
              marginTop: 14,
              paddingTop: 12,
              borderTop: "1px solid rgba(120,131,124,0.2)",
              display: "flex",
              justifyContent: "space-between",
              gap: 12,
              flexWrap: "wrap",
              fontSize: "0.85rem",
            }}
          >
            <a href="/kurir/login" className="text-button">
              Portal Kurir
            </a>
            <a href="/admin/login" className="text-button">
              Portal Admin
            </a>
          </div>
        )}
      </div>
    </>
  );
}
