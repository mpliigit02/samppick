"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Archive,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  HelpCircle,
  Layers,
  MapPin,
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
  | "catalog"
  | "tickets"
  | "reports";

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
  const [report, setReport] = useState<any>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [repFrom, setRepFrom] = useState("");
  const [repTo, setRepTo] = useState("");
  const [repZone, setRepZone] = useState("Semua");
  const [repCourier, setRepCourier] = useState("Semua");
  const [repMaterial, setRepMaterial] = useState("Semua");

  const queue: any[] = data.operatorQueue || [];
  const couriers: any[] = data.couriers || [];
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
    return {
      newOrders: newOrders.length,
      todayPickups: todayPickups.length,
      unassigned: unassigned.length,
      openIssues: openIssues.length,
      pendingWeigh: pendingWeigh.length,
    };
  }, [queue, tickets, todayWib]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return queue.filter((o) => {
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
  }, [queue, search, statusFilter, zoneFilter, courierFilter, dateFilter]);

  const detailOrder = useMemo(
    () => queue.find((o) => o.id === detailOrderId) || null,
    [queue, detailOrderId],
  );

  useEffect(() => {
    if (!detailOrder) return;
    setAssignCourierId(detailOrder.courierId || couriers[0]?.id || "");
    setAssignDate(detailOrder.officialDate || detailOrder.date);
    setAssignSlot(detailOrder.officialSlot || detailOrder.slot);
    setAssignReason("");
    setProposalDate(detailOrder.date);
    setProposalSlot(detailOrder.slot);
    setProposalReason("");
    setPinNote(detailOrder.pinCorrectionNote || "");
    setFailReason("");
    setInternalNote(detailOrder.internalNotes || "");
  }, [detailOrder, couriers]);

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
            ["summary", "Ringkasan Operasional", ClipboardList],
            ["orders", "Pesanan & Jadwal", Truck],
            ["couriers", "Tim Jemput", Users],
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
              onClick={() => openFilteredQueue("Diajukan")}
            >
              <span className="eyebrow">PENGAJUAN BARU</span>
              <strong>{metrics.newOrders}</strong>
              <small>Menunggu konfirmasi jadwal & kurir</small>
            </button>
            <button
              type="button"
              className="panel admin-kpi-card"
              onClick={() => openFilteredQueue("Semua", todayWib)}
            >
              <span className="eyebrow">PENJEMPUTAN HARI INI</span>
              <strong>{metrics.todayPickups}</strong>
              <small>Jadwal aktif tanggal {todayWib}</small>
            </button>
            <button
              type="button"
              className="panel admin-kpi-card"
              onClick={() => openFilteredQueue("Tanpa Kurir")}
            >
              <span className="eyebrow">TANPA KURIR</span>
              <strong>{metrics.unassigned}</strong>
              <small>Perlu penugasan petugas jemput</small>
            </button>
            <button
              type="button"
              className="panel admin-kpi-card"
              onClick={() => setTab("tickets")}
            >
              <span className="eyebrow">KENDALA TERBUKA</span>
              <strong>{metrics.openIssues}</strong>
              <small>Tiket bantuan belum selesai</small>
            </button>
            <button
              type="button"
              className="panel admin-kpi-card"
              onClick={() => openFilteredQueue("Timbang Tertunda")}
            >
              <span className="eyebrow">TIMBANG TERTUNDA</span>
              <strong>{metrics.pendingWeigh}</strong>
              <small>Menunggu pengesahan berat aktual</small>
            </button>
          </div>

          <section className="panel">
            <div className="section-heading">
              <div>
                <h2>Prioritas Tindakan Berikutnya</h2>
                <p>Pesanan aktif terbaru yang memerlukan tindak lanjut Admin.</p>
              </div>
              <button
                type="button"
                className="text-button"
                onClick={() => openFilteredQueue("Semua")}
              >
                Buka semua pesanan
              </button>
            </div>
            {queue.filter((o) => !["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status))
              .length === 0 ? (
              <div className="empty compact">
                <CheckCircle2 size={28} />
                <h3>Semua antrean operasional tertangani</h3>
                <p>Belum ada pengajuan aktif saat ini.</p>
              </div>
            ) : (
              <div className="admin-priority-list">
                {queue
                  .filter((o) => !["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status))
                  .slice(0, 6)
                  .map((o) => (
                    <div key={o.id} className="admin-priority-row">
                      <div>
                        <b>
                          SP-{o.id.slice(0, 8)} · {o.customer?.name || "Pelanggan"}
                        </b>
                        <small>
                          {o.officialDate || o.date} ({o.officialSlot || o.slot}) · {o.zone} ·{" "}
                          {o.courier ? `Kurir: ${o.courier.name}` : "Belum ada kurir"}
                        </small>
                      </div>
                      <div className="admin-priority-actions">
                        <span className="tag green">{o.status}</span>
                        <button
                          type="button"
                          className="button outline"
                          onClick={() => setDetailOrderId(o.id)}
                        >
                          Kelola
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === "orders" && (
        <section className="panel">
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
                <h3>Perkembangan Lapangan & Timbang</h3>
                {["Sampah diambil", "Penimbangan"].includes(detailOrder.status) ? (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      await action(
                        {
                          action: "operate",
                          orderId: detailOrder.id,
                          status: "Selesai",
                          items: detailOrder.items.map((i: any) => ({
                            materialId: i.materialId,
                            weight: Number(f.get(i.materialId)),
                          })),
                        },
                        "Penimbangan disahkan dan SampWallet dikreditkan.",
                      );
                    }}
                  >
                    {detailOrder.items.map((i: any) => (
                      <label className="field" key={i.id}>
                        {domainMaterials.find((m) => m.id === i.materialId)?.name} (kg aktual · est.{" "}
                        {i.estimatedWeight} kg)
                        <input
                          name={i.materialId}
                          type="number"
                          step="0.1"
                          min="0"
                          max="100"
                          defaultValue={i.estimatedWeight}
                          required
                        />
                      </label>
                    ))}
                    <button className="button primary full" disabled={busy}>
                      Sahkan Timbang & Selesaikan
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
    </div>
  );
}
