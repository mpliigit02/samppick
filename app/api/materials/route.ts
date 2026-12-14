import { and, asc, eq, ilike, isNull, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { wasteMaterials } from "@/db/schema";
import { ensureSeedData } from "@/db/seed";
import { requireRole } from "@/backend/middleware";

export const dynamic = "force-dynamic";

const createMaterialSchema = z.object({
  id: z.string().trim().min(2).max(40).regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(60),
  price: z.number().int().min(0),
  points: z.number().int().min(0),
  preparation: z.string().trim().min(5).max(500),
  isActive: z.boolean().optional().default(true),
});

export async function GET(req: Request) {
  try {
    await ensureSeedData();
    const db = getDb();
    const url = new URL(req.url);
    const q = url.searchParams.get("q")?.trim() || "";
    const category = url.searchParams.get("category")?.trim() || "";
    const activeParam = url.searchParams.get("isActive");
    const page = Math.max(1, Number(url.searchParams.get("page") || 1));
    const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit") || 10)));
    const offset = (page - 1) * limit;

    const conditions: (SQL | undefined)[] = [isNull(wasteMaterials.deletedAt)];
    if (q) {
      conditions.push(
        or(
          ilike(wasteMaterials.name, `%${q}%`),
          ilike(wasteMaterials.category, `%${q}%`),
          ilike(wasteMaterials.preparation, `%${q}%`),
        ),
      );
    }
    if (category) {
      conditions.push(eq(wasteMaterials.category, category));
    }
    if (activeParam === "true" || activeParam === "false") {
      conditions.push(eq(wasteMaterials.isActive, activeParam === "true"));
    }

    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const [items, [{ total }]] = await Promise.all([
      db
        .select()
        .from(wasteMaterials)
        .where(where)
        .orderBy(asc(wasteMaterials.name))
        .limit(limit)
        .offset(offset),
      db
        .select({ total: sql<number>`count(*)::int` })
        .from(wasteMaterials)
        .where(where),
    ]);

    return Response.json({
      data: items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (e) {
    console.error("GET /api/materials error:", e);
    return Response.json(
      { error: "Gagal memuat daftar material." },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  try {
    const gate = await requireRole(["operator"]);
    if (!gate.ok) return gate.response;

    const body = await req.json();
    const parsed = createMaterialSchema.parse(body);

    const db = getDb();
    const [created] = await db
      .insert(wasteMaterials)
      .values(parsed)
      .returning();

    return Response.json({ data: created }, { status: 201 });
  } catch (e: unknown) {
    const err = e as { code?: string };
    if (e instanceof z.ZodError) {
      return Response.json(
        { error: e.issues[0]?.message || "Data material tidak valid." },
        { status: 400 },
      );
    }
    if (err?.code === "23505") {
      return Response.json(
        { error: "ID material sudah digunakan." },
        { status: 409 },
      );
    }
    console.error("POST /api/materials error:", e);
    return Response.json(
      { error: "Gagal menambahkan material." },
      { status: 500 },
    );
  }
}
