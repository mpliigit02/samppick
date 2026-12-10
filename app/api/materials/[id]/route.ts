import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { wasteMaterials } from "@/db/schema";
import { requireRole } from "@/backend/middleware";

export const dynamic = "force-dynamic";

const updateMaterialSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    category: z.string().trim().min(2).max(60).optional(),
    price: z.number().int().min(0).optional(),
    points: z.number().int().min(0).optional(),
    preparation: z.string().trim().min(5).max(500).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, "Minimal satu kolom harus diubah.");

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const db = getDb();
    const [item] = await db
      .select()
      .from(wasteMaterials)
      .where(and(eq(wasteMaterials.id, id), isNull(wasteMaterials.deletedAt)))
      .limit(1);

    if (!item) {
      return Response.json({ error: "Material tidak ditemukan." }, { status: 404 });
    }
    return Response.json({ data: item });
  } catch (e) {
    console.error("GET /api/materials/[id] error:", e);
    return Response.json({ error: "Gagal memuat material." }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const gate = await requireRole(["operator"]);
    if (!gate.ok) return gate.response;

    const { id } = await params;
    const body = await req.json();
    const parsed = updateMaterialSchema.parse(body);

    const db = getDb();
    const [updated] = await db
      .update(wasteMaterials)
      .set(parsed)
      .where(and(eq(wasteMaterials.id, id), isNull(wasteMaterials.deletedAt)))
      .returning();

    if (!updated) {
      return Response.json({ error: "Material tidak ditemukan." }, { status: 404 });
    }
    return Response.json({ data: updated });
  } catch (e) {
    if (e instanceof z.ZodError) {
      return Response.json(
        { error: e.issues[0]?.message || "Data pembaruan tidak valid." },
        { status: 400 },
      );
    }
    console.error("PATCH /api/materials/[id] error:", e);
    return Response.json({ error: "Gagal memperbarui material." }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const gate = await requireRole(["operator"]);
    if (!gate.ok) return gate.response;

    const { id } = await params;
    const db = getDb();
    const [archived] = await db
      .update(wasteMaterials)
      .set({ deletedAt: new Date(), isActive: false })
      .where(and(eq(wasteMaterials.id, id), isNull(wasteMaterials.deletedAt)))
      .returning({ id: wasteMaterials.id, deletedAt: wasteMaterials.deletedAt });

    if (!archived) {
      return Response.json({ error: "Material tidak ditemukan atau sudah diarsipkan." }, { status: 404 });
    }
    return Response.json({
      archived: true,
      id: archived.id,
      deletedAt: archived.deletedAt,
    });
  } catch (e) {
    console.error("DELETE /api/materials/[id] error:", e);
    return Response.json({ error: "Gagal mengarsipkan material." }, { status: 500 });
  }
}
