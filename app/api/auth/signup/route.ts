import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, formatDbError } from "@/db";
import { users } from "@/db/schema";
import { createSession, hashPassword, setSessionCookie } from "@/lib/auth";
import { ensureSeedData } from "@/db/seed";

export const dynamic = "force-dynamic";

const signupSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(80),
  email: z.string().trim().toLowerCase().email("Format email tidak valid.").max(160),
  password: z.string().min(6, "Kata sandi minimal 6 karakter.").max(100),
  phone: z
    .string()
    .trim()
    .regex(
      /^(\+62|0)[0-9]{8,13}$/,
      "Nomor HP wajib diisi dengan format Indonesia (contoh: 081234567890).",
    ),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = signupSchema.parse(body);

    await ensureSeedData();
    const db = getDb();

    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, parsed.email))
      .limit(1);

    if (existing.length > 0) {
      return Response.json(
        { error: "Email sudah terdaftar. Silakan masuk." },
        { status: 409 },
      );
    }

    const [created] = await db
      .insert(users)
      .values({
        email: parsed.email,
        passwordHash: hashPassword(parsed.password),
        name: parsed.name,
        phone: parsed.phone || "",
        role: "customer",
      })
      .returning({
        id: users.id,
        email: users.email,
        name: users.name,
        phone: users.phone,
        address: users.address,
        role: users.role,
        quizPassed: users.quizPassed,
        createdAt: users.createdAt,
      });

    const { token, expiresAt } = await createSession(created.id);
    await setSessionCookie(token, expiresAt);

    return Response.json(
      {
        authenticated: true,
        user: created,
      },
      { status: 201 },
    );
  } catch (e: unknown) {
    if (e instanceof z.ZodError) {
      return Response.json(
        { error: e.issues[0]?.message || "Data pendaftaran tidak valid." },
        { status: 400 },
      );
    }
    console.error("Signup error:", e);
    return Response.json(
      { error: formatDbError(e, "Gagal mendaftarkan akun. Periksa koneksi database.") },
      { status: 500 },
    );
  }
}
