import { getAuthUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getAuthUser();
    if (!user) {
      return Response.json({ authenticated: false }, { status: 401 });
    }
    return Response.json({ authenticated: true, user });
  } catch (e) {
    console.error("Auth me error:", e);
    return Response.json(
      { error: "Gagal memeriksa sesi pengguna." },
      { status: 500 },
    );
  }
}
