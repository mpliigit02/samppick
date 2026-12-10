import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, formatDbError } from "@/db";
import { users } from "@/db/schema";
import { createSession, setSessionCookie, verifyPassword } from "@/lib/auth";
import { ensureSeedData } from "@/db/seed";

export const dynamic = "force-dynamic";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Format email tidak valid."),
  password: z.string().min(1, "Kata sandi wajib diisi."),
  portal: z.enum(["customer", "operator", "courier"]).optional().default("customer"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.parse(body);

    await ensureSeedData();
    const db = getDb();

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, parsed.email))
      .limit(1);

    if (!user || !verifyPassword(parsed.password, user.passwordHash)) {
      return Response.json(
        { error: "Email atau kata sandi salah." },
        { status: 401 },
      );
    }

    if (parsed.portal === "operator" && user.role !== "operator") {
      return Response.json(
        { error: "Akses ditolak. Akun ini bukan Admin Operasional." },
        { status: 403 },
      );
    }

    if (parsed.portal === "courier" && user.role !== "courier") {
      return Response.json(
        { error: "Akses ditolak. Akun ini bukan akun Kurir." },
        { status: 403 },
      );
    }

    const { token, expiresAt } = await createSession(user.id);
    await setSessionCookie(token, expiresAt);

    const redirectTo =
      user.role === "operator"
        ? "/admin"
        : user.role === "courier"
          ? "/kurir"
          : "/";

    return Response.json({
      authenticated: true,
      redirectTo,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        phone: user.phone,
        address: user.address,
        role: user.role,
        quizPassed: user.quizPassed,
        createdAt: user.createdAt,
      },
    });
  } catch (e: unknown) {
    if (e instanceof z.ZodError) {
      return Response.json(
        { error: e.issues[0]?.message || "Data login tidak valid." },
        { status: 400 },
      );
    }
    console.error("Login error:", e);
    return Response.json(
      { error: formatDbError(e, "Gagal masuk. Periksa koneksi database.") },
      { status: 500 },
    );
  }
}
