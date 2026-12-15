"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  Archive,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  HelpCircle,
  KeyRound,
  Layers,
  MapPin,
  MessageSquare,
  PackageCheck,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Truck,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { materials as domainMaterials, stages, zones } from "@/lib/domain";
import { RoleChatPanel } from "@/components/role-chat-panel";

const SLOTS = [
  "08.00–10.00",
  "10.00–12.00",
  "13.00–15.00",
  "15.00–17.00",
];

const money = (n: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);

const shortDate = (s: string) =>
  new Date(s).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });

type AdminTab =
  | "summary"
  | "orders"
  | "couriers"
  | "users"
  | "chat"
  | "catalog"
  | "tickets"
  | "reports";

function hasPendingCourierChange(o: any): boolean {
  const evs: any[] = o?.events || [];
  let lastReq = -1;
  let lastResolved = -1;
  evs.forEach((e, idx) => {
    const note = String(e.note || "");
    if (note.includes("[REQ_GANTI_KURIR]")) lastReq = idx;
    if (note.includes("[ACC_GANTI_KURIR]") || note.includes("[TOLAK_GANTI_KURIR]")) {
      lastResolved = idx;
    }
  });
  return lastReq > lastResolved && !["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status);
}

function hasPendingProposal(o: any): boolean {
  return (o?.proposals || []).some((p: any) => p.status === "Menunggu");
}

export function AdminWorkspace({
  data,
  busy,
  action,
  onRefresh,
}: {
  data: any;
  busy: boolean;
  action: (body: any, success: string) => Promise<boolean>;
  onRefresh: () => Promise<void>;
}) {
  const [tab, setTab] = useState<AdminTab>("summary");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("Semua");
  const [zoneFilter, setZoneFilter] = useState("Semua");
  const [courierFilter, setCourierFilter] = useState("Semua");
  const [dateFilter, setDateFilter] = useState("");
  const [detailOrderId, setDetailOrderId] = useState<string | null>(null);
  const [detailCourierId, setDetailCourierId] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState("");
  const [orderSegment, setOrderSegment] = useState<
    "Semua" | "Belum ACC" | "ACC Tanpa Kurir" | "Sudah Ada Kurir" | "Permintaan Kurir" | "Selesai"
  >("Semua");
  const [assignReason, setAssignReason] = useState("");
  const [assignCourierId, setAssignCourierId] = useState("");
  const [assignDate, setAssignDate] = useState("");
  const [assignSlot, setAssignSlot] = useState(SLOTS[0]);
  const [proposalDate, setProposalDate] = useState("");
  const [proposalSlot, setProposalSlot] = useState(SLOTS[0]);
  const [proposalReason, setProposalReason] = useState("");
  const [pinNote, setPinNote] = useState("");
  const [failReason, setFailReason] = useState("");
  const [internalNote, setInternalNote] = useState("");
  const [accCourierId, setAccCourierId] = useState("");
  const [accReason, setAccReason] = useState("");
  const [chatTarget, setChatTarget] = useState<"customer" | "courier">("customer");
  const [chatMsg, setChatMsg] = useState("");
  const [resetPwdInput, setResetPwdInput] = useState("");
  const [report, setReport] = useState<any>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [repFrom, setRepFrom] = useState("");
  const [repTo, setRepTo] = useState("");
  const [repZone, setRepZone] = useState("Semua");
  const [repCourier, setRepCourier] = useState("Semua");
  const [repMaterial, setRepMaterial] = useState("Semua");

  const queue: any[] = data.operatorQueue || [];
  const couriers: any[] = data.couriers || [];
  const operatorUsers: any[] = data.operatorUsers || [];
  const adminMaterials: any[] = data.adminMaterials || [];
  const tickets: any[] = data.operatorTickets || [];

  const todayWib = useMemo(
    () =>
      new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(
        new Date(),
      ),
    [],
  );

  const metrics = useMemo(() => {
    const newOrders = queue.filter((o) => o.status === "Diajukan");
    const todayPickups = queue.filter(
      (o) =>
        o.date === todayWib &&
        !["Dibatalkan", "Gagal jemput"].includes(o.status),
    );
    const unassigned = queue.filter(
      (o) =>
        !o.courierId &&
        !["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status),
    );
    const openIssues = tickets.filter((t) => t.status !== "Selesai");
    const pendingWeigh = queue.filter((o) =>
      ["Sampah diambil", "Penimbangan"].includes(o.status),
    );
    const accNoCourier = queue.filter(
      (o) =>
        o.status !== "Diajukan" &&
        !o.courierId &&
        !["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status),
    );
    const withCourier = queue.filter(
      (o) =>
        Boolean(o.courierId) &&
        !["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status),
    );
    const completed = queue.filter((o) => o.status === "Selesai");
    const pendingRequests = queue.filter(
      (o) => hasPendingCourierChange(o) || hasPendingProposal(o),
    );
    const serviceRevenue = completed.reduce((sum, o) => sum + (o.fee || 0), 0);
    const totalWalletCredit = completed.reduce((sum, o) => sum + (o.actualCash || 0), 0);
    const totalCourierFee = completed.reduce(
      (sum, o) => sum + (o.courierFee ?? 6000),
      0,
    );
    const totalWeight = Number(
      completed.reduce((sum, o) => sum + (o.actualWeight || 0), 0).toFixed(1),
    );
    return {
      newOrders: newOrders.length,
      todayPickups: todayPickups.length,
      unassigned: unassigned.length,
      accNoCourier: accNoCourier.length,
      withCourier: withCourier.length,
      completedCount: completed.length,
      pendingRequests: pendingRequests.length,
      serviceRevenue,
      totalWalletCredit,
      totalCourierFee,
      totalWeight,
      openIssues: openIssues.length,
      pendingWeigh: pendingWeigh.length,
    };
  }, [queue, tickets, todayWib]);

  const businessCharts = useMemo(() => {
    const byDate = new Map<string, { label: string; pickups: number; kg: number }>();
    const sorted = [...queue].sort((a, b) =>
      String(a.date || "").localeCompare(String(b.date || "")),
    );
    for (const o of sorted) {
      if (["Dibatalkan"].includes(o.status)) continue;
      const d = o.officialDate || o.date || String(o.createdAt).slice(0, 10);
      const cur = byDate.get(d) || { label: d.slice(5), pickups: 0, kg: 0 };
      cur.pickups += 1;
      cur.kg = Number((cur.kg + (o.actualWeight || 0)).toFixed(1));
      byDate.set(d, cur);
    }
    const statusCounts = [
      {
        name: "Belum ACC",
        total: queue.filter((o) => o.status === "Diajukan").length,
      },
      {
        name: "ACC · Tanpa Kurir",
        total: queue.filter(
          (o) =>
            o.status !== "Diajukan" &&
            !o.courierId &&
            !["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status),
        ).length,
      },
      {
        name: "Ada Kurir",
        total: queue.filter(
          (o) =>
            Boolean(o.courierId) &&
            !["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status),
        ).length,
      },
      {
        name: "Selesai",
        total: queue.filter((o) => o.status === "Selesai").length,
      },
      {
        name: "Gagal/Batal",
        total: queue.filter((o) => ["Dibatalkan", "Gagal jemput"].includes(o.status)).length,
      },
    ];
    return {
      trend: Array.from(byDate.values()).slice(-10),
      statusCounts,
    };
  }, [queue]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return queue.filter((o) => {
      if (orderSegment === "Belum ACC" && o.status !== "Diajukan") return false;
      if (
        orderSegment === "ACC Tanpa Kurir" &&
        (o.status === "Diajukan" ||
          o.courierId ||
          ["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status))
      ) {
        return false;
      }
      if (
        orderSegment === "Sudah Ada Kurir" &&
        (!o.courierId || ["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status))
      ) {
        return false;
      }
      if (
        orderSegment === "Permintaan Kurir" &&
        !hasPendingCourierChange(o) &&
        !hasPendingProposal(o)
      ) {
        return false;
      }
      if (
        orderSegment === "Selesai" &&
        !["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status)
      ) {
        return false;
      }
      if (statusFilter === "Tanpa Kurir") {
        if (
          o.courierId ||
          ["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status)
        )
          return false;
      } else if (statusFilter === "Timbang Tertunda") {
        if (!["Sampah diambil", "Penimbangan"].includes(o.status)) return false;
      } else if (statusFilter !== "Semua" && o.status !== statusFilter) {
        return false;
      }
      if (zoneFilter !== "Semua" && o.zone !== zoneFilter) return false;
      if (courierFilter !== "Semua" && o.courierId !== courierFilter)
        return false;
      if (dateFilter && o.date !== dateFilter) return false;
      if (q) {
        const code = `sp-${o.id.slice(0, 8)}`.toLowerCase();
        const cust = (o.customer?.name || "").toLowerCase();
        const addr = (o.address || "").toLowerCase();
        if (!code.includes(q) && !cust.includes(q) && !addr.includes(q))
          return false;
      }
      return true;
    });
  }, [queue, orderSegment, search, statusFilter, zoneFilter, courierFilter, dateFilter]);

  const detailOrder = useMemo(
    () => queue.find((o) => o.id === detailOrderId) || null,
    [queue, detailOrderId],
  );
  const detailCourier = useMemo(
    () => couriers.find((c) => c.id === detailCourierId) || null,
    [couriers, detailCourierId],
  );
  const latestQueueRef = useRef({ queue, couriers });
  latestQueueRef.current = { queue, couriers };

  useEffect(() => {
    if (!detailOrderId) return;
    const found = latestQueueRef.current.queue.find((o) => o.id === detailOrderId);
    if (!found) return;
    setAssignCourierId(found.courierId || latestQueueRef.current.couriers[0]?.id || "");
    setAssignDate(found.officialDate || found.date);
    setAssignSlot(found.officialSlot || found.slot);
    setAssignReason("");
    setProposalDate(found.date);
    setProposalSlot(found.slot);
    setProposalReason("");
    setPinNote(found.pinCorrectionNote || "");
    setFailReason("");
    setInternalNote(found.internalNotes || "");
    setAccCourierId("");
    setAccReason("");
    setChatMsg("");
  }, [detailOrderId]);

  const loadReports = useCallback(async () => {
    setReportLoading(true);
    try {
      const params = new URLSearchParams();
      if (repFrom) params.set("from", repFrom);
      if (repTo) params.set("to", repTo);
      if (repZone !== "Semua") params.set("zone", repZone);
      if (repCourier !== "Semua") params.set("courierId", repCourier);
      if (repMaterial !== "Semua") params.set("materialId", repMaterial);
      const r = await fetch(`/api/admin/reports?${params.toString()}`);
      if (r.ok) {
        setReport(await r.json());
      }
    } finally {
      setReportLoading(false);
    }
  }, [repFrom, repTo, repZone, repCourier, repMaterial]);

  useEffect(() => {
    if (tab === "reports") {
      loadReports();
    }
  }, [tab, loadReports]);

  function openFilteredQueue(filter: string, dateVal = "") {
    setStatusFilter(filter);
    setDateFilter(dateVal);
    setTab("orders");
  }

  return (
    <div className="admin-workspace">
      <div className="admin-subnav" role="tablist" aria-label="Menu ruang kerja Admin">
        {(
          [
            ["summary", "Ringkasan & Analisis", ClipboardList],
            ["orders", "Pesanan & Jadwal", Truck],
            ["couriers", "Tim Jemput", Users],
            ["users", "Daftar Pengguna", UserCheck],
            ["chat", "Chat / Pesan", MessageSquare],
            ["catalog", "Katalog & Tarif", Layers],
            ["tickets", "Bantuan", HelpCircle],
            ["reports", "Laporan", BarChart3],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={"admin-tab " + (tab === id ? "active" : "")}
            onClick={() => setTab(id)}
          >
            <Icon size={15} />
            <span>{label}</span>
          </button>
        ))}
        <button
          type="button"
          className="button outline admin-refresh-btn"
          onClick={onRefresh}
        >
          <RefreshCw size={14} /> Muat ulang
        </button>
      </div>

      {tab === "summary" && (
        <div className="admin-summary-stack">
          <div className="admin-kpi-grid">
            <button
              type="button"
              className="panel admin-kpi-card"
              onClick={() => {
                setOrderSegment("Belum ACC");
                setTab("orders");
              }}
            >
              <span className="eyebrow">BELUM ACC</span>
              <strong>{metrics.newOrders}</strong>
              <small>Pesanan baru menunggu konfirmasi</small>
            </button>
            <button
              type="button"
              className="panel admin-kpi-card"
              onClick={() => {
                setOrderSegment("ACC Tanpa Kurir");
                setTab("orders");
              }}
            >
              <span className="eyebrow">ACC · TANPA KURIR</span>
              <strong>{metrics.accNoCourier}</strong>
              <small>Sudah disetujui, belum pilih kurir</small>
            </button>
            <button
              type="button"
              className="panel admin-kpi-card"
              onClick={() => {
                setOrderSegment("Sudah Ada Kurir");
                setTab("orders");
              }}
            >
              <span className="eyebrow">SUDAH ADA KURIR</span>
              <strong>{metrics.withCourier}</strong>
              <small>Sedang diproses kurir di lapangan</small>
            </button>
            <button
              type="button"
              className="panel admin-kpi-card"
              onClick={() => {
                setOrderSegment("Permintaan Kurir");
                setTab("orders");
              }}
            >
              <span className="eyebrow">PERMINTAAN KURIR/JADWAL</span>
              <strong>{metrics.pendingRequests}</strong>
              <small>Menunggu ACC ganti kurir atau jadwal</small>
            </button>
            <button
              type="button"
              className="panel admin-kpi-card"
              onClick={() => {
                setOrderSegment("Selesai");
                setTab("orders");
              }}
            >
              <span className="eyebrow">TOTAL KREDIT SAMPWALLET</span>
              <strong>{money(metrics.totalWalletCredit)}</strong>
              <small>
                {metrics.completedCount} selesai · {metrics.totalWeight} kg
              </small>
            </button>
            <div className="panel admin-kpi-card">
              <span className="eyebrow">OMZET LAYANAN PENJEMPUTAN</span>
              <strong>{money(metrics.serviceRevenue)}</strong>
              <small>Pendapatan fee jasa penjemputan</small>
            </div>
            <div className="panel admin-kpi-card">
              <span className="eyebrow">TOTAL BIAYA KURIR</span>
              <strong>{money(metrics.totalCourierFee)}</strong>
              <small>Total upah kurir tersalurkan</small>
            </div>
          </div>

          <div className="admin-two-col">
            <section className="panel">
              <div className="section-heading">
                <div>
                  <h2>Tren Jumlah Penjemputan &amp; Berat (kg)</h2>
                  <p>Analisis volume penjemputan harian untuk keputusan kapasitas kurir.</p>
                </div>
              </div>
              <div className="chart-box" style={{ height: 220 }}>
                <ResponsiveContainer width="100%" height={210}>
                  <AreaChart data={businessCharts.trend} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(120,131,124,0.18)" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#546250" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "#546250" }} axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Area type="monotone" dataKey="pickups" name="Jumlah Jemput" stroke="#2c7351" fill="#2c7351" fillOpacity={0.2} strokeWidth={2.5} />
                    <Area type="monotone" dataKey="kg" name="Berat Aktual (kg)" stroke="#b3882a" fill="#b3882a" fillOpacity={0.12} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="panel">
              <div className="section-heading">
                <div>
                  <h2>Distribusi Status Operasional</h2>
                  <p>Perbandingan pesanan belum ACC, tanpa kurir, aktif, dan selesai.</p>
                </div>
              </div>
              <div className="chart-box" style={{ height: 220 }}>
                <ResponsiveContainer width="100%" height={210}>
                  <BarChart data={businessCharts.statusCounts} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(120,131,124,0.18)" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#546250" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "#546250" }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="total" name="Pesanan" fill="#2c7351" radius={[8, 8, 2, 2]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>
        </div>
      )}

      {tab === "orders" && (
        <section className="panel">
          <div className="row" style={{ gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
            {(
              [
                ["Semua", "Semua"],
                ["Belum ACC", `Belum ACC (${metrics.newOrders})`],
                ["ACC Tanpa Kurir", `ACC · Tanpa Kurir (${metrics.accNoCourier})`],
                ["Sudah Ada Kurir", `Sudah Ada Kurir (${metrics.withCourier})`],
                ["Permintaan Kurir", `Permintaan ACC (${metrics.pendingRequests})`],
                ["Selesai", `Selesai / Batal`],
              ] as const
            ).map(([seg, label]) => (
              <button
                key={seg}
                type="button"
                className={"button " + (orderSegment === seg ? "primary" : "outline")}
                onClick={() => setOrderSegment(seg)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="admin-filters-bar">
            <label className="search" aria-label="Cari pesanan">
              <Search size={16} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kode SP-..., nama pelanggan, atau alamat…"
              />
            </label>
            <input
              type="date"
              className="admin-filter-input"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Filter tanggal"
            />
            <select
              className="admin-filter-input"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter status"
            >
              <option value="Semua">Semua Status</option>
              <option value="Tanpa Kurir">Tanpa Kurir</option>
              <option value="Timbang Tertunda">Timbang Tertunda</option>
              {[...stages, "Dibatalkan", "Gagal jemput"].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              className="admin-filter-input"
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
              aria-label="Filter zona"
            >
              <option value="Semua">Semua Zona</option>
              {zones.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
            <select
              className="admin-filter-input"
              value={courierFilter}
              onChange={(e) => setCourierFilter(e.target.value)}
              aria-label="Filter kurir"
            >
              <option value="Semua">Semua Kurir</option>
              {couriers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="empty compact">
              <PackageCheck size={28} />
              <h3>Tidak ada pesanan sesuai filter</h3>
              <p>Ubah kata kunci pencarian atau reset filter di atas.</p>
            </div>
          ) : (
            <>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Kode</th>
                      <th>Pelanggan</th>
                      <th>Slot & Jadwal</th>
                      <th>Lokasi</th>
                      <th>Status</th>
                      <th>Kurir</th>
                      <th>Tindakan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.map((o) => {
                      const pendingProp = (o.proposals || []).find(
                        (p: any) => p.status === "Menunggu",
                      );
                      return (
                        <tr key={o.id}>
                          <td>
                            <b>SP-{o.id.slice(0, 8)}</b>
                          </td>
                          <td>
                            <div>{o.customer?.name || "-"}</div>
                            <small className="muted">{o.customer?.phone || "-"}</small>
                          </td>
                          <td>
                            <div>
                              {o.officialDate ? (
                                <span className="tag green">Resmi: {o.officialDate} · {o.officialSlot}</span>
                              ) : (
                                <span>Permintaan: {o.date} · {o.slot}</span>
                              )}
                            </div>
                            {pendingProp && (
                              <small className="muted">
                                Usulan: {pendingProp.proposedDate} ({pendingProp.proposedSlot})
                              </small>
                            )}
                          </td>
                          <td>
                            <div>{o.zone}</div>
                            <small className="muted">{o.address.slice(0, 42)}…</small>
                          </td>
                          <td>
                            <span className="tag">{o.status}</span>
                          </td>
                          <td>{o.courier?.name || <span className="muted">Belum ditugaskan</span>}</td>
                          <td>
                            <button
                              type="button"
                              className="button outline"
                              onClick={() => setDetailOrderId(o.id)}
                            >
                              Detail
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="admin-mobile-cards">
                {filteredOrders.map((o) => (
                  <div key={o.id} className="panel admin-mobile-card">
                    <div className="row">
                      <b>SP-{o.id.slice(0, 8)}</b>
                      <span className="tag green">{o.status}</span>
                    </div>
                    <p>{o.customer?.name} · {o.customer?.phone}</p>
                    <small className="muted">
                      {o.officialDate ? `Resmi: ${o.officialDate} (${o.officialSlot})` : `Permintaan: ${o.date} (${o.slot})`}
                    </small>
                    <small className="muted">Kurir: {o.courier?.name || "Belum ada"}</small>
                    <button
                      type="button"
                      className="button primary full"
                      onClick={() => setDetailOrderId(o.id)}
                    >
                      Buka Detail & Tindakan
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {tab === "couriers" && (
        <div className="admin-two-col">
          <section className="panel">
            <div className="section-heading">
              <div>
                <h2>Daftar Tim Jemput (Kurir)</h2>
                <p>Kelola kurir aktif, zona layanan, dan beban tugas saat ini.</p>
              </div>
            </div>
            <div className="admin-priority-list">
              {couriers.map((c) => {
                const activeCount = queue.filter(
                  (o) =>
                    o.courierId === c.id &&
                    !["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status),
                ).length;
                return (
                  <div key={c.id} className="admin-priority-row">
                    <div>
                      <b>
                        {c.name} {!c.isActive && "(Nonaktif)"}
                      </b>
                      <small>
                        {c.zone} · {c.vehicle} · {c.phone} · Tugas aktif: {activeCount}
                      </small>
                    </div>
                    <div className="row" style={{ gap: 8 }}>
                      <button
                        type="button"
                        className="button outline"
                        onClick={() => {
                          setDetailCourierId(c.id);
                          setResetPwdInput("");
                        }}
                      >
                        Lihat Detail
                      </button>
                      <button
                        type="button"
                        className="button outline"
                        disabled={busy}
                        onClick={() =>
                          action(
                            {
                              action: "upsertCourier",
                              id: c.id,
                              name: c.name,
                              phone: c.phone,
                              zone: c.zone,
                              vehicle: c.vehicle,
                              isActive: !c.isActive,
                            },
                            c.isActive ? "Kurir dinonaktifkan." : "Kurir diaktifkan.",
                          )
                        }
                      >
                        {c.isActive ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="panel">
            <h2>Tambah Kurir Baru</h2>
            <p className="muted" style={{ marginBottom: 12 }}>
              Akun login kurir otomatis dibuat saat data kurir disimpan.
            </p>
            {data.createdCourierAccount && (
              <div
                className="review-box"
                style={{
                  marginBottom: 14,
                  background: "rgba(44, 115, 81, 0.1)",
                  border: "1px solid rgba(44, 115, 81, 0.35)",
                }}
              >
                <span className="tag green">AKUN KURIR BERHASIL DIBUAT</span>
                <p style={{ marginTop: 8 }}>
                  Berikan kredensial ini kepada <b>{data.createdCourierAccount.name}</b> untuk login:
                </p>
                <p>
                  Email: <b>{data.createdCourierAccount.email}</b>
                </p>
                <p>
                  Password: <b>{data.createdCourierAccount.password}</b>
                </p>
              </div>
            )}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const f = new FormData(form);
                const email = String(f.get("email") || "").trim();
                const password = String(f.get("password") || "");
                const ok = await action(
                  {
                    action: "upsertCourier",
                    name: f.get("name"),
                    phone: f.get("phone"),
                    zone: f.get("zone"),
                    vehicle: f.get("vehicle"),
                    email,
                    password,
                  },
                  "Kurir baru & akun login berhasil dibuat.",
                );
                if (ok) form.reset();
              }}
            >
              <label className="field">
                Nama Kurir
                <input name="name" required minLength={2} placeholder="Nama lengkap kurir" />
              </label>
              <label className="field">
                Nomor HP
                <input
                  name="phone"
                  required
                  pattern="(\+62|0)[0-9]{8,13}"
                  placeholder="081234567890"
                />
              </label>
              <label className="field">
                Email Login Kurir
                <input
                  name="email"
                  type="email"
                  required
                  placeholder="kurir.nama@samppick.test"
                />
              </label>
              <label className="field">
                Kata Sandi Sementara (opsional)
                <input
                  name="password"
                  type="text"
                  minLength={6}
                  placeholder="Kosongkan untuk dibuat otomatis"
                />
              </label>
              <label className="field">
                Zona Kerja
                <select name="zone" defaultValue="Padang Utara">
                  {zones.map((z) => (
                    <option key={z} value={z}>
                      {z}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                Kendaraan
                <input name="vehicle" required defaultValue="Motor Bak" />
              </label>
              <button className="button primary full" disabled={busy}>
                Simpan Kurir & Buat Akun
              </button>
            </form>
          </section>
        </div>
      )}

      {tab === "users" && (
        <section className="panel">
          <div className="section-heading">
            <div>
              <h2>Daftar Pengguna (Pelanggan)</h2>
              <p>
                Total {operatorUsers.length} akun terdaftar ·{" "}
                {operatorUsers.filter((u) => u.totalOrders > 0).length} pengguna aktif memesan.
              </p>
            </div>
          </div>
          <div className="admin-filters-bar" style={{ marginBottom: 14 }}>
            <label className="search" aria-label="Cari pengguna">
              <Search size={16} />
              <input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Cari nama, email, atau nomor HP pelanggan…"
              />
            </label>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Nama &amp; Email</th>
                  <th>Kontak</th>
                  <th>Kuis Pilah</th>
                  <th>Total Jemput</th>
                  <th>Berat Terkumpul</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {operatorUsers
                  .filter((u) => {
                    const q = userSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      (u.name || "").toLowerCase().includes(q) ||
                      (u.email || "").toLowerCase().includes(q) ||
                      (u.phone || "").toLowerCase().includes(q)
                    );
                  })
                  .map((u) => (
                    <tr key={u.id}>
                      <td>
                        <b>{u.name || "Tanpa Nama"}</b>
                        <div className="small-text">{u.email}</div>
                      </td>
                      <td>
                        <div>{u.phone || "-"}</div>
                        <small className="muted">{u.address || "-"}</small>
                      </td>
                      <td>
                        <span className={"tag " + (u.quizPassed ? "green" : "")}>
                          {u.quizPassed ? "Lulus" : "Belum"}
                        </span>
                      </td>
                      <td>
                        <b>{u.totalOrders}</b> ({u.completedOrders} selesai)
                      </td>
                      <td>{u.totalWeight} kg</td>
                      <td>
                        <span className={"tag " + (u.totalOrders > 0 ? "green" : "")}>
                          {u.totalOrders > 0 ? "Aktif" : "Terdaftar"}
                        </span>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "chat" && (
        <RoleChatPanel
          role="operator"
          orders={queue}
          busy={busy}
          action={action}
        />
      )}

      {tab === "catalog" && (
        <div className="admin-two-col">
          <section className="panel">
            <h2>Katalog Material & Tarif</h2>
            <p className="muted" style={{ marginBottom: 14 }}>
              Perubahan tarif hanya berlaku untuk pesanan baru. Pesanan lama tetap memakai snapshot harga saat pemesanan.
            </p>
            <div className="admin-priority-list">
              {adminMaterials.map((m) => (
                <div key={m.id} className="admin-priority-row">
                  <div>
                    <b>
                      {m.name} {m.deletedAt ? "(Diarsipkan)" : ""}
                    </b>
                    <small>
                      {m.category} · {money(m.price)}/kg · +{m.points} poin/kg
                    </small>
                  </div>
                  <button
                    type="button"
                    className="button outline"
                    disabled={busy}
                    onClick={() =>
                      action(
                        {
                          action: m.deletedAt ? "restoreMaterial" : "archiveMaterial",
                          id: m.id,
                        },
                        m.deletedAt ? "Material dipulihkan." : "Material diarsipkan (soft delete).",
                      )
                    }
                  >
                    {m.deletedAt ? (
                      <>
                        <RotateCcw size={14} /> Pulihkan
                      </>
                    ) : (
                      <>
                        <Archive size={14} /> Arsipkan
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="panel">
            <h2>Tambah / Perbarui Material</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const ok = await action(
                  {
                    action: "upsertMaterial",
                    id: String(f.get("id") || "").trim().toLowerCase(),
                    name: f.get("name"),
                    category: f.get("category"),
                    price: Number(f.get("price")),
                    points: Number(f.get("points")),
                    preparation: f.get("preparation"),
                  },
                  "Material katalog disimpan.",
                );
                if (ok) e.currentTarget.reset();
              }}
            >
              <label className="field">
                ID Slug (huruf kecil/strip)
                <input name="id" required pattern="[a-z0-9-]+" placeholder="contoh: pet" />
              </label>
              <label className="field">
                Nama Material
                <input name="name" required placeholder="Botol plastik PET" />
              </label>
              <label className="field">
                Kategori
                <input name="category" required placeholder="Plastik" />
              </label>
              <div className="two-fields">
                <label className="field">
                  Harga / kg (Rp)
                  <input name="price" type="number" min={0} required />
                </label>
                <label className="field">
                  Poin / kg
                  <input name="points" type="number" min={0} required />
                </label>
              </div>
              <label className="field">
                Panduan Persiapan
                <textarea name="preparation" required minLength={5} />
              </label>
              <button className="button primary full" disabled={busy}>
                Simpan Material
              </button>
            </form>
          </section>
        </div>
      )}

      {tab === "tickets" && (
        <section className="panel">
          <h2>Tiket Bantuan & Sengketa Pelanggan</h2>
          {tickets.length === 0 ? (
            <div className="empty compact">
              <HelpCircle size={28} />
              <h3>Belum ada tiket bantuan</h3>
            </div>
          ) : (
            <div className="admin-priority-list" style={{ marginTop: 14 }}>
              {tickets.map((t) => (
                <div key={t.id} className="panel" style={{ padding: 16 }}>
                  <div className="row">
                    <div>
                      <span className="tag green">{t.status}</span>{" "}
                      {t.orderId && (
                        <span className="tag">Pesanan SP-{t.orderId.slice(0, 8)}</span>
                      )}
                    </div>
                    <small className="muted">{shortDate(t.createdAt)}</small>
                  </div>
                  <p style={{ margin: "10px 0 4px" }}>
                    <b>{t.customer?.name || "Pelanggan"}</b> ({t.customer?.phone || "-"})
                  </p>
                  <p>{t.message}</p>
                  {t.adminReply && (
                    <div className="info-note" style={{ marginTop: 10 }}>
                      <b>Balasan Admin:</b> {t.adminReply}
                    </div>
                  )}
                  <form
                    className="driver-msg-form"
                    style={{ marginTop: 12 }}
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      const ok = await action(
                        {
                          action: "replyTicket",
                          ticketId: t.id,
                          status: f.get("status"),
                          adminReply: f.get("reply"),
                        },
                        "Balasan tiket dikirim ke pelanggan.",
                      );
                      if (ok) e.currentTarget.reset();
                    }}
                  >
                    <select name="status" defaultValue={t.status} className="admin-filter-input">
                      <option value="Terbuka">Terbuka</option>
                      <option value="Diproses">Diproses</option>
                      <option value="Selesai">Selesai</option>
                    </select>
                    <input
                      name="reply"
                      placeholder="Tulis balasan untuk pelanggan…"
                      defaultValue={t.adminReply || ""}
                      required
                    />
                    <button type="submit" className="button primary" disabled={busy}>
                      <Send size={14} /> Balas
                    </button>
                  </form>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === "reports" && (
        <section className="panel">
          <div className="section-heading">
            <div>
              <h2>Laporan Operasional SampPick</h2>
              <p>
                {report
                  ? `Periode: ${report.period.from} s.d. ${report.period.to} · Penyebut persentase: ${report.denominator} total pesanan terfilter.`
                  : "Memuat laporan…"}
              </p>
            </div>
            <button type="button" className="button outline" onClick={loadReports} disabled={reportLoading}>
              <RefreshCw size={14} /> Perbarui Laporan
            </button>
          </div>

          <div className="admin-filters-bar">
            <input type="date" className="admin-filter-input" value={repFrom} onChange={(e) => setRepFrom(e.target.value)} />
            <input type="date" className="admin-filter-input" value={repTo} onChange={(e) => setRepTo(e.target.value)} />
            <select className="admin-filter-input" value={repZone} onChange={(e) => setRepZone(e.target.value)}>
              <option value="Semua">Semua Zona</option>
              {zones.map((z) => (
                <option key={z} value={z}>{z}</option>
              ))}
            </select>
            <select className="admin-filter-input" value={repCourier} onChange={(e) => setRepCourier(e.target.value)}>
              <option value="Semua">Semua Kurir</option>
              {couriers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select className="admin-filter-input" value={repMaterial} onChange={(e) => setRepMaterial(e.target.value)}>
              <option value="Semua">Semua Material</option>
              {domainMaterials.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </div>

          {report && (
            <>
              <div className="admin-kpi-grid" style={{ marginTop: 16 }}>
                <div className="panel admin-kpi-card">
                  <span className="eyebrow">SELESAI</span>
                  <strong>{report.summary.completedCount}</strong>
                  <small>{report.summary.completionRate}% dari {report.denominator} pesanan</small>
                </div>
                <div className="panel admin-kpi-card">
                  <span className="eyebrow">BATAL / GAGAL JEMPUT</span>
                  <strong>{report.summary.cancelledCount} / {report.summary.failedCount}</strong>
                  <small>Dibatalkan vs Gagal jemput</small>
                </div>
                <div className="panel admin-kpi-card">
                  <span className="eyebrow">TOTAL BERAT AKTUAL</span>
                  <strong>{report.summary.totalActualWeight} kg</strong>
                  <small>Dari pesanan berstatus Selesai</small>
                </div>
                <div className="panel admin-kpi-card">
                  <span className="eyebrow">KREDIT SAMPWALLET</span>
                  <strong>{money(report.summary.totalCashCredited)}</strong>
                  <small>+{report.summary.totalPointsCredited} SampPoints</small>
                </div>
              </div>

              <div className="admin-priority-list" style={{ marginTop: 18 }}>
                {report.materials.map((m: any) => (
                  <div key={m.id} className="admin-priority-row">
                    <b>{m.name}</b>
                    <span>{m.weight} kg terverifikasi</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {detailOrder && (
        <div className="modal-backdrop" onClick={() => !busy && setDetailOrderId(null)}>
          <div
            className="modal admin-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Detail pesanan SP-${detailOrder.id.slice(0, 8)}`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => setDetailOrderId(null)}
              aria-label="Tutup detail"
            >
              <X size={18} />
            </button>

            <div className="row">
              <span className="tag green">{detailOrder.status}</span>
              <span className="tag">{detailOrder.zone}</span>
            </div>
            <h2 style={{ marginTop: 8 }}>SP-{detailOrder.id.slice(0, 8)}</h2>
            <p className="muted">
              Pelanggan: <b>{detailOrder.customer?.name}</b> ·{" "}
              <a href={`tel:${detailOrder.customer?.phone}`}>{detailOrder.customer?.phone}</a>
            </p>
            <p style={{ marginTop: 6 }}>
              <MapPin size={14} /> {detailOrder.address}{" "}
              <a
                href={`https://www.google.com/maps?q=${detailOrder.lat},${detailOrder.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="map-external-link"
              >
                Peta <ExternalLink size={12} />
              </a>
            </p>
            <p className="small-text" style={{ marginTop: 4 }}>
              Slot permintaan: {detailOrder.date} ({detailOrder.slot})
              {detailOrder.officialDate &&
                ` · Slot resmi: ${detailOrder.officialDate} (${detailOrder.officialSlot})`}
            </p>

            <div className="admin-detail-grid">
              <div className="panel" style={{ padding: 14 }}>
                <h3>Konfirmasi Jadwal & Tugaskan Kurir</h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await action(
                      {
                        action: "confirmAndAssign",
                        orderId: detailOrder.id,
                        courierId: assignCourierId,
                        officialDate: assignDate,
                        officialSlot: assignSlot,
                        reason: assignReason,
                      },
                      "Jadwal resmi & kurir berhasil disimpan.",
                    );
                  }}
                >
                  <label className="field">
                    Pilih Kurir
                    <select
                      value={assignCourierId}
                      onChange={(e) => setAssignCourierId(e.target.value)}
                      required
                    >
                      <option value="">-- Pilih Kurir --</option>
                      {couriers
                        .filter((c) => c.isActive)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.zone})
                          </option>
                        ))}
                    </select>
                  </label>
                  <div className="two-fields">
                    <label className="field">
                      Tanggal Resmi
                      <input
                        type="date"
                        value={assignDate}
                        onChange={(e) => setAssignDate(e.target.value)}
                        required
                      />
                    </label>
                    <label className="field">
                      Slot Resmi
                      <select
                        value={assignSlot}
                        onChange={(e) => setAssignSlot(e.target.value)}
                      >
                        {SLOTS.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  {detailOrder.courierId && detailOrder.courierId !== assignCourierId && (
                    <label className="field">
                      Alasan Penggantian Kurir
                      <input
                        value={assignReason}
                        onChange={(e) => setAssignReason(e.target.value)}
                        required
                        placeholder="Contoh: Kurir sebelumnya penuh di zona lain"
                      />
                    </label>
                  )}
                  <button className="button primary full" disabled={busy}>
                    <UserCheck size={15} /> Setujui Jadwal & Tugaskan
                  </button>
                </form>
              </div>

              <div className="panel" style={{ padding: 14 }}>
                <h3>Usulkan Slot Lain (Jika Penuh)</h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await action(
                      {
                        action: "proposeSchedule",
                        orderId: detailOrder.id,
                        proposedDate: proposalDate,
                        proposedSlot: proposalSlot,
                        reason: proposalReason,
                      },
                      "Usulan jadwal dikirim ke pelanggan.",
                    );
                  }}
                >
                  <div className="two-fields">
                    <label className="field">
                      Tanggal Usulan
                      <input
                        type="date"
                        value={proposalDate}
                        onChange={(e) => setProposalDate(e.target.value)}
                        required
                      />
                    </label>
                    <label className="field">
                      Slot Usulan
                      <select
                        value={proposalSlot}
                        onChange={(e) => setProposalSlot(e.target.value)}
                      >
                        {SLOTS.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <label className="field">
                    Alasan Usulan
                    <input
                      value={proposalReason}
                      onChange={(e) => setProposalReason(e.target.value)}
                      minLength={5}
                      required
                      placeholder="Slot jam pilihan penuh, tersedia slot alternatif"
                    />
                  </label>
                  <button className="button outline full" disabled={busy}>
                    <CalendarClock size={15} /> Kirim Usulan Jadwal
                  </button>
                </form>
              </div>
            </div>

            {!["Selesai", "Dibatalkan", "Gagal jemput"].includes(detailOrder.status) && (
              <div className="panel" style={{ padding: 14, marginTop: 14 }}>
                <h3>Perkembangan Lapangan &amp; Verifikasi Timbang Ulang</h3>
                {detailOrder.weighingStatus === "pending_customer" ? (
                  <div
                    className="review-box"
                    style={{
                      marginTop: 8,
                      background: "rgba(179, 136, 42, 0.1)",
                      border: "1px solid rgba(179, 136, 42, 0.35)",
                    }}
                  >
                    <span className="tag">MENUNGGU KONFIRMASI PELANGGAN</span>
                    <p style={{ marginTop: 6 }}>
                      Berat aktual terverifikasi: <b>{detailOrder.proposedWeight} kg</b> · Nilai baru:{" "}
                      <b>{money(detailOrder.proposedCash)}</b> (+{detailOrder.proposedPoints} poin).
                    </p>
                  </div>
                ) : ["Sampah diambil", "Penimbangan"].includes(detailOrder.status) ? (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      await action(
                        {
                          action: "verifyWeighing",
                          orderId: detailOrder.id,
                          items: detailOrder.items.map((i: any) => ({
                            materialId: i.materialId,
                            weight: Number(f.get(i.materialId)),
                          })),
                        },
                        "Verifikasi timbangan diproses.",
                      );
                    }}
                  >
                    {detailOrder.weighingStatus === "submitted" && (
                      <p className="small-text" style={{ marginBottom: 8 }}>
                        Kurir sudah mengirim berat timbang ulang ({detailOrder.proposedWeight} kg). Periksa &amp; verifikasi di bawah ini:
                      </p>
                    )}
                    {detailOrder.items.map((i: any) => (
                      <label className="field" key={i.id}>
                        {domainMaterials.find((m) => m.id === i.materialId)?.name} (kg aktual · est. awal{" "}
                        {i.estimatedWeight} kg)
                        <input
                          name={i.materialId}
                          type="number"
                          step="0.1"
                          min="0"
                          max="100"
                          defaultValue={i.actualWeight ?? i.estimatedWeight}
                          required
                        />
                      </label>
                    ))}
                    <button className="button primary full" disabled={busy}>
                      Verifikasi Berat &amp; Proses Nilai
                    </button>
                  </form>
                ) : (
                  <div className="row" style={{ gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                    {stages[stages.indexOf(detailOrder.status) + 1] && (
                      <button
                        type="button"
                        className="button primary"
                        disabled={busy}
                        onClick={() =>
                          action(
                            {
                              action: "operate",
                              orderId: detailOrder.id,
                              status: stages[stages.indexOf(detailOrder.status) + 1],
                            },
                            `Status diperbarui ke ${stages[stages.indexOf(detailOrder.status) + 1]}.`,
                          )
                        }
                      >
                        Lanjut: {stages[stages.indexOf(detailOrder.status) + 1]}
                      </button>
                    )}
                  </div>
                )}

                <div className="admin-detail-grid" style={{ marginTop: 12 }}>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await action(
                        {
                          action: "requestPinCorrection",
                          orderId: detailOrder.id,
                          note: pinNote,
                        },
                        "Permintaan koreksi pin dikirim ke pelanggan.",
                      );
                    }}
                  >
                    <label className="field">
                      Minta Koreksi Pin / Patokan
                      <small className="muted" style={{ display: "block", marginBottom: 4 }}>
                        Kirim notifikasi ke pelanggan jika titik peta/patokan rumah kurang akurat.
                      </small>
                      <input
                        value={pinNote}
                        onChange={(e) => setPinNote(e.target.value)}
                        minLength={5}
                        required
                        placeholder="Patokan rumah belum jelas, mohon geser pin"
                      />
                    </label>
                    <button className="button outline full" disabled={busy}>
                      Minta Koreksi Lokasi
                    </button>
                  </form>

                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await action(
                        {
                          action: "failPickup",
                          orderId: detailOrder.id,
                          reason: failReason,
                        },
                        "Pesanan dicatat sebagai Gagal jemput.",
                      );
                    }}
                  >
                    <label className="field">
                      Catat Gagal Jemput
                      <small className="muted" style={{ display: "block", marginBottom: 4 }}>
                        Gunakan jika penjemputan tidak dapat dilakukan (mis. pelanggan tidak ada di rumah).
                      </small>
                      <input
                        value={failReason}
                        onChange={(e) => setFailReason(e.target.value)}
                        minLength={5}
                        required
                        placeholder="Pelanggan tidak dapat ditemui setelah 2x konfirmasi"
                      />
                    </label>
                    <button className="button danger full" disabled={busy}>
                      <AlertTriangle size={14} /> Tandai Gagal Jemput
                    </button>
                  </form>
                </div>
              </div>
            )}

            {hasPendingCourierChange(detailOrder) && (
              <div
                className="panel"
                style={{
                  padding: 14,
                  marginTop: 14,
                  border: "1px solid rgba(179, 136, 42, 0.45)",
                  background: "rgba(179, 136, 42, 0.08)",
                }}
              >
                <h3>Permintaan Ganti Kurir (Menunggu ACC Owner)</h3>
                <p className="small-text" style={{ margin: "6px 0 10px" }}>
                  {(detailOrder.events || [])
                    .filter((e: any) => String(e.note || "").includes("[REQ_GANTI_KURIR]"))
                    .slice(-1)[0]?.note || "Kurir meminta penggantian tugas."}
                </p>
                <div className="two-fields">
                  <label className="field">
                    Pilih Kurir Pengganti (opsional)
                    <select
                      value={accCourierId}
                      onChange={(e) => setAccCourierId(e.target.value)}
                    >
                      <option value="">-- Lepas ke Antrean Admin --</option>
                      {couriers
                        .filter((c) => c.isActive && c.id !== detailOrder.courierId)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.zone})
                          </option>
                        ))}
                    </select>
                  </label>
                  <label className="field">
                    Catatan ACC / Penolakan
                    <input
                      value={accReason}
                      onChange={(e) => setAccReason(e.target.value)}
                      placeholder="Contoh: Disetujui, dialihkan ke kurir zona lain"
                    />
                  </label>
                </div>
                <div className="row" style={{ gap: 8, marginTop: 8 }}>
                  <button
                    type="button"
                    className="button primary"
                    disabled={busy}
                    onClick={() =>
                      action(
                        {
                          action: "respondCourierChange",
                          orderId: detailOrder.id,
                          decision: "Diterima",
                          newCourierId: accCourierId,
                          reason: accReason,
                        },
                        "Permintaan ganti kurir di-ACC.",
                      )
                    }
                  >
                    ACC Ganti Kurir
                  </button>
                  <button
                    type="button"
                    className="button danger"
                    disabled={busy}
                    onClick={() =>
                      action(
                        {
                          action: "respondCourierChange",
                          orderId: detailOrder.id,
                          decision: "Ditolak",
                          reason: accReason,
                        },
                        "Permintaan ganti kurir ditolak.",
                      )
                    }
                  >
                    Tolak
                  </button>
                </div>
              </div>
            )}

            {hasPendingProposal(detailOrder) && (
              <div
                className="panel"
                style={{
                  padding: 14,
                  marginTop: 14,
                  border: "1px solid rgba(44, 115, 81, 0.35)",
                  background: "rgba(44, 115, 81, 0.06)",
                }}
              >
                <h3>Usulan Perubahan Jadwal (Menunggu ACC)</h3>
                {(detailOrder.proposals || [])
                  .filter((p: any) => p.status === "Menunggu")
                  .map((p: any) => (
                    <div key={p.id} style={{ marginTop: 8 }}>
                      <p className="small-text">
                        Jadwal usulan: <b>{p.proposedDate} ({p.proposedSlot})</b> · Alasan: {p.reason}
                      </p>
                      <div className="row" style={{ gap: 8, marginTop: 8 }}>
                        <button
                          type="button"
                          className="button primary"
                          disabled={busy}
                          onClick={() =>
                            action(
                              {
                                action: "respondProposal",
                                proposalId: p.id,
                                decision: "Diterima",
                              },
                              "Perubahan jadwal di-ACC & diinfokan ke Pelanggan serta Kurir.",
                            )
                          }
                        >
                          ACC Perubahan Jadwal
                        </button>
                        <button
                          type="button"
                          className="button danger"
                          disabled={busy}
                          onClick={() =>
                            action(
                              {
                                action: "respondProposal",
                                proposalId: p.id,
                                decision: "Ditolak",
                              },
                              "Usulan jadwal ditolak.",
                            )
                          }
                        >
                          Tolak
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}

            <div className="panel" style={{ padding: 14, marginTop: 14 }}>
              <h3>
                <MessageSquare size={15} style={{ display: "inline", marginRight: 6 }} />
                Chat Pesanan (Owner ↔ Pelanggan / Kurir)
              </h3>
              <div className="transactions" style={{ marginTop: 8, maxHeight: 180, overflowY: "auto" }}>
                {(detailOrder.events || [])
                  .filter((e: any) => String(e.note || "").startsWith("[CHAT:"))
                  .map((e: any) => (
                    <div className="transaction" key={e.id}>
                      <div>
                        <b>{String(e.note).replace(/^\[CHAT:[^\]]+\]\s*/, "")}</b>
                        <small>{shortDate(e.createdAt)}</small>
                      </div>
                    </div>
                  ))}
              </div>
              <form
                style={{ marginTop: 10, display: "grid", gap: 8 }}
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!chatMsg.trim()) return;
                  const ok = await action(
                    {
                      action: "sendOrderChat",
                      orderId: detailOrder.id,
                      target: chatTarget,
                      message: chatMsg.trim(),
                    },
                    "Pesan terkirim.",
                  );
                  if (ok) setChatMsg("");
                }}
              >
                <div className="two-fields">
                  <label className="field">
                    Kirim ke
                    <select
                      value={chatTarget}
                      onChange={(e) => setChatTarget(e.target.value as "customer" | "courier")}
                    >
                      <option value="customer">Pelanggan ({detailOrder.customer?.name})</option>
                      {detailOrder.courierId && (
                        <option value="courier">Kurir ({detailOrder.courier?.name})</option>
                      )}
                    </select>
                  </label>
                  <label className="field">
                    Pesan
                    <input
                      value={chatMsg}
                      onChange={(e) => setChatMsg(e.target.value)}
                      placeholder="Tulis pesan untuk pelanggan atau kurir…"
                      required
                    />
                  </label>
                </div>
                <button className="button primary" disabled={busy}>
                  <Send size={14} /> Kirim Pesan
                </button>
              </form>
            </div>

            <div className="panel" style={{ padding: 14, marginTop: 14 }}>
              <h3>Catatan Internal (Hanya Admin)</h3>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await action(
                    {
                      action: "saveInternalNote",
                      orderId: detailOrder.id,
                      internalNotes: internalNote,
                    },
                    "Catatan internal disimpan.",
                  );
                }}
              >
                <textarea
                  value={internalNote}
                  onChange={(e) => setInternalNote(e.target.value)}
                  placeholder="Catatan koordinasi internal petugas (tidak tampil di pelanggan)…"
                  style={{ width: "100%", minHeight: 68, padding: 10, borderRadius: 12 }}
                />
                <button className="button outline" style={{ marginTop: 8 }} disabled={busy}>
                  Simpan Catatan Internal
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {detailCourier && (
        <div className="modal-backdrop" onClick={() => setDetailCourierId(null)}>
          <div className="panel admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="row" style={{ marginBottom: 10 }}>
              <div>
                <span className="tag green">
                  {detailCourier.isActive ? "KURIR AKTIF" : "NONAKTIF"}
                </span>
                <h2 style={{ marginTop: 6 }}>{detailCourier.name}</h2>
              </div>
              <button
                type="button"
                className="close-btn"
                onClick={() => setDetailCourierId(null)}
                aria-label="Tutup detail kurir"
              >
                <X size={18} />
              </button>
            </div>
            <p className="muted">
              Email Login: <b>{detailCourier.email || "Belum terhubung"}</b>
            </p>
            <p className="muted">
              HP: <b>{detailCourier.phone}</b> · Zona: <b>{detailCourier.zone}</b> · Kendaraan:{" "}
              <b>{detailCourier.vehicle}</b>
            </p>

            {data.resetCourierAccount?.courierId === detailCourier.id && (
              <div
                className="review-box"
                style={{
                  marginTop: 12,
                  background: "rgba(44, 115, 81, 0.1)",
                  border: "1px solid rgba(44, 115, 81, 0.35)",
                }}
              >
                <span className="tag green">PASSWORD BARU KURIR</span>
                <p style={{ marginTop: 6 }}>
                  Email: <b>{data.resetCourierAccount.email}</b>
                </p>
                <p>
                  Password Baru: <b>{data.resetCourierAccount.password}</b>
                </p>
              </div>
            )}

            <form
              className="panel"
              style={{ padding: 14, marginTop: 14 }}
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await action(
                  {
                    action: "resetCourierPassword",
                    courierId: detailCourier.id,
                    newPassword: resetPwdInput,
                  },
                  "Password login kurir berhasil direset.",
                );
                if (ok) setResetPwdInput("");
              }}
            >
              <h3>
                <KeyRound size={15} style={{ display: "inline", marginRight: 6 }} />
                Reset / Lihat Password Baru Kurir
              </h3>
              <small className="muted" style={{ display: "block", marginBottom: 8 }}>
                Password lama terenkripsi satu arah. Reset untuk membuat password baru yang bisa diberikan ke kurir.
              </small>
              <div className="two-fields">
                <input
                  value={resetPwdInput}
                  onChange={(e) => setResetPwdInput(e.target.value)}
                  minLength={6}
                  placeholder="Kosongkan untuk buat otomatis"
                />
                <button className="button primary" disabled={busy}>
                  Reset Password
                </button>
              </div>
            </form>

            <div className="panel" style={{ padding: 14, marginTop: 14 }}>
              <h3>Riwayat &amp; Tugas Penjemputan Kurir</h3>
              {queue.filter((o) => o.courierId === detailCourier.id).length === 0 ? (
                <p className="muted" style={{ marginTop: 6 }}>
                  Belum ada riwayat penjemputan untuk kurir ini.
                </p>
              ) : (
                <div className="transactions" style={{ marginTop: 8, maxHeight: 220, overflowY: "auto" }}>
                  {queue
                    .filter((o) => o.courierId === detailCourier.id)
                    .map((o) => (
                      <div className="transaction" key={o.id}>
                        <div>
                          <b>
                            SP-{o.id.slice(0, 8)} · {o.status}
                          </b>
                          <small>
                            {o.officialDate || o.date} ({o.officialSlot || o.slot}) · {o.address}
                          </small>
                        </div>
                        <span className="tag">{o.customer?.name}</span>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
