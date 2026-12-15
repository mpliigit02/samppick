"use client";

import { useEffect, useMemo, useState } from "react";
import { Lock, MessageSquare, Send, ShieldCheck, Truck, User } from "lucide-react";

const shortTime = (s: string) =>
  new Date(s).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });

export type PrivateChatMessage = {
  id: string;
  threadKey: string;
  orderId: string | null;
  senderId: string;
  senderRole: "customer" | "courier" | "operator";
  recipientId: string;
  recipientRole: "customer" | "courier" | "operator";
  message: string;
  createdAt: string;
};

export function RoleChatPanel({
  role,
  currentUserId,
  privateChats,
  orders,
  customers = [],
  couriers = [],
  busy,
  action,
  initialOrderId,
}: {
  role: "customer" | "courier" | "operator";
  currentUserId: string;
  privateChats: PrivateChatMessage[];
  orders: any[];
  customers?: any[];
  couriers?: any[];
  busy: boolean;
  action: (body: any, success: string) => Promise<boolean>;
  initialOrderId?: string;
}) {
  const [roomTab, setRoomTab] = useState<"admin" | "peer">(
    initialOrderId ? "peer" : "admin",
  );
  const [adminCategory, setAdminCategory] = useState<"customer" | "courier">(
    "customer",
  );
  const [selectedOrderId, setSelectedOrderId] = useState(initialOrderId || "");
  const [selectedUserId, setSelectedUserId] = useState("");
  const [message, setMessage] = useState("");

  const assignedCustomerOrders = useMemo(
    () =>
      role === "customer"
        ? orders.filter((o) => Boolean(o.courier?.userId))
        : orders,
    [orders, role],
  );

  useEffect(() => {
    if (initialOrderId) {
      setRoomTab("peer");
      setSelectedOrderId(initialOrderId);
    }
  }, [initialOrderId]);

  useEffect(() => {
    if (role !== "operator" && !selectedOrderId && assignedCustomerOrders.length > 0) {
      setSelectedOrderId(assignedCustomerOrders[0].id);
    }
  }, [assignedCustomerOrders, role, selectedOrderId]);

  const linkedCouriers = useMemo(
    () => couriers.filter((c) => Boolean(c.userId)),
    [couriers],
  );

  useEffect(() => {
    if (role !== "operator") return;
    if (adminCategory === "customer") {
      if (!customers.some((c) => c.id === selectedUserId)) {
        setSelectedUserId(customers[0]?.id || "");
      }
    } else {
      if (!linkedCouriers.some((c) => c.userId === selectedUserId)) {
        setSelectedUserId(linkedCouriers[0]?.userId || "");
      }
    }
  }, [role, adminCategory, customers, linkedCouriers, selectedUserId]);

  const activeOrder = useMemo(
    () =>
      assignedCustomerOrders.find((o) => o.id === selectedOrderId) ||
      assignedCustomerOrders[0] ||
      null,
    [assignedCustomerOrders, selectedOrderId],
  );

  const activeThreadKey = useMemo(() => {
    if (!currentUserId) return "";
    if (role === "operator") {
      return selectedUserId ? `direct:operator:${selectedUserId}` : "";
    }
    if (roomTab === "admin") {
      return `direct:operator:${currentUserId}`;
    }
    if (!activeOrder) return "";
    const peerId =
      role === "customer" ? activeOrder.courier?.userId : activeOrder.userId;
    if (!peerId) return "";
    const pair = [currentUserId, peerId].sort().join(":");
    return `order:${activeOrder.id}:pair:${pair}`;
  }, [role, currentUserId, roomTab, activeOrder, selectedUserId]);

  const activeMessages = useMemo(() => {
    if (!activeThreadKey) return [];
    return privateChats.filter((m) => m.threadKey === activeThreadKey);
  }, [privateChats, activeThreadKey]);

  const activeHeader = useMemo(() => {
    if (role === "operator") {
      if (adminCategory === "customer") {
        const cust = customers.find((c) => c.id === selectedUserId);
        return cust
          ? {
              title: `Chat Privat: ${cust.name || cust.email}`,
              subtitle: `Pelanggan · ${cust.email}`,
            }
          : null;
      }
      const cour = linkedCouriers.find((c) => c.userId === selectedUserId);
      return cour
        ? {
            title: `Chat Privat: ${cour.name}`,
            subtitle: `Kurir (${cour.zone}) · ${cour.email || cour.phone}`,
          }
        : null;
    }

    if (roomTab === "admin") {
      return {
        title: "Chat Privat dengan Admin / Owner",
        subtitle: "Percakapan langsung & privat hanya antara Anda dan Admin/Owner.",
      };
    }

    if (!activeOrder) return null;
    if (role === "customer") {
      return {
        title: `Chat Privat dengan Kurir ${activeOrder.courier?.name || ""}`,
        subtitle: `Pesanan SP-${activeOrder.id.slice(0, 8)} · ${activeOrder.officialDate || activeOrder.date}`,
      };
    }
    return {
      title: `Chat Privat dengan ${activeOrder.customer?.name || "Pelanggan"}`,
      subtitle: `Tugas SP-${activeOrder.id.slice(0, 8)} · ${activeOrder.address}`,
    };
  }, [
    role,
    roomTab,
    adminCategory,
    selectedUserId,
    customers,
    linkedCouriers,
    activeOrder,
  ]);

  const canSend =
    Boolean(activeThreadKey) &&
    (role === "operator"
      ? Boolean(selectedUserId)
      : roomTab === "admin" || Boolean(activeOrder));

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        {role === "operator" ? (
          <>
            <button
              type="button"
              className={"button " + (adminCategory === "customer" ? "primary" : "outline")}
              onClick={() => setAdminCategory("customer")}
            >
              <User size={15} /> Pesan dari Customer ({customers.length})
            </button>
            <button
              type="button"
              className={"button " + (adminCategory === "courier" ? "primary" : "outline")}
              onClick={() => setAdminCategory("courier")}
            >
              <Truck size={15} /> Pesan dari Kurir ({linkedCouriers.length})
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className={"button " + (roomTab === "admin" ? "primary" : "outline")}
              onClick={() => setRoomTab("admin")}
            >
              <ShieldCheck size={15} /> Chat dengan Admin / Owner
            </button>
            <button
              type="button"
              className={"button " + (roomTab === "peer" ? "primary" : "outline")}
              onClick={() => setRoomTab("peer")}
            >
              {role === "customer" ? <Truck size={15} /> : <User size={15} />}
              {role === "customer"
                ? ` Chat dengan Kurir (${assignedCustomerOrders.length})`
                : ` Chat Customer (${assignedCustomerOrders.length})`}
            </button>
          </>
        )}
      </div>

      <div className="admin-two-col" style={{ alignItems: "start" }}>
        <section className="panel">
          <div className="section-heading">
            <div>
              <h2>
                {role === "operator"
                  ? adminCategory === "customer"
                    ? "Daftar Akun Customer"
                    : "Daftar Akun Kurir"
                  : roomTab === "admin"
                    ? "Ruang Privat Admin"
                    : role === "customer"
                      ? "Kurir per Pesanan Aktif"
                      : "Daftar Customer Tugas"}
              </h2>
              <p className="small-text">
                <Lock size={12} style={{ display: "inline", marginRight: 4 }} />
                Room terisolasi 1-on-1 per akun.
              </p>
            </div>
          </div>

          {role === "operator" ? (
            <div
              className="admin-priority-list"
              style={{ maxHeight: 420, overflowY: "auto" }}
            >
              {adminCategory === "customer" ? (
                customers.length === 0 ? (
                  <p className="muted">Belum ada akun customer terdaftar.</p>
                ) : (
                  customers.map((c) => {
                    const tKey = `direct:operator:${c.id}`;
                    const msgs = privateChats.filter((m) => m.threadKey === tKey);
                    const last = msgs[msgs.length - 1];
                    const selected = selectedUserId === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        className="admin-priority-row"
                        style={{
                          width: "100%",
                          textAlign: "left",
                          cursor: "pointer",
                          border: selected
                            ? "1.5px solid #2c7351"
                            : "1px solid rgba(120,131,124,0.18)",
                          background: selected
                            ? "rgba(44, 115, 81, 0.08)"
                            : undefined,
                        }}
                        onClick={() => setSelectedUserId(c.id)}
                      >
                        <div>
                          <b>{c.name || c.email}</b>
                          <small>{c.email}</small>
                          <small style={{ display: "block", marginTop: 2 }}>
                            {last ? last.message : "Belum ada percakapan"}
                          </small>
                        </div>
                        {msgs.length > 0 && (
                          <span className="tag green">{msgs.length}</span>
                        )}
                      </button>
                    );
                  })
                )
              ) : linkedCouriers.length === 0 ? (
                <p className="muted">Belum ada akun kurir terhubung.</p>
              ) : (
                linkedCouriers.map((c) => {
                  const tKey = `direct:operator:${c.userId}`;
                  const msgs = privateChats.filter((m) => m.threadKey === tKey);
                  const last = msgs[msgs.length - 1];
                  const selected = selectedUserId === c.userId;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className="admin-priority-row"
                      style={{
                        width: "100%",
                        textAlign: "left",
                        cursor: "pointer",
                        border: selected
                          ? "1.5px solid #2c7351"
                          : "1px solid rgba(120,131,124,0.18)",
                        background: selected
                          ? "rgba(44, 115, 81, 0.08)"
                          : undefined,
                      }}
                      onClick={() => setSelectedUserId(c.userId)}
                    >
                      <div>
                        <b>
                          {c.name} {!c.isActive && "(Nonaktif)"}
                        </b>
                        <small>
                          {c.zone} · {c.email || c.phone}
                        </small>
                        <small style={{ display: "block", marginTop: 2 }}>
                          {last ? last.message : "Belum ada percakapan"}
                        </small>
                      </div>
                      {msgs.length > 0 && (
                        <span className="tag green">{msgs.length}</span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          ) : roomTab === "admin" ? (
            <div
              className="admin-priority-row"
              style={{
                border: "1.5px solid #2c7351",
                background: "rgba(44, 115, 81, 0.08)",
              }}
            >
              <div>
                <b>Admin / Owner SampPick</b>
                <small>
                  Saluran privat langsung antara akun Anda dan pengelola SampPick.
                </small>
              </div>
              <span className="tag green">{activeMessages.length}</span>
            </div>
          ) : assignedCustomerOrders.length === 0 ? (
            <p className="muted">
              {role === "customer"
                ? "Belum ada pesanan yang ditugaskan ke kurir."
                : "Belum ada tugas penjemputan dari pelanggan."}
            </p>
          ) : (
            <div
              className="admin-priority-list"
              style={{ maxHeight: 420, overflowY: "auto" }}
            >
              {assignedCustomerOrders.map((o) => {
                const peerId =
                  role === "customer" ? o.courier?.userId : o.userId;
                const pair = [currentUserId, peerId].sort().join(":");
                const tKey = `order:${o.id}:pair:${pair}`;
                const msgs = privateChats.filter((m) => m.threadKey === tKey);
                const last = msgs[msgs.length - 1];
                const selected = activeOrder?.id === o.id;
                return (
                  <button
                    key={o.id}
                    type="button"
                    className="admin-priority-row"
                    style={{
                      width: "100%",
                      textAlign: "left",
                      cursor: "pointer",
                      border: selected
                        ? "1.5px solid #2c7351"
                        : "1px solid rgba(120,131,124,0.18)",
                      background: selected
                        ? "rgba(44, 115, 81, 0.08)"
                        : undefined,
                    }}
                    onClick={() => setSelectedOrderId(o.id)}
                  >
                    <div>
                      <b>
                        {role === "customer"
                          ? `Kurir: ${o.courier?.name}`
                          : o.customer?.name || "Pelanggan"}
                      </b>
                      <small>
                        SP-{o.id.slice(0, 8)} · {o.status}
                      </small>
                      <small style={{ display: "block", marginTop: 2 }}>
                        {last ? last.message : "Belum ada pesan"}
                      </small>
                    </div>
                    {msgs.length > 0 && (
                      <span className="tag green">{msgs.length}</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="panel">
          {!activeHeader ? (
            <div className="empty compact">
              <MessageSquare size={28} />
              <h3>Pilih kontak di sebelah kiri</h3>
              <p>Hanya percakapan privat 1-lawan-1 yang ditampilkan di sini.</p>
            </div>
          ) : (
            <>
              <div className="section-heading">
                <div>
                  <h2>{activeHeader.title}</h2>
                  <p>{activeHeader.subtitle}</p>
                </div>
                <span className="tag green">Privat 1-on-1</span>
              </div>

              <div
                className="transactions"
                style={{
                  maxHeight: 300,
                  overflowY: "auto",
                  padding: 12,
                  borderRadius: 12,
                  background: "rgba(243, 246, 240, 0.6)",
                  marginBottom: 12,
                }}
              >
                {activeMessages.length === 0 ? (
                  <p
                    className="muted"
                    style={{ textAlign: "center", padding: 16 }}
                  >
                    Belum ada pesan di ruang privat ini. Mulai percakapan di bawah.
                  </p>
                ) : (
                  activeMessages.map((m) => {
                    const isMine = m.senderId === currentUserId;
                    const senderTag = isMine
                      ? "Anda"
                      : m.senderRole === "operator"
                        ? "Admin/Owner"
                        : m.senderRole === "courier"
                          ? "Kurir"
                          : "Pelanggan";
                    return (
                      <div
                        className="transaction"
                        key={m.id}
                        style={{
                          background: isMine
                            ? "rgba(44, 115, 81, 0.1)"
                            : "#ffffff",
                          padding: "8px 10px",
                          borderRadius: 10,
                        }}
                      >
                        <span className="transaction-icon">
                          <MessageSquare size={15} />
                        </span>
                        <div>
                          <b>
                            {senderTag}: {m.message}
                          </b>
                          <small>{shortTime(m.createdAt)}</small>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {canSend && (
                <form
                  style={{ display: "grid", gap: 10 }}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!message.trim()) return;
                    const payload =
                      role === "operator"
                        ? {
                            action: "sendPrivateChat",
                            targetRole: adminCategory,
                            recipientUserId: selectedUserId,
                            message: message.trim(),
                          }
                        : roomTab === "admin"
                          ? {
                              action: "sendPrivateChat",
                              targetRole: "operator",
                              message: message.trim(),
                            }
                          : {
                              action: "sendPrivateChat",
                              targetRole:
                                role === "customer" ? "courier" : "customer",
                              orderId: activeOrder.id,
                              message: message.trim(),
                            };
                    const ok = await action(payload, "Pesan privat terkirim.");
                    if (ok) setMessage("");
                  }}
                >
                  <input
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tulis pesan privat 1-on-1…"
                    required
                  />
                  <button className="button primary" disabled={busy}>
                    <Send size={15} /> Kirim Pesan Privat
                  </button>
                </form>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
