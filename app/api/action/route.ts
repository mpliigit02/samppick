import crypto from "node:crypto";
import { and, asc, desc, eq, isNull, ne, or } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  chatMessages,
  claims,
  couriers,
  events,
  ewalletTransactions,
  ledger,
  notifications,
  orderAssignments,
  orderItems,
  orders,
  scheduleProposals,
  tickets,
  users,
  wasteMaterials,
} from "@/db/schema";
import { ensureSeedData } from "@/db/seed";
import { getAuthUser, hashPassword, type AuthUser } from "@/lib/auth";
import { materials, missionProgress, missions, stages } from "@/lib/domain";

export const dynamic = "force-dynamic";

const json = (v: unknown, status = 200) =>
  Response.json(v, { status, headers: { "Cache-Control": "no-store" } });

const money = (n: number) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;

function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
    Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) *
    Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function getActiveCourierForUser(db: ReturnType<typeof getDb>, userId: string) {
  const [c] = await db
    .select()
    .from(couriers)
    .where(eq(couriers.userId, userId))
    .limit(1);
  return c || null;
}

type Context = {
  auth: AuthUser;
  db: ReturnType<typeof getDb>;
};

async function context(): Promise<Context | null> {
  const auth = await getAuthUser();
  if (!auth) return null;
  await ensureSeedData();
  return { auth, db: getDb() };
}

async function snapshot(c: Context) {
  const { auth, db } = c;
  const [user] = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      phone: users.phone,
      address: users.address,
      role: users.role,
      quizPassed: users.quizPassed,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, auth.id))
    .limit(1);

  const os = await db
    .select()
    .from(orders)
    .where(and(eq(orders.userId, auth.id), isNull(orders.deletedAt)))
    .orderBy(desc(orders.createdAt));

  const cs = await db.select().from(claims).where(eq(claims.userId, auth.id));

  const ls = await db
    .select()
    .from(ledger)
    .where(eq(ledger.userId, auth.id))
    .orderBy(desc(ledger.createdAt));

  const ts = await db
    .select()
    .from(tickets)
    .where(and(eq(tickets.userId, auth.id), isNull(tickets.deletedAt)))
    .orderBy(desc(tickets.createdAt));

  const ns = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, auth.id))
    .orderBy(desc(notifications.createdAt))
    .limit(50);

  const ew = await db
    .select()
    .from(ewalletTransactions)
    .where(eq(ewalletTransactions.userId, auth.id))
    .orderBy(desc(ewalletTransactions.createdAt))
    .limit(30);

  const allCouriersRaw = await db
    .select({
      id: couriers.id,
      userId: couriers.userId,
      name: couriers.name,
      phone: couriers.phone,
      zone: couriers.zone,
      vehicle: couriers.vehicle,
      isActive: couriers.isActive,
      isSharingLocation: couriers.isSharingLocation,
      lastLat: couriers.lastLat,
      lastLng: couriers.lastLng,
      lastLocationAt: couriers.lastLocationAt,
      createdAt: couriers.createdAt,
      email: users.email,
    })
    .from(couriers)
    .leftJoin(users, eq(couriers.userId, users.id))
    .orderBy(asc(couriers.name));
  const allCouriers = allCouriersRaw.map((item) => ({
    ...item,
    email: item.email || "",
    hasAccount: Boolean(item.userId),
  }));
  const courierMap = new Map(allCouriers.map((item) => [item.id, item]));

  const hydrated = await Promise.all(
    os.map(async (o) => {
      const { internalNotes: _hidden, ...safeOrder } = o;
      const assigned = o.courierId ? courierMap.get(o.courierId) || null : null;
      const isActiveForTracking = ![
        "Selesai",
        "Dibatalkan",
        "Gagal jemput",
      ].includes(o.status);
      return {
        ...safeOrder,
        courier: assigned
          ? {
            id: assigned.id,
            userId: assigned.userId,
            name: assigned.name,
            phone: assigned.phone,
            vehicle: assigned.vehicle,
            zone: assigned.zone,
            ...(isActiveForTracking && assigned.isSharingLocation
              ? {
                isSharingLocation: true,
                lastLat: assigned.lastLat,
                lastLng: assigned.lastLng,
                lastLocationAt: assigned.lastLocationAt,
              }
              : { isSharingLocation: false }),
          }
          : null,
        items: await db
          .select()
          .from(orderItems)
          .where(eq(orderItems.orderId, o.id)),
        events: await db
          .select()
          .from(events)
          .where(eq(events.orderId, o.id))
          .orderBy(events.createdAt),
        proposals: await db
          .select()
          .from(scheduleProposals)
          .where(eq(scheduleProposals.orderId, o.id))
          .orderBy(desc(scheduleProposals.createdAt)),
      };
    }),
  );

  const operatorQueue =
    user.role === "operator"
      ? await Promise.all(
        (
          await db
            .select()
            .from(orders)
            .where(isNull(orders.deletedAt))
            .orderBy(desc(orders.createdAt))
            .limit(100)
        ).map(async (o) => {
          const assigned = o.courierId
            ? courierMap.get(o.courierId) || null
            : null;
          return {
            ...o,
            customer: (
              await db
                .select({ name: users.name, phone: users.phone })
                .from(users)
                .where(eq(users.id, o.userId))
                .limit(1)
            )[0],
            courier: assigned,
            items: await db
              .select()
              .from(orderItems)
              .where(eq(orderItems.orderId, o.id)),
            events: await db
              .select()
              .from(events)
              .where(eq(events.orderId, o.id))
              .orderBy(events.createdAt),
            assignments: await db
              .select()
              .from(orderAssignments)
              .where(eq(orderAssignments.orderId, o.id))
              .orderBy(desc(orderAssignments.createdAt)),
            proposals: await db
              .select()
              .from(scheduleProposals)
              .where(eq(scheduleProposals.orderId, o.id))
              .orderBy(desc(scheduleProposals.createdAt)),
          };
        }),
      )
      : [];

  const operatorTickets =
    user.role === "operator"
      ? await Promise.all(
        (
          await db
            .select()
            .from(tickets)
            .where(isNull(tickets.deletedAt))
            .orderBy(desc(tickets.createdAt))
            .limit(100)
        ).map(async (t) => ({
          ...t,
          customer: (
            await db
              .select({ name: users.name, phone: users.phone })
              .from(users)
              .where(eq(users.id, t.userId))
              .limit(1)
          )[0],
        })),
      )
      : [];

  const adminMaterials =
    user.role === "operator"
      ? await db.select().from(wasteMaterials).orderBy(asc(wasteMaterials.name))
      : [];

  const myCourier =
    user.role === "courier"
      ? allCouriers.find((item) => item.userId === user.id) || null
      : null;

  const courierTasks =
    user.role === "courier" && myCourier
      ? await Promise.all(
        (
          await db
            .select()
            .from(orders)
            .where(
              and(
                eq(orders.courierId, myCourier.id),
                isNull(orders.deletedAt),
              ),
            )
            .orderBy(desc(orders.createdAt))
            .limit(50)
        ).map(async (o) => {
          const { internalNotes: _hidden, ...safeOrder } = o;
          return {
            ...safeOrder,
            customer: (
              await db
                .select({ name: users.name, phone: users.phone })
                .from(users)
                .where(eq(users.id, o.userId))
                .limit(1)
            )[0],
            items: await db
              .select()
              .from(orderItems)
              .where(eq(orderItems.orderId, o.id)),
            events: await db
              .select()
              .from(events)
              .where(eq(events.orderId, o.id))
              .orderBy(events.createdAt),
            proposals: await db
              .select()
              .from(scheduleProposals)
              .where(eq(scheduleProposals.orderId, o.id))
              .orderBy(desc(scheduleProposals.createdAt)),
          };
        }),
      )
      : [];

  const operatorUsers =
    user.role === "operator"
      ? (
        await db
          .select({
            id: users.id,
            name: users.name,
            email: users.email,
            phone: users.phone,
            address: users.address,
            role: users.role,
            quizPassed: users.quizPassed,
            createdAt: users.createdAt,
          })
          .from(users)
          .where(eq(users.role, "customer"))
          .orderBy(desc(users.createdAt))
      ).map((u) => {
        const userOrders = operatorQueue.filter((o) => o.userId === u.id);
        const completed = userOrders.filter((o) => o.status === "Selesai");
        return {
          ...u,
          totalOrders: userOrders.length,
          completedOrders: completed.length,
          totalWeight: Number(
            completed.reduce((sum, o) => sum + (o.actualWeight || 0), 0).toFixed(1),
          ),
          lastOrderAt: userOrders[0]?.createdAt || null,
        };
      })
      : [];

  const todayWib = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  const completedCourierTasks = courierTasks.filter((o) => o.status === "Selesai");
  const todayCompletedTasks = completedCourierTasks.filter(
    (o) => (o.officialDate || o.date) === todayWib,
  );
  const courierStats =
    user.role === "courier"
      ? {
        todayEarnings: todayCompletedTasks.reduce(
          (sum, o) => sum + (o.courierFee ?? 6000),
          0,
        ),
        totalEarnings: completedCourierTasks.reduce(
          (sum, o) => sum + (o.courierFee ?? 6000),
          0,
        ),
        todayCompleted: todayCompletedTasks.length,
        totalCompleted: completedCourierTasks.length,
      }
      : null;

  const privateChats =
    user.role === "operator"
      ? await db
          .select()
          .from(chatMessages)
          .where(
            or(
              eq(chatMessages.senderRole, "operator"),
              eq(chatMessages.recipientRole, "operator"),
            ),
          )
          .orderBy(asc(chatMessages.createdAt))
      : await db
          .select()
          .from(chatMessages)
          .where(
            or(
              eq(chatMessages.senderId, auth.id),
              eq(chatMessages.recipientId, auth.id),
            ),
          )
          .orderBy(asc(chatMessages.createdAt));

  return {
    operatorQueue,
    operatorTickets,
    couriers: user.role === "operator" ? allCouriers : [],
    operatorUsers,
    adminMaterials,
    courierProfile: myCourier,
    courierStats,
    courierTasks,
    privateChats,
    user,
    orders: hydrated,
    claims: cs,
    ledger: ls,
    tickets: ts,
    notifications: ns,
    ewalletTransactions: ew,
    points: ls.reduce((a, x) => a + x.points, 0),
    balance: ls.reduce((a, x) => a + x.cash, 0),
  };
}

export async function GET() {
  try {
    const c = await context();
    if (!c) return json({ authenticated: false }, 401);
    return json(await snapshot(c));
  } catch (e) {
    console.error("GET /api/action error:", e);
    return json({ error: "Data belum dapat dimuat. Coba kembali." }, 503);
  }
}

export async function POST(req: Request) {
  try {
    const origin = req.headers.get("origin");
    const expectedHost =
      req.headers.get("x-forwarded-host") ||
      req.headers.get("host") ||
      new URL(req.url).host;
    if (origin && new URL(origin).host !== expectedHost) {
      return json({ error: "Asal permintaan tidak valid." }, 403);
    }
    if (Number(req.headers.get("content-length") || 0) > 20000) {
      return json({ error: "Permintaan terlalu besar." }, 413);
    }

    const c = await context();
    if (!c) return json({ error: "Silakan masuk terlebih dahulu." }, 401);

    const { auth, db } = c;
    const b = (await req.json()) as Record<string, unknown>;
    let extraPayload: Record<string, unknown> = {};

    if (b.action === "profile") {
      const p = z
        .object({
          name: z.string().trim().min(2).max(80),
          phone: z.string().regex(/^(\+62|0)[0-9]{8,13}$/),
          address: z.string().trim().min(10).max(500),
        })
        .parse(b);
      await db.update(users).set(p).where(eq(users.id, auth.id));
    } else if (b.action === "book") {
      const p = z
        .object({
          requestKey: z.string().uuid(),
          service: z.enum(["Reguler", "Terjadwal"]),
          date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          slot: z.enum([
            "08.00–10.00",
            "10.00–12.00",
            "13.00–15.00",
            "15.00–17.00",
          ]),
          address: z.string().trim().min(10).max(500),
          notes: z.string().max(500),
          lat: z.number().min(-90).max(90),
          lng: z.number().min(-180).max(180),
          accuracy: z.number().positive().nullable(),
          items: z
            .array(
              z.object({
                materialId: z.enum([
                  "pet",
                  "cardboard",
                  "paper",
                  "metal",
                  "oil",
                  "glass",
                ]),
                weight: z.number().min(0.1).max(100),
              }),
            )
            .min(1)
            .max(6),
        })
        .parse(b);

      if (!auth.name || !auth.phone) {
        throw Error(
          "Lengkapi nama dan nomor telepon pada profil sebelum memesan.",
        );
      }

      const today = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
      }).format(new Date());

      if (
        !Number.isFinite(Date.parse(p.date + "T12:00:00+07:00")) ||
        new Date(p.date + "T12:00:00+07:00").toISOString().slice(0, 10) !==
        p.date
      ) {
        throw Error("Tanggal tidak valid.");
      }

      if (
        p.date < today ||
        p.date > new Date(Date.now() + 31 * 864e5).toISOString().slice(0, 10)
      ) {
        throw Error("Pilih tanggal dalam 30 hari ke depan.");
      }

      if (
        p.date === today &&
        Number(p.slot.slice(0, 2)) <=
        Number(
          new Intl.DateTimeFormat("en-GB", {
            hour: "2-digit",
            timeZone: "Asia/Jakarta",
            hour12: false,
          }).format(new Date()),
        )
      ) {
        throw Error("Jam penjemputan telah lewat. Pilih slot berikutnya.");
      }

      if (new Set(p.items.map((x) => x.materialId)).size !== p.items.length) {
        throw Error("Jenis sampah tidak boleh berulang.");
      }

      if (p.lat < -1.15 || p.lat > -0.7 || p.lng < 100.2 || p.lng > 100.6) {
        throw Error("Titik berada di luar area rintisan Kota Padang.");
      }

      await db.transaction(async (tx) => {
        const existing = await tx
          .select({ id: orders.id })
          .from(orders)
          .where(
            and(
              eq(orders.userId, auth.id),
              eq(orders.requestKey, p.requestKey),
            ),
          )
          .limit(1);

        if (existing.length > 0) return;

        const [createdOrder] = await tx
          .insert(orders)
          .values({
            userId: auth.id,
            requestKey: p.requestKey,
            service: p.service,
            date: p.date,
            slot: p.slot,
            address: p.address,
            notes: p.notes,
            lat: p.lat,
            lng: p.lng,
            accuracy: p.accuracy,
            fee: p.service === "Reguler" ? 15000 : 12000,
            courierFee: p.service === "Reguler" ? 8000 : 6000,
          })
          .returning({ id: orders.id });

        await tx.insert(orderItems).values(
          p.items.map((x) => {
            const m = materials.find((item) => item.id === x.materialId)!;
            return {
              orderId: createdOrder.id,
              materialId: m.id,
              estimatedWeight: x.weight,
              priceSnapshot: m.price,
              pointsSnapshot: m.points,
            };
          }),
        );

        await tx.insert(events).values({
          orderId: createdOrder.id,
          status: "Diajukan",
          actorId: auth.id,
        });

        await tx.insert(notifications).values({
          userId: auth.id,
          orderId: createdOrder.id,
          sender: "sistem",
          title: "Permintaan penjemputan diterima",
          message: `Jadwal ${p.date} (${p.slot}) di ${p.address.slice(0, 60)} menunggu konfirmasi petugas.`,
        });
      });
    } else if (b.action === "quiz") {
      if (JSON.stringify(b.answers) !== JSON.stringify(["b", "c", "a"])) {
        throw Error(
          "Masih ada jawaban yang kurang tepat. Baca kembali panduan pemilahan.",
        );
      }
      await db
        .update(users)
        .set({ quizPassed: 1 })
        .where(eq(users.id, auth.id));
    } else if (b.action === "claim") {
      const s = await snapshot(c);
      const m = missions.find((item) => item.id === b.missionId);
      if (!m || missionProgress(m, s.user, s.orders) < m.target) {
        throw Error("Misi belum selesai.");
      }
      await db.transaction(async (tx) => {
        await tx.insert(claims).values({
          userId: auth.id,
          missionId: m.id,
        });
        await tx.insert(ledger).values({
          userId: auth.id,
          reference: `${auth.id}:mission:${m.id}`,
          title: `Misi: ${m.title}`,
          points: m.reward,
          cash: 0,
        });
      });
    } else if (
      b.action === "cancel" ||
      b.action === "reschedule" ||
      b.action === "rate"
    ) {
      const orderId = z.string().uuid().parse(b.orderId);
      const [o] = await db
        .select()
        .from(orders)
        .where(and(eq(orders.id, orderId), eq(orders.userId, auth.id)))
        .limit(1);

      if (!o) return json({ error: "Pesanan tidak ditemukan." }, 404);

      if (b.action === "rate") {
        if (o.status !== "Selesai" || o.rating) {
          throw Error("Ulasan hanya untuk pesanan selesai yang belum dinilai.");
        }
        const rating = z.number().int().min(1).max(5).parse(b.rating);
        await db
          .update(orders)
          .set({ rating })
          .where(and(eq(orders.id, o.id), eq(orders.status, "Selesai")));
      } else {
        if (o.status !== "Diajukan") {
          throw Error(
            "Pesanan sudah diproses. Hubungi bantuan untuk perubahan.",
          );
        }
        if (b.action === "cancel") {
          await db.transaction(async (tx) => {
            const updated = await tx
              .update(orders)
              .set({ status: "Dibatalkan" })
              .where(and(eq(orders.id, o.id), eq(orders.status, "Diajukan")))
              .returning({ id: orders.id });
            if (updated.length > 0) {
              await tx.insert(events).values({
                orderId: o.id,
                status: "Dibatalkan",
                actorId: auth.id,
              });
            }
          });
        } else {
          const date = z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/)
            .parse(b.date);
          if (
            !Number.isFinite(Date.parse(date + "T12:00:00+07:00")) ||
            new Date(date + "T12:00:00+07:00").toISOString().slice(0, 10) !==
            date
          ) {
            throw Error("Tanggal tidak valid.");
          }
          if (
            date <= new Date().toISOString().slice(0, 10) ||
            date > new Date(Date.now() + 31 * 864e5).toISOString().slice(0, 10)
          ) {
            throw Error("Pilih jadwal besok hingga 30 hari ke depan.");
          }
          await db
            .update(orders)
            .set({ date })
            .where(and(eq(orders.id, o.id), eq(orders.status, "Diajukan")));
        }
      }
    } else if (b.action === "ticket") {
      const message = z.string().trim().min(10).max(2000).parse(b.message);
      let linkedOrderId: string | null = null;
      if (b.orderId) {
        const oid = z.string().uuid().parse(b.orderId);
        const [owned] = await db
          .select({ id: orders.id })
          .from(orders)
          .where(and(eq(orders.id, oid), eq(orders.userId, auth.id)))
          .limit(1);
        if (!owned) return json({ error: "Pesanan tidak ditemukan." }, 404);
        linkedOrderId = owned.id;
      }
      await db.insert(tickets).values({
        userId: auth.id,
        orderId: linkedOrderId,
        message,
      });
    } else if (b.action === "resolveTicket" || b.action === "replyTicket") {
      if (auth.role !== "operator") {
        return json({ error: "Akses khusus Admin." }, 403);
      }
      const ticketId = z.string().uuid().parse(b.ticketId);
      const nextStatus = z
        .enum(["Terbuka", "Diproses", "Selesai"])
        .catch("Selesai")
        .parse(b.status);
      const reply = z.string().trim().max(2000).optional().parse(b.adminReply);

      const [updated] = await db
        .update(tickets)
        .set({
          status: nextStatus,
          ...(reply !== undefined
            ? { adminReply: reply, repliedAt: new Date() }
            : {}),
        })
        .where(eq(tickets.id, ticketId))
        .returning();
      if (!updated) return json({ error: "Tiket tidak ditemukan." }, 404);

      if (reply) {
        await db.insert(notifications).values({
          userId: updated.userId,
          orderId: updated.orderId,
          sender: "sistem",
          title: `Balasan Bantuan (${nextStatus})`,
          message: reply,
        });
      }
    } else if (b.action === "confirmAndAssign") {
      if (auth.role !== "operator") {
        return json({ error: "Akses khusus Admin." }, 403);
      }
      const p = z
        .object({
          orderId: z.string().uuid(),
          courierId: z.string().uuid(),
          officialDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          officialSlot: z.enum([
            "08.00–10.00",
            "10.00–12.00",
            "13.00–15.00",
            "15.00–17.00",
          ]),
          reason: z.string().trim().max(300).optional().default(""),
        })
        .parse(b);

      await db.transaction(async (tx) => {
        const [o] = await tx
          .select()
          .from(orders)
          .where(and(eq(orders.id, p.orderId), isNull(orders.deletedAt)))
          .limit(1);
        if (!o) throw Error("Pesanan tidak ditemukan.");
        if (["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status)) {
          throw Error("Pesanan sudah berakhir.");
        }

        const [courier] = await tx
          .select()
          .from(couriers)
          .where(eq(couriers.id, p.courierId))
          .limit(1);
        if (!courier || !courier.isActive) {
          throw Error("Kurir tidak ditemukan atau sedang nonaktif.");
        }

        const activeOnSlot = await tx
          .select({ id: orders.id })
          .from(orders)
          .where(
            and(
              eq(orders.courierId, courier.id),
              eq(orders.date, p.officialDate),
              eq(orders.slot, p.officialSlot),
              ne(orders.id, o.id),
              isNull(orders.deletedAt),
            ),
          );
        const activeCount = activeOnSlot.length;
        if (activeCount >= 3) {
          throw Error(
            `Kapasitas ${courier.name} pada ${p.officialDate} (${p.officialSlot}) sudah penuh (maks 3 pesanan). Usulkan slot lain.`,
          );
        }

        const isReassign = !!o.courierId && o.courierId !== courier.id;
        if (isReassign && !p.reason) {
          throw Error("Isi alasan penggantian kurir.");
        }

        const nextStatus = o.status === "Diajukan" ? "Dikonfirmasi" : o.status;
        await tx
          .update(orders)
          .set({
            courierId: courier.id,
            officialDate: p.officialDate,
            officialSlot: p.officialSlot,
            date: p.officialDate,
            slot: p.officialSlot,
            status: nextStatus,
          })
          .where(eq(orders.id, o.id));

        await tx.insert(orderAssignments).values({
          orderId: o.id,
          courierId: courier.id,
          previousCourierId: o.courierId,
          assignedBy: auth.id,
          reason:
            p.reason || (isReassign ? "Penggantian kurir" : "Penugasan awal"),
        });

        await tx.insert(events).values({
          orderId: o.id,
          status: nextStatus,
          actorId: auth.id,
          reason: p.reason,
          note: `Kurir: ${courier.name} (${p.officialDate} · ${p.officialSlot})`,
        });

        await tx.insert(notifications).values({
          userId: o.userId,
          orderId: o.id,
          sender: "sistem",
          title: isReassign
            ? "Kurir penjemputan diperbarui"
            : "Jadwal & kurir dikonfirmasi",
          message: `Jadwal resmi: ${p.officialDate} (${p.officialSlot}). Petugas: ${courier.name} (${courier.phone}).`,
        });

        if (courier.userId) {
          await tx.insert(notifications).values({
            userId: courier.userId,
            orderId: o.id,
            sender: "sistem",
            title: isReassign
              ? "Tugas penjemputan dialihkan ke Anda"
              : "Tugas penjemputan baru",
            message: `Jadwal: ${p.officialDate} (${p.officialSlot}) · Lokasi: ${o.address}`,
          });
        }
      });
    } else if (b.action === "proposeSchedule") {
      if (auth.role !== "operator" && auth.role !== "courier") {
        return json({ error: "Akses khusus petugas." }, 403);
      }
      const p = z
        .object({
          orderId: z.string().uuid(),
          proposedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          proposedSlot: z.enum([
            "08.00–10.00",
            "10.00–12.00",
            "13.00–15.00",
            "15.00–17.00",
          ]),
          reason: z
            .string()
            .trim()
            .min(5, "Alasan usulan minimal 5 karakter.")
            .max(300),
        })
        .parse(b);

      const [o] = await db
        .select()
        .from(orders)
        .where(and(eq(orders.id, p.orderId), isNull(orders.deletedAt)))
        .limit(1);
      if (!o) return json({ error: "Pesanan tidak ditemukan." }, 404);
      if (["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status)) {
        throw Error("Pesanan sudah berakhir.");
      }

      if (auth.role === "courier") {
        const myCourier = await getActiveCourierForUser(db, auth.id);
        if (!myCourier || o.courierId !== myCourier.id) {
          return json({ error: "Pesanan ini bukan tugas Anda." }, 403);
        }
        if (!myCourier.isActive) {
          return json(
            {
              error:
                "Akun Kurir Dinonaktifkan oleh Admin — Anda tidak dapat memproses penjemputan.",
            },
            403,
          );
        }
      }

      const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
      await db.transaction(async (tx) => {
        await tx
          .update(scheduleProposals)
          .set({ status: "Kedaluwarsa" })
          .where(
            and(
              eq(scheduleProposals.orderId, o.id),
              eq(scheduleProposals.status, "Menunggu"),
            ),
          );
        await tx.insert(scheduleProposals).values({
          orderId: o.id,
          proposedDate: p.proposedDate,
          proposedSlot: p.proposedSlot,
          reason: p.reason,
          expiresAt,
          proposedBy: auth.id,
        });
        await tx.insert(events).values({
          orderId: o.id,
          status: o.status,
          actorId: auth.id,
          reason: p.reason,
          note: `Usulan jadwal (${auth.role === "courier" ? "Kurir" : "Admin"}): ${p.proposedDate} (${p.proposedSlot})`,
        });
        await tx.insert(notifications).values({
          userId: o.userId,
          orderId: o.id,
          sender: auth.role === "courier" ? "driver" : "sistem",
          title: "Usulan perubahan jadwal",
          message: `${auth.role === "courier" ? "Kurir" : "Admin"} mengusulkan jadwal ${p.proposedDate} (${p.proposedSlot}). Alasan: ${p.reason}`,
        });
        if (auth.role === "courier") {
          const ops = await tx
            .select({ id: users.id })
            .from(users)
            .where(eq(users.role, "operator"));
          for (const op of ops) {
            await tx.insert(notifications).values({
              userId: op.id,
              orderId: o.id,
              sender: "driver",
              title: "Kurir mengusulkan ganti jadwal",
              message: `SP-${o.id.slice(0, 8)} diusulkan ke ${p.proposedDate} (${p.proposedSlot}). Alasan: ${p.reason}`,
            });
          }
        } else if (o.courierId) {
          const [assignedCourier] = await tx
            .select({ userId: couriers.userId })
            .from(couriers)
            .where(eq(couriers.id, o.courierId))
            .limit(1);
          if (assignedCourier?.userId) {
            await tx.insert(notifications).values({
              userId: assignedCourier.userId,
              orderId: o.id,
              sender: "sistem",
              title: "Usulan perubahan jadwal dari Admin",
              message: `SP-${o.id.slice(0, 8)} diusulkan ke ${p.proposedDate} (${p.proposedSlot}). Alasan: ${p.reason}`,
            });
          }
        }
      });
    } else if (b.action === "respondProposal") {
      const p = z
        .object({
          proposalId: z.string().uuid(),
          decision: z.enum(["Diterima", "Ditolak"]),
        })
        .parse(b);

      await db.transaction(async (tx) => {
        const [prop] = await tx
          .select()
          .from(scheduleProposals)
          .where(eq(scheduleProposals.id, p.proposalId))
          .limit(1);
        if (!prop) throw Error("Usulan jadwal tidak ditemukan.");

        const [o] = await tx
          .select()
          .from(orders)
          .where(eq(orders.id, prop.orderId))
          .limit(1);
        if (!o) throw Error("Pesanan tidak ditemukan.");
        if (auth.role !== "operator" && o.userId !== auth.id) {
          throw Error("Anda tidak berhak menanggapi usulan jadwal ini.");
        }
        if (prop.status !== "Menunggu") {
          throw Error("Usulan jadwal sudah ditanggapi.");
        }
        if (new Date(prop.expiresAt) < new Date()) {
          await tx
            .update(scheduleProposals)
            .set({ status: "Kedaluwarsa" })
            .where(eq(scheduleProposals.id, prop.id));
          throw Error("Usulan jadwal sudah kedaluwarsa.");
        }

        if (p.decision === "Diterima") {
          if (o.courierId) {
            const conflicts = await tx
              .select({ id: orders.id })
              .from(orders)
              .where(
                and(
                  eq(orders.courierId, o.courierId),
                  eq(orders.date, prop.proposedDate),
                  eq(orders.slot, prop.proposedSlot),
                  ne(orders.id, o.id),
                  isNull(orders.deletedAt),
                ),
              );
            if (conflicts.length >= 3) {
              throw Error(
                "Kapasitas slot usulan baru saja penuh. Menunggu usulan ulang Admin.",
              );
            }
          }
          await tx
            .update(orders)
            .set({
              date: prop.proposedDate,
              slot: prop.proposedSlot,
              officialDate: prop.proposedDate,
              officialSlot: prop.proposedSlot,
              status: o.status === "Diajukan" ? "Dikonfirmasi" : o.status,
            })
            .where(eq(orders.id, o.id));
        }

        await tx
          .update(scheduleProposals)
          .set({ status: p.decision, respondedAt: new Date() })
          .where(eq(scheduleProposals.id, prop.id));

        const actorLabel = auth.role === "operator" ? "Admin/Owner" : "Pelanggan";
        await tx.insert(events).values({
          orderId: o.id,
          status: p.decision === "Diterima" ? "Dikonfirmasi" : o.status,
          actorId: auth.id,
          note: `${actorLabel} ${p.decision.toLowerCase()} usulan jadwal ${prop.proposedDate} (${prop.proposedSlot})`,
        });

        await tx.insert(notifications).values({
          userId: o.userId,
          orderId: o.id,
          sender: "sistem",
          title: `Jadwal ${p.decision === "Diterima" ? "Diperbarui" : "Ditolak"}`,
          message: `Usulan jadwal ${prop.proposedDate} (${prop.proposedSlot}) untuk SP-${o.id.slice(0, 8)} ${p.decision.toLowerCase()} oleh ${actorLabel}.`,
        });

        if (o.courierId) {
          const [assignedCourier] = await tx
            .select({ userId: couriers.userId })
            .from(couriers)
            .where(eq(couriers.id, o.courierId))
            .limit(1);
          if (assignedCourier?.userId) {
            await tx.insert(notifications).values({
              userId: assignedCourier.userId,
              orderId: o.id,
              sender: "sistem",
              title: `Perubahan jadwal ${p.decision.toLowerCase()}`,
              message: `SP-${o.id.slice(0, 8)} (${prop.proposedDate} · ${prop.proposedSlot}) ${p.decision.toLowerCase()} oleh ${actorLabel}.`,
            });
          }
        }

        if (auth.role !== "operator") {
          const ops = await tx
            .select({ id: users.id })
            .from(users)
            .where(eq(users.role, "operator"));
          for (const op of ops) {
            await tx.insert(notifications).values({
              userId: op.id,
              orderId: o.id,
              sender: "sistem",
              title: `Pelanggan ${p.decision.toLowerCase()} usulan jadwal`,
              message: `SP-${o.id.slice(0, 8)} (${prop.proposedDate} · ${prop.proposedSlot}) ${p.decision.toLowerCase()}.`,
            });
          }
        }
      });
    } else if (b.action === "requestPinCorrection") {
      if (auth.role !== "operator") {
        return json({ error: "Akses khusus Admin." }, 403);
      }
      const p = z
        .object({
          orderId: z.string().uuid(),
          note: z.string().trim().min(5).max(300),
        })
        .parse(b);
      const [o] = await db
        .select()
        .from(orders)
        .where(eq(orders.id, p.orderId))
        .limit(1);
      if (!o) return json({ error: "Pesanan tidak ditemukan." }, 404);

      await db.transaction(async (tx) => {
        await tx
          .update(orders)
          .set({ needsPinCorrection: true, pinCorrectionNote: p.note })
          .where(eq(orders.id, o.id));
        await tx.insert(events).values({
          orderId: o.id,
          status: o.status,
          actorId: auth.id,
          reason: p.note,
          note: "Admin meminta koreksi pin/petunjuk lokasi",
        });
        await tx.insert(notifications).values({
          userId: o.userId,
          orderId: o.id,
          sender: "sistem",
          title: "Mohon periksa titik jemput",
          message: p.note,
        });
      });
    } else if (b.action === "correctPin") {
      const p = z
        .object({
          orderId: z.string().uuid(),
          lat: z.number().min(-90).max(90),
          lng: z.number().min(-180).max(180),
          address: z.string().trim().min(10).max(500),
          notes: z.string().max(500).optional(),
        })
        .parse(b);
      const [o] = await db
        .select()
        .from(orders)
        .where(and(eq(orders.id, p.orderId), eq(orders.userId, auth.id)))
        .limit(1);
      if (!o) return json({ error: "Pesanan tidak ditemukan." }, 404);
      if (["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status)) {
        throw Error("Pesanan sudah berakhir.");
      }

      await db.transaction(async (tx) => {
        await tx
          .update(orders)
          .set({
            lat: p.lat,
            lng: p.lng,
            address: p.address,
            ...(p.notes !== undefined ? { notes: p.notes } : {}),
            needsPinCorrection: false,
            pinCorrectionNote: "",
          })
          .where(eq(orders.id, o.id));
        await tx.insert(events).values({
          orderId: o.id,
          status: o.status,
          actorId: auth.id,
          note: "Pelanggan memperbarui pin dan petunjuk alamat",
        });
      });
    } else if (b.action === "failPickup") {
      if (auth.role !== "operator" && auth.role !== "courier") {
        return json({ error: "Akses khusus petugas." }, 403);
      }
      const p = z
        .object({
          orderId: z.string().uuid(),
          reason: z
            .string()
            .trim()
            .min(5, "Alasan gagal jemput minimal 5 karakter.")
            .max(300),
        })
        .parse(b);
      const [o] = await db
        .select()
        .from(orders)
        .where(and(eq(orders.id, p.orderId), isNull(orders.deletedAt)))
        .limit(1);
      if (!o) return json({ error: "Pesanan tidak ditemukan." }, 404);
      if (["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status)) {
        throw Error("Pesanan sudah berakhir.");
      }

      if (auth.role === "courier") {
        const myCourier = await getActiveCourierForUser(db, auth.id);
        if (!myCourier || o.courierId !== myCourier.id) {
          return json({ error: "Pesanan ini bukan tugas Anda." }, 403);
        }
        if (!myCourier.isActive) {
          return json(
            {
              error:
                "Akun Kurir Dinonaktifkan oleh Admin — Anda tidak dapat memproses penjemputan.",
            },
            403,
          );
        }
      }

      await db.transaction(async (tx) => {
        await tx
          .update(orders)
          .set({ status: "Gagal jemput", failureReason: p.reason })
          .where(eq(orders.id, o.id));
        await tx.insert(events).values({
          orderId: o.id,
          status: "Gagal jemput",
          actorId: auth.id,
          reason: p.reason,
        });
        await tx.insert(notifications).values({
          userId: o.userId,
          orderId: o.id,
          sender: "driver",
          title: "Penjemputan dibatalkan / gagal dilakukan",
          message: `Alasan: ${p.reason}`,
        });
        if (auth.role === "courier") {
          const ops = await tx
            .select({ id: users.id })
            .from(users)
            .where(eq(users.role, "operator"));
          for (const op of ops) {
            await tx.insert(notifications).values({
              userId: op.id,
              orderId: o.id,
              sender: "driver",
              title: "Kurir membatalkan penjemputan",
              message: `SP-${o.id.slice(0, 8)} dibatalkan kurir. Alasan: ${p.reason}`,
            });
          }
        }
      });
    } else if (b.action === "requestCourierChange") {
      if (auth.role !== "courier") {
        return json({ error: "Akses khusus Kurir." }, 403);
      }
      const p = z
        .object({
          orderId: z.string().uuid(),
          reason: z
            .string()
            .trim()
            .min(5, "Alasan penggantian minimal 5 karakter.")
            .max(300),
        })
        .parse(b);

      const myCourier = await getActiveCourierForUser(db, auth.id);
      if (!myCourier) {
        return json({ error: "Profil kurir belum ditautkan." }, 404);
      }
      if (!myCourier.isActive) {
        return json(
          {
            error:
              "Akun Kurir Dinonaktifkan oleh Admin — Anda tidak dapat memproses penjemputan.",
          },
          403,
        );
      }

      const [o] = await db
        .select()
        .from(orders)
        .where(and(eq(orders.id, p.orderId), isNull(orders.deletedAt)))
        .limit(1);
      if (!o) return json({ error: "Pesanan tidak ditemukan." }, 404);
      if (o.courierId !== myCourier.id) {
        return json({ error: "Pesanan ini bukan tugas Anda." }, 403);
      }
      if (["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status)) {
        throw Error("Pesanan sudah berakhir.");
      }

      await db.transaction(async (tx) => {
        await tx.insert(events).values({
          orderId: o.id,
          status: o.status,
          actorId: auth.id,
          reason: p.reason,
          note: `[REQ_GANTI_KURIR] ${myCourier.name}: ${p.reason}`,
        });
        const ops = await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.role, "operator"));
        for (const op of ops) {
          await tx.insert(notifications).values({
            userId: op.id,
            orderId: o.id,
            sender: "driver",
            title: "Permintaan ganti kurir (Menunggu ACC)",
            message: `${myCourier.name} meminta penggantian untuk SP-${o.id.slice(0, 8)}. Alasan: ${p.reason}`,
          });
        }
      });
    } else if (b.action === "respondCourierChange") {
      if (auth.role !== "operator") {
        return json({ error: "Akses khusus Admin." }, 403);
      }
      const p = z
        .object({
          orderId: z.string().uuid(),
          decision: z.enum(["Diterima", "Ditolak"]),
          newCourierId: z.string().uuid().optional().or(z.literal("")),
          reason: z.string().trim().max(300).optional().default(""),
        })
        .parse(b);

      await db.transaction(async (tx) => {
        const [o] = await tx
          .select()
          .from(orders)
          .where(and(eq(orders.id, p.orderId), isNull(orders.deletedAt)))
          .limit(1);
        if (!o) throw Error("Pesanan tidak ditemukan.");

        const oldCourier = o.courierId
          ? (await tx.select().from(couriers).where(eq(couriers.id, o.courierId)).limit(1))[0]
          : null;

        if (p.decision === "Diterima") {
          const nextCourier = p.newCourierId
            ? (await tx.select().from(couriers).where(eq(couriers.id, p.newCourierId)).limit(1))[0]
            : null;
          if (p.newCourierId && (!nextCourier || !nextCourier.isActive)) {
            throw Error("Kurir pengganti tidak ditemukan atau nonaktif.");
          }

          await tx
            .update(orders)
            .set({
              courierId: nextCourier ? nextCourier.id : null,
              status: nextCourier ? "Dikonfirmasi" : "Diajukan",
            })
            .where(eq(orders.id, o.id));

          if (nextCourier) {
            await tx.insert(orderAssignments).values({
              orderId: o.id,
              courierId: nextCourier.id,
              previousCourierId: o.courierId,
              assignedBy: auth.id,
              reason: p.reason || "ACC penggantian kurir oleh Admin",
            });
            if (nextCourier.userId) {
              await tx.insert(notifications).values({
                userId: nextCourier.userId,
                orderId: o.id,
                sender: "sistem",
                title: "Tugas penjemputan baru (Pengganti)",
                message: `SP-${o.id.slice(0, 8)} · ${o.officialDate || o.date} (${o.officialSlot || o.slot}) · ${o.address}`,
              });
            }
          }

          await tx.insert(events).values({
            orderId: o.id,
            status: nextCourier ? "Dikonfirmasi" : "Diajukan",
            actorId: auth.id,
            reason: p.reason,
            note: `[ACC_GANTI_KURIR] ${nextCourier ? `Dialihkan ke ${nextCourier.name}` : "Tugas dilepas ke antrean Admin"}`,
          });

          if (oldCourier?.userId) {
            await tx.insert(notifications).values({
              userId: oldCourier.userId,
              orderId: o.id,
              sender: "sistem",
              title: "Permintaan ganti kurir disetujui",
              message: `SP-${o.id.slice(0, 8)} telah dialihkan oleh Admin.`,
            });
          }

          await tx.insert(notifications).values({
            userId: o.userId,
            orderId: o.id,
            sender: "sistem",
            title: "Pembaruan petugas penjemput",
            message: nextCourier
              ? `Petugas pengganti untuk SP-${o.id.slice(0, 8)}: ${nextCourier.name} (${nextCourier.phone}).`
              : `Admin sedang menyiapkan kurir pengganti untuk SP-${o.id.slice(0, 8)}.`,
          });
        } else {
          await tx.insert(events).values({
            orderId: o.id,
            status: o.status,
            actorId: auth.id,
            reason: p.reason,
            note: `[TOLAK_GANTI_KURIR] ${p.reason || "Admin meminta kurir tetap melanjutkan tugas"}`,
          });
          if (oldCourier?.userId) {
            await tx.insert(notifications).values({
              userId: oldCourier.userId,
              orderId: o.id,
              sender: "sistem",
              title: "Permintaan ganti kurir ditolak",
              message: `SP-${o.id.slice(0, 8)} tetap menjadi tugas Anda. ${p.reason ? `Catatan: ${p.reason}` : ""}`,
            });
          }
        }
      });
    } else if (b.action === "reportFieldIssue") {
      if (auth.role !== "courier") {
        return json({ error: "Akses khusus Kurir." }, 403);
      }
      const p = z
        .object({
          orderId: z.string().uuid(),
          condition: z.string().trim().min(3).max(120),
          note: z.string().trim().min(3).max(300),
        })
        .parse(b);

      const myCourier = await getActiveCourierForUser(db, auth.id);
      if (!myCourier) return json({ error: "Profil kurir belum ditautkan." }, 404);
      if (!myCourier.isActive) {
        return json(
          {
            error:
              "Akun Kurir Dinonaktifkan oleh Admin — Anda tidak dapat memproses penjemputan.",
          },
          403,
        );
      }

      const [o] = await db
        .select()
        .from(orders)
        .where(and(eq(orders.id, p.orderId), isNull(orders.deletedAt)))
        .limit(1);
      if (!o || o.courierId !== myCourier.id) {
        return json({ error: "Pesanan ini bukan tugas Anda." }, 403);
      }

      await db.transaction(async (tx) => {
        await tx.insert(events).values({
          orderId: o.id,
          status: o.status,
          actorId: auth.id,
          reason: p.condition,
          note: `[KONDISI_LAPANGAN] ${p.condition} — ${p.note}`,
        });
        await tx.insert(notifications).values({
          userId: o.userId,
          orderId: o.id,
          sender: "driver",
          title: `Info Kurir: ${p.condition}`,
          message: p.note,
        });
        const ops = await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.role, "operator"));
        for (const op of ops) {
          await tx.insert(notifications).values({
            userId: op.id,
            orderId: o.id,
            sender: "driver",
            title: `Laporan Lapangan: ${p.condition}`,
            message: `SP-${o.id.slice(0, 8)} (${myCourier.name}): ${p.note}`,
          });
        }
      });
    } else if (b.action === "resetCourierPassword") {
      if (auth.role !== "operator") {
        return json({ error: "Akses khusus Admin." }, 403);
      }
      const p = z
        .object({
          courierId: z.string().uuid(),
          newPassword: z.string().min(6).max(100).optional().or(z.literal("")),
        })
        .parse(b);

      const [courier] = await db
        .select()
        .from(couriers)
        .where(eq(couriers.id, p.courierId))
        .limit(1);
      if (!courier) return json({ error: "Kurir tidak ditemukan." }, 404);

      const rawPassword =
        p.newPassword && p.newPassword.length >= 6
          ? p.newPassword
          : `Kurir${crypto.randomInt(1000, 9999)}!`;

      let courierEmail = "";
      await db.transaction(async (tx) => {
        if (courier.userId) {
          const [u] = await tx
            .update(users)
            .set({ passwordHash: hashPassword(rawPassword) })
            .where(eq(users.id, courier.userId))
            .returning({ email: users.email });
          courierEmail = u?.email || "";
        } else {
          const slug =
            courier.name
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, ".")
              .replace(/^\.+|\.+$/g, "")
              .slice(0, 20) || "kurir";
          courierEmail = `${slug}.${crypto.randomInt(100, 999)}@samppick.test`;
          const [newUser] = await tx
            .insert(users)
            .values({
              email: courierEmail,
              passwordHash: hashPassword(rawPassword),
              name: courier.name,
              phone: courier.phone,
              address: courier.zone,
              role: "courier",
              quizPassed: 1,
            })
            .returning({ id: users.id });
          await tx
            .update(couriers)
            .set({ userId: newUser.id })
            .where(eq(couriers.id, courier.id));
        }
      });

      extraPayload = {
        resetCourierAccount: {
          courierId: courier.id,
          name: courier.name,
          email: courierEmail,
          password: rawPassword,
        },
      };
    } else if (b.action === "sendPrivateChat") {
      const p = z
        .object({
          targetRole: z.enum(["customer", "courier", "operator"]),
          recipientUserId: z.string().uuid().optional(),
          orderId: z.string().uuid().optional(),
          message: z.string().trim().min(1, "Pesan wajib diisi.").max(1000),
        })
        .parse(b);

      let recipientId = "";
      let recipientRole: "customer" | "courier" | "operator" = p.targetRole;
      let orderId: string | null = null;
      let threadKey = "";

      if (auth.role === "customer") {
        if (p.targetRole === "operator") {
          const [op] = await db
            .select({ id: users.id })
            .from(users)
            .where(eq(users.role, "operator"))
            .orderBy(asc(users.createdAt))
            .limit(1);
          if (!op) return json({ error: "Admin belum tersedia." }, 404);
          recipientId = op.id;
          recipientRole = "operator";
          threadKey = `direct:operator:${auth.id}`;
        } else if (p.targetRole === "courier") {
          if (!p.orderId) {
            return json({ error: "Pilih pesanan terlebih dahulu." }, 400);
          }
          const [o] = await db
            .select()
            .from(orders)
            .where(
              and(
                eq(orders.id, p.orderId),
                eq(orders.userId, auth.id),
                isNull(orders.deletedAt),
              ),
            )
            .limit(1);
          if (!o || !o.courierId) {
            return json({ error: "Pesanan belum memiliki kurir." }, 403);
          }
          const [cRow] = await db
            .select({ userId: couriers.userId })
            .from(couriers)
            .where(eq(couriers.id, o.courierId))
            .limit(1);
          if (!cRow?.userId) {
            return json({ error: "Akun kurir belum ditautkan." }, 404);
          }
          recipientId = cRow.userId;
          recipientRole = "courier";
          orderId = o.id;
          const pair = [auth.id, recipientId].sort().join(":");
          threadKey = `order:${o.id}:pair:${pair}`;
        } else {
          return json({ error: "Akses ditolak." }, 403);
        }
      } else if (auth.role === "courier") {
        if (p.targetRole === "operator") {
          const [op] = await db
            .select({ id: users.id })
            .from(users)
            .where(eq(users.role, "operator"))
            .orderBy(asc(users.createdAt))
            .limit(1);
          if (!op) return json({ error: "Admin belum tersedia." }, 404);
          recipientId = op.id;
          recipientRole = "operator";
          threadKey = `direct:operator:${auth.id}`;
        } else if (p.targetRole === "customer") {
          if (!p.orderId) {
            return json({ error: "Pilih tugas pelanggan terlebih dahulu." }, 400);
          }
          const mc = await getActiveCourierForUser(db, auth.id);
          if (!mc) return json({ error: "Profil kurir belum ditautkan." }, 404);
          const [o] = await db
            .select()
            .from(orders)
            .where(
              and(
                eq(orders.id, p.orderId),
                eq(orders.courierId, mc.id),
                isNull(orders.deletedAt),
              ),
            )
            .limit(1);
          if (!o) {
            return json({ error: "Pesanan ini bukan tugas Anda." }, 403);
          }
          recipientId = o.userId;
          recipientRole = "customer";
          orderId = o.id;
          const pair = [auth.id, recipientId].sort().join(":");
          threadKey = `order:${o.id}:pair:${pair}`;
        } else {
          return json({ error: "Akses ditolak." }, 403);
        }
      } else if (auth.role === "operator") {
        if (p.targetRole !== "customer" && p.targetRole !== "courier") {
          return json({ error: "Target penerima tidak valid." }, 400);
        }
        if (!p.recipientUserId) {
          return json({ error: "Pilih akun penerima terlebih dahulu." }, 400);
        }
        const [targetUser] = await db
          .select({ id: users.id, role: users.role })
          .from(users)
          .where(eq(users.id, p.recipientUserId))
          .limit(1);
        if (!targetUser || targetUser.role !== p.targetRole) {
          return json({ error: "Akun penerima tidak ditemukan." }, 404);
        }
        recipientId = targetUser.id;
        recipientRole = p.targetRole;
        threadKey = `direct:operator:${targetUser.id}`;
      }

      const senderLabel =
        auth.role === "operator"
          ? "Owner/Admin"
          : auth.role === "courier"
            ? `Kurir (${auth.name || "Petugas"})`
            : `Pelanggan (${auth.name || "Warga"})`;

      await db.transaction(async (tx) => {
        await tx.insert(chatMessages).values({
          threadKey,
          orderId,
          senderId: auth.id,
          senderRole: auth.role,
          recipientId,
          recipientRole,
          message: p.message,
        });

        if (recipientRole === "operator") {
          const ops = await tx
            .select({ id: users.id })
            .from(users)
            .where(eq(users.role, "operator"));
          for (const op of ops) {
            await tx.insert(notifications).values({
              userId: op.id,
              orderId,
              sender: auth.role === "courier" ? "driver" : "sistem",
              title: `Pesan Privat dari ${senderLabel}`,
              message: p.message,
            });
          }
        } else {
          await tx.insert(notifications).values({
            userId: recipientId,
            orderId,
            sender: auth.role === "courier" ? "driver" : "sistem",
            title: `Pesan Privat dari ${senderLabel}`,
            message: p.message,
          });
        }
      });
    } else if (
      b.action === "updateCourierLocation" ||
      b.action === "stopCourierLocation"
    ) {
      if (auth.role !== "courier") {
        return json({ error: "Akses khusus Kurir." }, 403);
      }
      const myCourier = await getActiveCourierForUser(db, auth.id);
      if (!myCourier)
        return json({ error: "Profil kurir belum ditautkan." }, 404);
      if (!myCourier.isActive && b.action === "updateCourierLocation") {
        return json(
          {
            error:
              "Akun Kurir Dinonaktifkan oleh Admin — Anda tidak dapat menerima atau memproses penjemputan baru.",
          },
          403,
        );
      }

      if (b.action === "stopCourierLocation") {
        await db
          .update(couriers)
          .set({ isSharingLocation: false })
          .where(eq(couriers.id, myCourier.id));
      } else {
        const p = z
          .object({
            lat: z.number().min(-90).max(90),
            lng: z.number().min(-180).max(180),
            orderId: z.string().uuid().optional(),
          })
          .parse(b);
        await db
          .update(couriers)
          .set({
            isSharingLocation: true,
            lastLat: p.lat,
            lastLng: p.lng,
            lastLocationAt: new Date(),
          })
          .where(eq(couriers.id, myCourier.id));

        const activeEnRoute = await db
          .select()
          .from(orders)
          .where(
            and(
              eq(orders.courierId, myCourier.id),
              eq(orders.status, "Menuju lokasi"),
              isNull(orders.deletedAt),
            ),
          );

        for (const o of activeEnRoute) {
          if (p.orderId && o.id !== p.orderId) continue;
          const dist = distanceMeters(p.lat, p.lng, o.lat, o.lng);
          if (dist <= 50) {
            await db.transaction(async (tx) => {
              await tx
                .update(orders)
                .set({ status: "Sampah diambil" })
                .where(eq(orders.id, o.id));
              await tx.insert(events).values({
                orderId: o.id,
                status: "Sampah diambil",
                actorId: auth.id,
                note: `Kurir tiba di lokasi (${Math.round(dist)} m dari titik pin)`,
              });
              await tx.insert(notifications).values({
                userId: o.userId,
                orderId: o.id,
                sender: "driver",
                title: "Kurir telah tiba di lokasi",
                message: `${myCourier.name} sudah tiba di titik penjemputan SP-${o.id.slice(0, 8)} dan siap mengambil sampah.`,
              });
            });
          }
        }
      }
    } else if (b.action === "reorderStops") {
      if (auth.role !== "operator" && auth.role !== "courier") {
        return json({ error: "Akses khusus petugas." }, 403);
      }
      if (auth.role === "courier") {
        const mc = await getActiveCourierForUser(db, auth.id);
        if (!mc || !mc.isActive) {
          return json(
            {
              error:
                "Akun Kurir Dinonaktifkan oleh Admin — Anda tidak dapat memproses penjemputan.",
            },
            403,
          );
        }
      }
      const p = z
        .object({
          orderIds: z.array(z.string().uuid()).min(1).max(50),
        })
        .parse(b);
      await db.transaction(async (tx) => {
        for (let idx = 0; idx < p.orderIds.length; idx++) {
          await tx
            .update(orders)
            .set({ routeOrder: idx + 1 })
            .where(eq(orders.id, p.orderIds[idx]));
        }
      });
    } else if (b.action === "saveInternalNote") {
      if (auth.role !== "operator") {
        return json({ error: "Akses khusus Admin." }, 403);
      }
      const p = z
        .object({
          orderId: z.string().uuid(),
          internalNotes: z.string().max(1000),
        })
        .parse(b);
      await db
        .update(orders)
        .set({ internalNotes: p.internalNotes })
        .where(eq(orders.id, p.orderId));
    } else if (b.action === "upsertCourier") {
      if (auth.role !== "operator") {
        return json({ error: "Akses khusus Admin." }, 403);
      }
      const p = z
        .object({
          id: z.string().uuid().optional(),
          name: z.string().trim().min(2).max(80),
          phone: z
            .string()
            .trim()
            .regex(/^(\+62|0)[0-9]{8,13}$/),
          zone: z.string().trim().min(2).max(60),
          vehicle: z.string().trim().min(2).max(60),
          isActive: z.boolean().optional().default(true),
          email: z.string().trim().toLowerCase().email().optional().or(z.literal("")),
          password: z.string().min(6).max(100).optional().or(z.literal("")),
        })
        .parse(b);
      if (p.id) {
        const [updatedCourier] = await db
          .update(couriers)
          .set({
            name: p.name,
            phone: p.phone,
            zone: p.zone,
            vehicle: p.vehicle,
            isActive: p.isActive,
          })
          .where(eq(couriers.id, p.id))
          .returning();
        if (updatedCourier?.userId) {
          await db.insert(notifications).values({
            userId: updatedCourier.userId,
            sender: "sistem",
            title: p.isActive
              ? "Akun Kurir Diaktifkan Kembali"
              : "Akun Kurir Dinonaktifkan oleh Admin",
            message: p.isActive
              ? "Admin mengaktifkan kembali akun kurir Anda. Anda dapat menerima penjemputan."
              : "Akun Kurir Dinonaktifkan oleh Admin — Anda tidak dapat menerima atau memproses penjemputan baru.",
          });
        }
      } else {
        const slug =
          p.name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, ".")
            .replace(/^\.+|\.+$/g, "")
            .slice(0, 20) || "kurir";
        const courierEmail =
          p.email && p.email.length > 0
            ? p.email
            : `${slug}.${crypto.randomInt(100, 999)}@samppick.test`;
        const rawPassword =
          p.password && p.password.length >= 6
            ? p.password
            : `Kurir${crypto.randomInt(1000, 9999)}!`;

        await db.transaction(async (tx) => {
          const [existingUser] = await tx
            .select({ id: users.id })
            .from(users)
            .where(eq(users.email, courierEmail))
            .limit(1);
          if (existingUser) {
            throw Error("Email kurir sudah terdaftar. Gunakan email lain.");
          }

          const [newUser] = await tx
            .insert(users)
            .values({
              email: courierEmail,
              passwordHash: hashPassword(rawPassword),
              name: p.name,
              phone: p.phone,
              address: p.zone,
              role: "courier",
              quizPassed: 1,
            })
            .returning({ id: users.id });

          await tx.insert(couriers).values({
            userId: newUser.id,
            name: p.name,
            phone: p.phone,
            zone: p.zone,
            vehicle: p.vehicle,
            isActive: p.isActive,
          });
        });

        extraPayload = {
          createdCourierAccount: {
            name: p.name,
            email: courierEmail,
            password: rawPassword,
          },
        };
      }
    } else if (b.action === "upsertMaterial") {
      if (auth.role !== "operator") {
        return json({ error: "Akses khusus Admin." }, 403);
      }
      const p = z
        .object({
          id: z
            .string()
            .trim()
            .min(2)
            .max(40)
            .regex(/^[a-z0-9-]+$/),
          name: z.string().trim().min(2).max(120),
          category: z.string().trim().min(2).max(60),
          price: z.number().int().min(0),
          points: z.number().int().min(0),
          preparation: z.string().trim().min(5).max(500),
        })
        .parse(b);
      await db
        .insert(wasteMaterials)
        .values({ ...p, isActive: true, deletedAt: null })
        .onConflictDoUpdate({
          target: wasteMaterials.id,
          set: {
            name: p.name,
            category: p.category,
            price: p.price,
            points: p.points,
            preparation: p.preparation,
          },
        });
    } else if (
      b.action === "archiveMaterial" ||
      b.action === "restoreMaterial"
    ) {
      if (auth.role !== "operator") {
        return json({ error: "Akses khusus Admin." }, 403);
      }
      const id = z.string().min(1).parse(b.id);
      const isRestore = b.action === "restoreMaterial";
      await db
        .update(wasteMaterials)
        .set({
          deletedAt: isRestore ? null : new Date(),
          isActive: isRestore,
        })
        .where(eq(wasteMaterials.id, id));
    } else if (b.action === "submitWeighing") {
      if (auth.role !== "courier") {
        return json({ error: "Akses khusus Kurir." }, 403);
      }
      const mc = await getActiveCourierForUser(db, auth.id);
      if (!mc || !mc.isActive) {
        return json(
          {
            error:
              "Akun Kurir Dinonaktifkan oleh Admin — Anda tidak dapat memproses penjemputan.",
          },
          403,
        );
      }
      const p = z
        .object({
          orderId: z.string().uuid(),
          items: z
            .array(
              z.object({
                materialId: z.string().min(1),
                weight: z.number().min(0).max(100),
              }),
            )
            .min(1)
            .max(6),
        })
        .parse(b);

      const [o] = await db
        .select()
        .from(orders)
        .where(and(eq(orders.id, p.orderId), isNull(orders.deletedAt)))
        .limit(1);
      if (!o || o.courierId !== mc.id) {
        return json({ error: "Pesanan ini bukan tugas Anda." }, 403);
      }
      if (["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status)) {
        throw Error("Pesanan sudah berakhir.");
      }

      const quoted = await db
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, o.id));
      const total = p.items.reduce(
        (a, i) => {
          const q = quoted.find((item) => item.materialId === i.materialId);
          if (!q) return a;
          return {
            weight: a.weight + i.weight,
            cash: a.cash + i.weight * q.priceSnapshot,
            points: a.points + Math.floor(i.weight * q.pointsSnapshot),
          };
        },
        { weight: 0, cash: 0, points: 0 },
      );
      const proposedCash =
        total.weight > 0 ? Math.max(0, Math.round(total.cash) - o.fee) : 0;

      await db.transaction(async (tx) => {
        for (const item of p.items) {
          await tx
            .update(orderItems)
            .set({ actualWeight: item.weight })
            .where(
              and(
                eq(orderItems.orderId, o.id),
                eq(orderItems.materialId, item.materialId),
              ),
            );
        }
        await tx
          .update(orders)
          .set({
            status: "Penimbangan",
            weighingStatus: "submitted",
            proposedWeight: Number(total.weight.toFixed(2)),
            proposedCash,
            proposedPoints: total.points,
          })
          .where(eq(orders.id, o.id));
        await tx.insert(events).values({
          orderId: o.id,
          status: "Penimbangan",
          actorId: auth.id,
          note: `Kurir ${mc.name} mengirim hasil timbang ulang: ${total.weight.toFixed(1)} kg (est. ${money(proposedCash)})`,
        });
        const ops = await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.role, "operator"));
        for (const op of ops) {
          await tx.insert(notifications).values({
            userId: op.id,
            orderId: o.id,
            sender: "driver",
            title: "Hasil Timbangan Ulang Masuk",
            message: `SP-${o.id.slice(0, 8)}: ${total.weight.toFixed(1)} kg oleh ${mc.name}. Menunggu verifikasi Admin.`,
          });
        }
      });
    } else if (b.action === "verifyWeighing") {
      if (auth.role !== "operator") {
        return json({ error: "Akses khusus Admin." }, 403);
      }
      const p = z
        .object({
          orderId: z.string().uuid(),
          items: z
            .array(
              z.object({
                materialId: z.string().min(1),
                weight: z.number().min(0).max(100),
              }),
            )
            .min(1)
            .max(6),
        })
        .parse(b);

      const [o] = await db
        .select()
        .from(orders)
        .where(and(eq(orders.id, p.orderId), isNull(orders.deletedAt)))
        .limit(1);
      if (!o) throw Error("Pesanan tidak ditemukan.");
      if (["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status)) {
        throw Error("Pesanan sudah berakhir.");
      }

      const quoted = await db
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, o.id));

      const estTotalWeight = quoted.reduce((s, q) => s + q.estimatedWeight, 0);
      const total = p.items.reduce(
        (a, i) => {
          const q = quoted.find((item) => item.materialId === i.materialId)!;
          return {
            weight: a.weight + i.weight,
            cash: a.cash + i.weight * q.priceSnapshot,
            points: a.points + Math.floor(i.weight * q.pointsSnapshot),
          };
        },
        { weight: 0, cash: 0, points: 0 },
      );
      const newCash =
        total.weight > 0 ? Math.max(0, Math.round(total.cash) - o.fee) : 0;
      const isDifferent = Math.abs(total.weight - estTotalWeight) > 0.01;

      await db.transaction(async (tx) => {
        for (const item of p.items) {
          await tx
            .update(orderItems)
            .set({ actualWeight: item.weight })
            .where(
              and(
                eq(orderItems.orderId, o.id),
                eq(orderItems.materialId, item.materialId),
              ),
            );
        }

        if (isDifferent) {
          await tx
            .update(orders)
            .set({
              status: "Penimbangan",
              weighingStatus: "pending_customer",
              proposedWeight: Number(total.weight.toFixed(2)),
              proposedCash: newCash,
              proposedPoints: total.points,
            })
            .where(eq(orders.id, o.id));
          await tx.insert(events).values({
            orderId: o.id,
            status: "Penimbangan",
            actorId: auth.id,
            note: `Admin memverifikasi berat aktual ${total.weight.toFixed(1)} kg (awal ${estTotalWeight.toFixed(1)} kg). Menunggu konfirmasi harga Pelanggan.`,
          });
          await tx.insert(notifications).values({
            userId: o.userId,
            orderId: o.id,
            sender: "sistem",
            title: "Konfirmasi Perubahan Harga Timbangan",
            message: `Berat aktual SP-${o.id.slice(0, 8)} adalah ${total.weight.toFixed(1)} kg (estimasi awal ${estTotalWeight.toFixed(1)} kg). Nilai baru: ${money(newCash)}. Mohon konfirmasi.`,
          });
        } else {
          await tx
            .update(orders)
            .set({
              status: "Selesai",
              weighingStatus: "verified",
              actualWeight: Number(total.weight.toFixed(2)),
              actualCash: newCash,
              actualPoints: total.points,
              proposedWeight: Number(total.weight.toFixed(2)),
              proposedCash: newCash,
              proposedPoints: total.points,
            })
            .where(eq(orders.id, o.id));

          await tx
            .insert(ledger)
            .values({
              userId: o.userId,
              reference: `order:${o.id}`,
              title: `Penjemputan selesai · ${total.weight.toFixed(1)} kg`,
              points: total.points,
              cash: newCash,
            })
            .onConflictDoNothing({ target: ledger.reference });

          await tx.insert(events).values({
            orderId: o.id,
            status: "Selesai",
            actorId: auth.id,
            note: `Berat sesuai estimasi (${total.weight.toFixed(1)} kg). Pesanan selesai & SampWallet dikreditkan.`,
          });
          await tx.insert(notifications).values({
            userId: o.userId,
            orderId: o.id,
            sender: "sistem",
            title: "Penjemputan selesai & saldo dikreditkan",
            message: `SP-${o.id.slice(0, 8)} selesai (${total.weight.toFixed(1)} kg). ${money(newCash)} & +${total.points} poin masuk SampWallet.`,
          });
          if (o.courierId) {
            const [cRow] = await tx
              .select({ userId: couriers.userId })
              .from(couriers)
              .where(eq(couriers.id, o.courierId))
              .limit(1);
            if (cRow?.userId) {
              await tx.insert(notifications).values({
                userId: cRow.userId,
                orderId: o.id,
                sender: "sistem",
                title: "Penjemputan selesai · Upah Kurir dicatat",
                message: `SP-${o.id.slice(0, 8)} selesai! Biaya kurir ${money(o.courierFee ?? 6000)} ditambahkan ke pendapatan Anda.`,
              });
            }
          }
        }
      });
    } else if (b.action === "confirmNewPrice") {
      const orderId = z.string().uuid().parse(b.orderId);
      await db.transaction(async (tx) => {
        const [o] = await tx
          .select()
          .from(orders)
          .where(and(eq(orders.id, orderId), eq(orders.userId, auth.id)))
          .limit(1);
        if (!o) throw Error("Pesanan tidak ditemukan.");
        if (o.weighingStatus !== "pending_customer") {
          throw Error("Pesanan tidak sedang menunggu konfirmasi harga.");
        }

        const updated = await tx
          .update(orders)
          .set({
            status: "Selesai",
            weighingStatus: "verified",
            actualWeight: o.proposedWeight,
            actualCash: o.proposedCash,
            actualPoints: o.proposedPoints,
          })
          .where(and(eq(orders.id, o.id), eq(orders.weighingStatus, "pending_customer")))
          .returning({ id: orders.id });

        if (updated.length === 0) {
          throw Error("Konfirmasi harga sudah diproses.");
        }

        await tx
          .insert(ledger)
          .values({
            userId: o.userId,
            reference: `order:${o.id}`,
            title: `Penjemputan selesai · ${o.proposedWeight.toFixed(1)} kg`,
            points: o.proposedPoints,
            cash: o.proposedCash,
          })
          .onConflictDoNothing({ target: ledger.reference });

        await tx.insert(events).values({
          orderId: o.id,
          status: "Selesai",
          actorId: auth.id,
          note: `Pelanggan menyetujui harga baru (${money(o.proposedCash)} / ${o.proposedWeight.toFixed(1)} kg). SampWallet dikreditkan.`,
        });

        await tx.insert(notifications).values({
          userId: o.userId,
          orderId: o.id,
          sender: "sistem",
          title: "Harga baru disetujui · SampWallet dikreditkan",
          message: `SP-${o.id.slice(0, 8)} selesai! ${money(o.proposedCash)} & +${o.proposedPoints} SampPoints masuk ke SampWallet.`,
        });

        if (o.courierId) {
          const [cRow] = await tx
            .select({ userId: couriers.userId })
            .from(couriers)
            .where(eq(couriers.id, o.courierId))
            .limit(1);
          if (cRow?.userId) {
            await tx.insert(notifications).values({
              userId: cRow.userId,
              orderId: o.id,
              sender: "sistem",
              title: "Pelanggan setuju harga baru · Upah dicatat",
              message: `SP-${o.id.slice(0, 8)} selesai! Biaya kurir ${money(o.courierFee ?? 6000)} ditambahkan ke pendapatan Anda.`,
            });
          }
        }

        const ops = await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.role, "operator"));
        for (const op of ops) {
          await tx.insert(notifications).values({
            userId: op.id,
            orderId: o.id,
            sender: "sistem",
            title: "Pelanggan menyetujui harga timbangan",
            message: `SP-${o.id.slice(0, 8)} selesai dengan nilai akhir ${money(o.proposedCash)}.`,
          });
        }
      });
    } else if (b.action === "operate") {
      if (auth.role !== "operator" && auth.role !== "courier") {
        return json({ error: "Akses khusus petugas." }, 403);
      }
      if (auth.role === "courier") {
        const mc = await getActiveCourierForUser(db, auth.id);
        if (!mc || !mc.isActive) {
          return json(
            {
              error:
                "Akun Kurir Dinonaktifkan oleh Admin — Anda tidak dapat memproses penjemputan.",
            },
            403,
          );
        }
      }
      const orderId = z.string().uuid().parse(b.orderId);
      const [o] = await db
        .select()
        .from(orders)
        .where(eq(orders.id, orderId))
        .limit(1);
      if (!o) throw Error("Pesanan tidak ditemukan.");
      if (["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status)) {
        throw Error("Pesanan sudah berakhir.");
      }

      const next = z.string().parse(b.status);
      const currentIdx = stages.indexOf(o.status);
      const targetIdx = stages.indexOf(next);
      if (targetIdx <= currentIdx || targetIdx === -1) {
        throw Error("Urutan status tidak valid.");
      }

      if (next === "Selesai") {
        if (auth.role !== "operator") {
          return json({ error: "Pengesahan timbang khusus Admin." }, 403);
        }
        const measured = z
          .array(
            z.object({
              materialId: z.string().min(1),
              weight: z.number().min(0).max(100),
            }),
          )
          .min(1)
          .max(6)
          .parse(b.items);

        const quoted = await db
          .select()
          .from(orderItems)
          .where(eq(orderItems.orderId, o.id));

        if (
          measured.length !== quoted.length ||
          new Set(measured.map((i) => i.materialId)).size !== measured.length ||
          measured.some(
            (i) => !quoted.find((q) => q.materialId === i.materialId),
          )
        ) {
          throw Error("Hasil penimbangan harus sesuai jenis sampah pesanan.");
        }

        const total = measured.reduce(
          (a, i) => {
            const q = quoted.find((item) => item.materialId === i.materialId)!;
            return {
              weight: a.weight + i.weight,
              cash: a.cash + i.weight * q.priceSnapshot,
              points: a.points + Math.floor(i.weight * q.pointsSnapshot),
            };
          },
          { weight: 0, cash: 0, points: 0 },
        );
        const cash =
          total.weight > 0 ? Math.max(0, Math.round(total.cash) - o.fee) : 0;

        await db.transaction(async (tx) => {
          const updated = await tx
            .update(orders)
            .set({
              status: "Selesai",
              actualWeight: total.weight,
              actualCash: cash,
              actualPoints: total.points,
            })
            .where(and(eq(orders.id, o.id), eq(orders.status, o.status)))
            .returning({ id: orders.id });

          if (updated.length === 0) {
            throw Error("Pesanan sudah diproses oleh petugas lain.");
          }

          await tx
            .insert(ledger)
            .values({
              userId: o.userId,
              reference: `settlement:${o.id}`,
              title: `Penjemputan ${o.id.slice(0, 8)}`,
              points: total.points,
              cash,
            })
            .onConflictDoNothing();

          for (const item of measured) {
            await tx
              .update(orderItems)
              .set({ actualWeight: item.weight })
              .where(
                and(
                  eq(orderItems.orderId, o.id),
                  eq(orderItems.materialId, item.materialId),
                ),
              );
          }

          await tx.insert(events).values({
            orderId: o.id,
            status: next,
            actorId: auth.id,
          });

          await tx.insert(notifications).values({
            userId: o.userId,
            orderId: o.id,
            sender: "driver",
            title: "Penjemputan selesai & saldo masuk",
            message: `Berat terverifikasi ${total.weight.toFixed(1)} kg. Saldo Rp ${cash.toLocaleString("id-ID")} & +${total.points} SampPoints telah ditambahkan.`,
          });
        });
      } else {
        await db.transaction(async (tx) => {
          const updated = await tx
            .update(orders)
            .set({ status: next })
            .where(and(eq(orders.id, o.id), eq(orders.status, o.status)))
            .returning({ id: orders.id });

          if (updated.length === 0) {
            throw Error("Status pesanan sudah berubah.");
          }

          await tx.insert(events).values({
            orderId: o.id,
            status: next,
            actorId: auth.id,
          });

          const statusMsgs: Record<string, string> = {
            Dikonfirmasi: "Petugas telah mengonfirmasi jadwal penjemputanmu.",
            "Menuju lokasi":
              "Driver sedang dalam perjalanan menuju titik jemputmu.",
            Penimbangan:
              "Driver sudah tiba dan sedang melakukan penimbangan sampah.",
          };

          await tx.insert(notifications).values({
            userId: o.userId,
            orderId: o.id,
            sender: "driver",
            title: `Status pesanan: ${next}`,
            message: statusMsgs[next] || `Pesanan diperbarui ke tahap ${next}.`,
          });
        });
      }
    } else if (b.action === "readNotifications") {
      if (b.notificationId) {
        const nid = z.string().uuid().parse(b.notificationId);
        await db
          .update(notifications)
          .set({ isRead: true })
          .where(
            and(eq(notifications.id, nid), eq(notifications.userId, auth.id)),
          );
      } else {
        await db
          .update(notifications)
          .set({ isRead: true })
          .where(eq(notifications.userId, auth.id));
      }
    } else if (b.action === "sendMessage") {
      if (auth.role !== "operator") {
        return json({ error: "Akses khusus operator/driver." }, 403);
      }
      const p = z
        .object({
          orderId: z.string().uuid(),
          message: z
            .string()
            .trim()
            .min(3, "Pesan minimal 3 karakter.")
            .max(500),
        })
        .parse(b);
      const [o] = await db
        .select({ id: orders.id, userId: orders.userId })
        .from(orders)
        .where(eq(orders.id, p.orderId))
        .limit(1);
      if (!o) return json({ error: "Pesanan tidak ditemukan." }, 404);
      await db.insert(notifications).values({
        userId: o.userId,
        orderId: o.id,
        sender: "driver",
        title: `Pesan dari Driver (${auth.name || "Petugas SampPick"})`,
        message: p.message,
      });
    } else if (b.action === "ewalletRedeem") {
      const p = z
        .object({
          kind: z.enum(["redeem_points", "withdraw_cash"]),
          provider: z.enum(["GoPay", "OVO", "DANA", "ShopeePay"]),
          phoneNumber: z
            .string()
            .trim()
            .regex(/^(\+62|0)[0-9]{8,13}$/, "Nomor E-Wallet tidak valid."),
          amount: z.number().int().positive(),
        })
        .parse(b);

      await db.transaction(async (tx) => {
        const rows = await tx
          .select({ points: ledger.points, cash: ledger.cash })
          .from(ledger)
          .where(eq(ledger.userId, auth.id));
        const currentPoints = rows.reduce((a, r) => a + r.points, 0);
        const currentCash = rows.reduce((a, r) => a + r.cash, 0);
        const ref = `ewallet:${crypto.randomUUID()}`;

        if (p.kind === "redeem_points") {
          if (p.amount < 50) throw Error("Penukaran minimal 50 SampPoints.");
          if (p.amount > currentPoints)
            throw Error("SampPoints tidak mencukupi.");
          const idr = p.amount * 100;

          await tx.insert(ledger).values({
            userId: auth.id,
            reference: ref,
            title: `Tukar ${p.amount} SampPoints ke ${p.provider} (Beta)`,
            points: -p.amount,
            cash: 0,
          });
          await tx.insert(ewalletTransactions).values({
            userId: auth.id,
            provider: p.provider,
            phoneNumber: p.phoneNumber,
            kind: "redeem_points",
            pointsUsed: p.amount,
            amountIdr: idr,
            status: "Berhasil (Beta)",
            reference: ref,
          });
          await tx.insert(notifications).values({
            userId: auth.id,
            sender: "sistem",
            title: `Penukaran ${p.provider} Berhasil (Beta)`,
            message: `${p.amount} SampPoints ditukar menjadi Rp ${idr.toLocaleString("id-ID")} ke ${p.provider} (${p.phoneNumber}).`,
          });
        } else {
          if (p.amount < 10000)
            throw Error("Penarikan saldo minimal Rp 10.000.");
          if (p.amount > currentCash)
            throw Error("Saldo tunai tidak mencukupi.");

          await tx.insert(ledger).values({
            userId: auth.id,
            reference: ref,
            title: `Tarik saldo ke ${p.provider} (Beta)`,
            points: 0,
            cash: -p.amount,
          });
          await tx.insert(ewalletTransactions).values({
            userId: auth.id,
            provider: p.provider,
            phoneNumber: p.phoneNumber,
            kind: "withdraw_cash",
            pointsUsed: 0,
            amountIdr: p.amount,
            status: "Berhasil (Beta)",
            reference: ref,
          });
          await tx.insert(notifications).values({
            userId: auth.id,
            sender: "sistem",
            title: `Pencairan ${p.provider} Berhasil (Beta)`,
            message: `Saldo Rp ${p.amount.toLocaleString("id-ID")} dikirim ke ${p.provider} (${p.phoneNumber}) dalam mode uji coba.`,
          });
        }
      });
    } else {
      throw Error("Tindakan tidak tersedia.");
    }

    return json({ ...(await snapshot(c)), ...extraPayload });
  } catch (e: unknown) {
    const err = e as { code?: string; message?: string };
    if (e instanceof z.ZodError) {
      return json(
        {
          error:
            "Periksa isian. Nama, telepon, alamat, tanggal, dan berat harus valid.",
        },
        400,
      );
    }
    if (err?.code === "23505" || /unique|constraint/i.test(err?.message || "")) {
      return json(
        {
          error:
            "Tindakan sudah tercatat. Muat ulang untuk melihat data terbaru.",
        },
        409,
      );
    }
    if (/DATABASE_URL|ECONNREFUSED|connection/i.test(err?.message || "")) {
      return json(
        { error: "Layanan data belum tersedia. Silakan coba kembali." },
        503,
      );
    }
    return json(
      { error: err?.message || "Permintaan gagal. Silakan coba kembali." },
      400,
    );
  }
}
