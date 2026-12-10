import { revokeCurrentSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    await revokeCurrentSession();
    return Response.json({ authenticated: false });
  } catch (e) {
    console.error("Logout error:", e);
    return Response.json({ error: "Gagal keluar akun." }, { status: 500 });
  }
}
