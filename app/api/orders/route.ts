import { and, desc, eq, ilike, isNull, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { orders, users } from "@/db/schema";
import { requireAuth } from "@/backend/middleware";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const gate = await requireAuth();
    if (!gate.ok) return gate.response;
    const auth = gate.user;

    const db = getDb();
    const url = new URL(req.url);
    const q = url.searchParams.get("q")?.trim() || "";
    const status = url.searchParams.get("status")?.trim() || "";
    const service = url.searchParams.get("service")?.trim() || "";
    const page = Math.max(1, Number(url.searchParams.get("page") || 1));
    const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit") || 10)));
    const offset = (page - 1) * limit;

    const conditions: (SQL | undefined)[] = [isNull(orders.deletedAt)];
    if (auth.role !== "operator") {
      conditions.push(eq(orders.userId, auth.id));
    }
    if (status) {
      conditions.push(eq(orders.status, status));
    }
    if (service) {
      conditions.push(eq(orders.service, service));
    }
    if (q) {
      conditions.push(
        or(
          ilike(orders.address, `%${q}%`),
          ilike(orders.notes, `%${q}%`),
          ilike(users.name, `%${q}%`),
        ),
      );
    }

    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const [rows, [{ total }]] = await Promise.all([
      db
        .select({
          id: orders.id,
          userId: orders.userId,
          customerName: users.name,
          customerPhone: users.phone,
          service: orders.service,
          date: orders.date,
          slot: orders.slot,
          address: orders.address,
          notes: orders.notes,
          status: orders.status,
          fee: orders.fee,
          actualWeight: orders.actualWeight,
          actualCash: orders.actualCash,
          actualPoints: orders.actualPoints,
          rating: orders.rating,
          createdAt: orders.createdAt,
        })
        .from(orders)
        .innerJoin(users, eq(orders.userId, users.id))
        .where(where)
        .orderBy(desc(orders.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ total: sql<number>`count(*)::int` })
        .from(orders)
        .innerJoin(users, eq(orders.userId, users.id))
        .where(where),
    ]);

    return Response.json({
      data: rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (e) {
    console.error("GET /api/orders error:", e);
    return Response.json({ error: "Gagal memuat daftar pesanan." }, { status: 500 });
  }
}
