import { and, desc, eq, gte, isNull, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { couriers, orderItems, orders, wasteMaterials } from "@/db/schema";
import { requireRole } from "@/backend/middleware";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const gate = await requireRole(["operator"]);
    if (!gate.ok) return gate.response;

    const url = new URL(req.url);
    const from = url.searchParams.get("from")?.trim() || "";
    const to = url.searchParams.get("to")?.trim() || "";
    const zone = url.searchParams.get("zone")?.trim() || "";
    const courierId = url.searchParams.get("courierId")?.trim() || "";
    const materialId = url.searchParams.get("materialId")?.trim() || "";

    const db = getDb();
    const conditions = [isNull(orders.deletedAt)];
    if (from) conditions.push(gte(orders.date, from));
    if (to) conditions.push(lte(orders.date, to));
    if (zone && zone !== "Semua") conditions.push(eq(orders.zone, zone));
    if (courierId && courierId !== "Semua") conditions.push(eq(orders.courierId, courierId));

    const filteredOrders = await db
      .select()
      .from(orders)
      .where(and(...conditions))
      .orderBy(desc(orders.createdAt));

    const allMaterials = await db.select().from(wasteMaterials);
    const allCouriers = await db.select().from(couriers);

    const orderIds = new Set(filteredOrders.map((o) => o.id));
    const allItems = orderIds.size > 0 ? await db.select().from(orderItems) : [];

    const materialTotals = new Map<string, { id: string; name: string; weight: number }>();
    for (const m of allMaterials) {
      materialTotals.set(m.id, { id: m.id, name: m.name, weight: 0 });
    }

    let matchedOrderIds = orderIds;
    if (materialId && materialId !== "Semua") {
      matchedOrderIds = new Set(
        allItems
          .filter((i) => orderIds.has(i.orderId) && i.materialId === materialId)
          .map((i) => i.orderId),
      );
    }

    const scopedOrders = filteredOrders.filter((o) => matchedOrderIds.has(o.id));
    const completed = scopedOrders.filter((o) => o.status === "Selesai");
    const cancelled = scopedOrders.filter((o) => o.status === "Dibatalkan");
    const failed = scopedOrders.filter((o) => o.status === "Gagal jemput");

    for (const item of allItems) {
      if (!matchedOrderIds.has(item.orderId)) continue;
      const parent = scopedOrders.find((o) => o.id === item.orderId);
      if (parent?.status !== "Selesai") continue;
      if (materialId && materialId !== "Semua" && item.materialId !== materialId) continue;
      const entry = materialTotals.get(item.materialId);
      if (entry) {
        entry.weight = Number((entry.weight + (item.actualWeight || 0)).toFixed(2));
      }
    }

    const totalOrders = scopedOrders.length;
    const totalActualWeight = Number(
      completed.reduce((s, o) => s + (o.actualWeight || 0), 0).toFixed(2),
    );
    const totalCashCredited = completed.reduce((s, o) => s + (o.actualCash || 0), 0);
    const totalPointsCredited = completed.reduce((s, o) => s + (o.actualPoints || 0), 0);

    return Response.json({
      period: { from: from || "Awal", to: to || "Sekarang" },
      denominator: totalOrders,
      summary: {
        totalOrders,
        completedCount: completed.length,
        cancelledCount: cancelled.length,
        failedCount: failed.length,
        completionRate:
          totalOrders > 0 ? Math.round((completed.length / totalOrders) * 100) : 0,
        totalActualWeight,
        totalCashCredited,
        totalPointsCredited,
      },
      materials: Array.from(materialTotals.values()).filter(
        (m) => !materialId || materialId === "Semua" || m.id === materialId,
      ),
      couriers: allCouriers.map((c) => ({ id: c.id, name: c.name, zone: c.zone })),
    });
  } catch (e) {
    console.error("GET /api/admin/reports error:", e);
    return Response.json({ error: "Gagal memuat laporan operasional." }, { status: 500 });
  }
}
