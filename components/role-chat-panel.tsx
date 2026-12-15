"use client";

import { useEffect, useMemo, useState } from "react";
import { MessageSquare, Send } from "lucide-react";

const shortTime = (s: string) =>
  new Date(s).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });

export function RoleChatPanel({
  role,
  orders,
  busy,
  action,
  initialOrderId,
}: {
  role: "customer" | "courier" | "operator";
  orders: any[];
  busy: boolean;
  action: (body: any, success: string) => Promise<boolean>;
  initialOrderId?: string;
}) {
  const [selectedOrderId, setSelectedOrderId] = useState(
    initialOrderId || orders[0]?.id || "",
  );
  const [target, setTarget] = useState<"customer" | "courier" | "operator">(
    role === "customer"
      ? "operator"
      : role === "courier"
        ? "customer"
        : "customer",
  );
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (initialOrderId) {
      setSelectedOrderId(initialOrderId);
    }
  }, [initialOrderId]);

  useEffect(() => {
    if (!selectedOrderId && orders.length > 0) {
      setSelectedOrderId(orders[0].id);
    }
  }, [orders, selectedOrderId]);

  const activeOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) || orders[0] || null,
    [orders, selectedOrderId],
  );

  const chatEvents = useMemo(() => {
    if (!activeOrder) return [];
    return (activeOrder.events || []).filter((e: any) =>
      String(e.note || "").startsWith("[CHAT:"),
    );
  }, [activeOrder]);

  useEffect(() => {
    if (!activeOrder) return;
    if (role === "customer" && target === "courier" && !activeOrder.courierId) {
      setTarget("operator");
    }
    if (role === "operator" && target === "courier" && !activeOrder.courierId) {
      setTarget("customer");
    }
  }, [activeOrder, role, target]);

  if (orders.length === 0) {
    return (
      <div className="panel">
        <div className="empty compact">
          <MessageSquare size={28} />
          <h3>Belum ada percakapan pesanan</h3>
          <p>Percakapan dua arah akan muncul setelah ada pesanan penjemputan.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-two-col" style={{ alignItems: "start" }}>
      <section className="panel">
        <div className="section-heading">
          <div>
            <h2>Daftar Thread Pesanan</h2>
            <p>Pilih pesanan untuk membuka chat dua arah.</p>
          </div>
        </div>
        <div className="admin-priority-list" style={{ maxHeight: 420, overflowY: "auto" }}>
          {orders.map((o) => {
            const chats = (o.events || []).filter((e: any) =>
              String(e.note || "").startsWith("[CHAT:"),
            );
            const lastChat = chats[chats.length - 1];
            const isSelected = activeOrder?.id === o.id;
            return (
              <button
                key={o.id}
                type="button"
                className="admin-priority-row"
                style={{
                  width: "100%",
                  textAlign: "left",
                  cursor: "pointer",
                  border: isSelected
                    ? "1.5px solid #2c7351"
                    : "1px solid rgba(120,131,124,0.18)",
                  background: isSelected ? "rgba(44, 115, 81, 0.08)" : undefined,
                }}
                onClick={() => setSelectedOrderId(o.id)}
              >
                <div>
                  <b>
                    SP-{o.id.slice(0, 8)} · {o.status}
                  </b>
                  <small>
                    {o.customer?.name || "Pelanggan"}
                    {o.courier?.name ? ` · Kurir: ${o.courier.name}` : ""}
                  </small>
                  <small style={{ display: "block", marginTop: 2 }}>
                    {lastChat
                      ? String(lastChat.note).replace(/^\[CHAT:[^\]]+\]\s*/, "")
                      : "Belum ada pesan"}
                  </small>
                </div>
                {chats.length > 0 && <span className="tag green">{chats.length}</span>}
              </button>
            );
          })}
        </div>
      </section>

      <section className="panel">
        {activeOrder && (
          <>
            <div className="section-heading">
              <div>
                <h2>Chat SP-{activeOrder.id.slice(0, 8)}</h2>
                <p>
                  {activeOrder.officialDate || activeOrder.date} (
                  {activeOrder.officialSlot || activeOrder.slot}) ·{" "}
                  {activeOrder.address}
                </p>
              </div>
              <span className="tag green">{activeOrder.status}</span>
            </div>

            <div
              className="transactions"
              style={{
                maxHeight: 280,
                overflowY: "auto",
                padding: 10,
                borderRadius: 12,
                background: "rgba(243, 246, 240, 0.6)",
                marginBottom: 12,
              }}
            >
              {chatEvents.length === 0 ? (
                <p className="muted" style={{ textAlign: "center", padding: 16 }}>
                  Belum ada pesan pada pesanan ini. Mulai percakapan di bawah.
                </p>
              ) : (
                chatEvents.map((e: any) => (
                  <div className="transaction" key={e.id}>
                    <span className="transaction-icon">
                      <MessageSquare size={15} />
                    </span>
                    <div>
                      <b>{String(e.note).replace(/^\[CHAT:[^\]]+\]\s*/, "")}</b>
                      <small>{shortTime(e.createdAt)}</small>
                    </div>
                  </div>
                ))
              )}
            </div>

            <form
              style={{ display: "grid", gap: 10 }}
              onSubmit={async (e) => {
                e.preventDefault();
                if (!message.trim()) return;
                const ok = await action(
                  {
                    action: "sendOrderChat",
                    orderId: activeOrder.id,
                    target,
                    message: message.trim(),
                  },
                  "Pesan terkirim.",
                );
                if (ok) setMessage("");
              }}
            >
              <div className="two-fields">
                <label className="field">
                  Kirim ke
                  <select
                    value={target}
                    onChange={(e) =>
                      setTarget(
                        e.target.value as "customer" | "courier" | "operator",
                      )
                    }
                  >
                    {role !== "operator" && (
                      <option value="operator">Admin / Owner</option>
                    )}
                    {role !== "customer" && (
                      <option value="customer">
                        Pelanggan ({activeOrder.customer?.name || "Warga"})
                      </option>
                    )}
                    {role !== "courier" && activeOrder.courierId && (
                      <option value="courier">
                        Kurir ({activeOrder.courier?.name || "Petugas"})
                      </option>
                    )}
                  </select>
                </label>
                <label className="field">
                  Pesan
                  <input
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tulis pesan dua arah…"
                    required
                  />
                </label>
              </div>
              <button className="button primary" disabled={busy}>
                <Send size={15} /> Kirim Pesan
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
