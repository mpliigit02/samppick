import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { events, orders } from "@/db/schema";
import { requireAuth } from "@/backend/middleware";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const gate = await requireAuth();
    if (!gate.ok) return gate.response;
    const auth = gate.user;

    const { id } = await params;
    const orderId = z.string().uuid("ID pesanan tidak valid.").parse(id);
    const db = getDb();

    const [order] = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, orderId), isNull(orders.deletedAt)))
      .limit(1);

    if (!order) {
      return Response.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
    }
    if (order.userId !== auth.id && auth.role !== "operator") {
      return Response.json({ error: "Akses ditolak." }, { status: 403 });
    }

    return Response.json({ data: order });
  } catch (e) {
    if (e instanceof z.ZodError) {
      return Response.json({ error: e.issues[0]?.message || "ID tidak valid." }, { status: 400 });
    }
    console.error("GET /api/orders/[id] error:", e);
    return Response.json({ error: "Gagal memuat detail pesanan." }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const gate = await requireAuth();
    if (!gate.ok) return gate.response;
    const auth = gate.user;

    const { id } = await params;
    const orderId = z.string().uuid("ID pesanan tidak valid.").parse(id);
    const db = getDb();

    const [order] = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, orderId), isNull(orders.deletedAt)))
      .limit(1);

    if (!order) {
      return Response.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
    }
    if (order.userId !== auth.id && auth.role !== "operator") {
      return Response.json({ error: "Akses ditolak." }, { status: 403 });
    }

    const archived = await db.transaction(async (tx) => {
      const nextStatus = order.status === "Diajukan" ? "Dibatalkan" : order.status;
      const [row] = await tx
        .update(orders)
        .set({ deletedAt: new Date(), status: nextStatus })
        .where(and(eq(orders.id, order.id), isNull(orders.deletedAt)))
        .returning({ id: orders.id, deletedAt: orders.deletedAt });

      if (row && order.status === "Diajukan") {
        await tx.insert(events).values({
          orderId: order.id,
          status: "Dibatalkan",
          actorId: auth.id,
        });
      }
      return row;
    });

    return Response.json({
      archived: true,
      id: archived?.id,
      deletedAt: archived?.deletedAt,
    });
  } catch (e) {
    if (e instanceof z.ZodError) {
      return Response.json({ error: e.issues[0]?.message || "ID tidak valid." }, { status: 400 });
    }
    console.error("DELETE /api/orders/[id] error:", e);
    return Response.json({ error: "Gagal mengarsipkan pesanan." }, { status: 500 });
  }
}
