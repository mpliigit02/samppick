import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth";
import SampPick from "@/app/samppick";

export const dynamic = "force-dynamic";

export default async function CourierDashboardPage() {
  const user = await getAuthUser();
  if (!user) {
    redirect("/kurir/login");
  }
  if (user.role !== "courier") {
    return (
      <div className="app-shell inner-shell" style={{ display: "grid", placeItems: "center", padding: 24 }}>
        <div className="panel" style={{ width: "min(480px, 100%)", padding: 32, textAlign: "center" }}>
          <span className="tag">403 · AKSES DITOLAK</span>
          <h1 style={{ fontSize: "1.8rem", margin: "12px 0 8px" }}>Khusus Akun Kurir</h1>
          <p className="muted" style={{ marginBottom: 20 }}>
            Akun Anda ({user.email}) tidak memiliki hak akses portal Kurir.
          </p>
          <Link href="/" className="button primary">
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    );
  }
  return <SampPick initialPage="courier" />;
}
