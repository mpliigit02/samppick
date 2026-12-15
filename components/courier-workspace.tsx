"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  AlertTriangle,
  Bell,
  History,
  LocateFixed,
  MessageSquare,
  Navigation,
  Scale,
  ShieldAlert,
  Truck,
  Wallet,
} from "lucide-react";
import { materials as domainMaterials, stages } from "@/lib/domain";
import { RoleChatPanel } from "@/components/role-chat-panel";

const MapView = dynamic(
  () => import("@/components/google-map-view").then((m) => m.GoogleMapView),
  { ssr: false, loading: () => <div className="map" style={{ minHeight: 240 }} /> },
);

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

export function CourierWorkspace({
  data,
  busy,
  today,
  action,
  onToast,
}: {
  data: any;
  busy: boolean;
  today: string;
  action: (body: any, success: string) => Promise<boolean>;
  onToast: (msg: string) => void;
}) {
  const [tab, setTab] = useState<"tasks" | "chat" | "history">("tasks");
  const [trackingMode, setTrackingMode] = useState<"auto" | "manual">("manual");
  const [simulatingOrderId, setSimulatingOrderId] = useState<string | null>(null);
  const [actionOrderId, setActionOrderId] = useState("");
  const [actionKind, setActionKind] = useState<
    "" | "weigh" | "reschedule" | "reassign" | "field" | "fail"
  >("");
  const [reason, setReason] = useState("");
  const [fieldCond, setFieldCond] = useState("Pelanggan tidak ada di lokasi");
  const [newDate, setNewDate] = useState(today);
  const [newSlot, setNewSlot] = useState("08.00–10.00");
  const [chatOrderId, setChatOrderId] = useState("");
  const simRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const profile = data.courierProfile;
  const isActive = profile ? profile.isActive !== false : true;
  const stats = data.courierStats || {
    todayEarnings: 0,
    totalEarnings: 0,
    todayCompleted: 0,
    totalCompleted: 0,
  };
  const tasks: any[] = data.courierTasks || [];
  const activeTasks = useMemo(
    () =>
      tasks
        .filter(
          (o) => !["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status),
        )
        .sort((a, b) => (a.routeOrder ?? 999) - (b.routeOrder ?? 999)),
    [tasks],
  );
  const completedTasks = useMemo(
    () =>
      tasks.filter((o) =>
        ["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status),
      ),
    [tasks],
  );

  const dailySummary = useMemo(() => {
    const map = new Map<string, { date: string; count: number; earnings: number }>();
    for (const o of completedTasks) {
      if (o.status !== "Selesai") continue;
      const d = o.officialDate || o.date;
      const cur = map.get(d) || { date: d, count: 0, earnings: 0 };
      cur.count += 1;
      cur.earnings += o.courierFee ?? 6000;
      map.set(d, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [completedTasks]);

  const stopSimulation = () => {
    if (simRef.current) {
      clearInterval(simRef.current);
      simRef.current = null;
    }
    setSimulatingOrderId(null);
  };

  useEffect(() => {
    return () => {
      if (simRef.current) clearInterval(simRef.current);
    };
  }, []);

  useEffect(() => {
    if (trackingMode !== "auto" || !isActive) return;
    if (!navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        fetch("/api/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "updateCourierLocation",
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          }),
        }).catch(() => {});
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 5000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [trackingMode, isActive]);

  function startRouteSimulation(o: any) {
    if (!isActive) {
      onToast("Akun Kurir dinonaktifkan oleh Admin.");
      return;
    }
    stopSimulation();
    setSimulatingOrderId(o.id);
    let step = 0;
    const totalSteps = 5;
    const startLat = (profile?.lastLat ?? o.lat - 0.008);
    const startLng = (profile?.lastLng ?? o.lng - 0.008);
    onToast("Simulasi rute bergerak dimulai menuju titik pelanggan…");

    simRef.current = setInterval(async () => {
      step += 1;
      const t = Math.min(1, step / totalSteps);
      const curLat = startLat + (o.lat - startLat) * t;
      const curLng = startLng + (o.lng - startLng) * t;
      await action(
        {
          action: "updateCourierLocation",
          lat: curLat,
          lng: curLng,
          orderId: o.id,
        },
        t >= 1
          ? "Simulasi tiba di lokasi (< 50 m)! Status otomatis diperbarui."
          : `Kurir bergerak mendekati lokasi (${Math.round(t * 100)}%)…`,
      );
      if (t >= 1) {
        stopSimulation();
      }
    }, 2200);
  }

  const unreadCount = (data.notifications || []).filter((n: any) => !n.isRead).length;

  return (
    <div className="admin-workspace">
      {!isActive && (
        <div
          className="panel"
          role="alert"
          style={{
            marginBottom: 16,
            background: "rgba(185, 28, 28, 0.1)",
            border: "1.5px solid rgba(185, 28, 28, 0.55)",
            color: "#7f1d1d",
            display: "flex",
            alignItems: "center",
            gap: 12,
          }}
        >
          <ShieldAlert size={24} />
          <div>
            <strong>
              Akun Kurir Dinonaktifkan oleh Admin — Anda tidak dapat menerima atau memproses penjemputan baru.
            </strong>
            <div className="small-text">
              Hubungi Admin/Owner jika akun Anda perlu diaktifkan kembali.
            </div>
          </div>
        </div>
      )}

      <section className="panel" style={{ marginBottom: 16 }}>
        <div className="row" style={{ gap: 12, flexWrap: "wrap" }}>
          <div>
            <span className="eyebrow">MITRA KURIR SAMPPICK</span>
            <h1 style={{ fontSize: "1.65rem", margin: "4px 0" }}>
              {profile?.name || data.user.name || "Kurir"}
            </h1>
            <p className="muted">
              Zona: <b>{profile?.zone || "Kota Padang"}</b> · Kendaraan:{" "}
              <b>{profile?.vehicle || "Motor Bak"}</b>
            </p>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <span className={"tag " + (isActive ? "green" : "")}>
              {isActive ? "AKTIF" : "NONAKTIF"}
            </span>
            <button
              type="button"
              className={"button " + (trackingMode === "auto" ? "primary" : "outline")}
              disabled={!isActive || busy}
              onClick={() =>
                setTrackingMode((m) => (m === "auto" ? "manual" : "auto"))
              }
            >
              <LocateFixed size={15} />
              {trackingMode === "auto"
                ? "Tracking Otomatis (GPS)"
                : "Mode Manual"}
            </button>
            {profile?.isSharingLocation && (
              <button
                type="button"
                className="button outline"
                disabled={busy}
                onClick={() =>
                  action(
                    { action: "stopCourierLocation" },
                    "Berbagi lokasi dihentikan.",
                  )
                }
              >
                Stop GPS
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="admin-kpi-grid" style={{ marginBottom: 18 }}>
        <div className="panel admin-kpi-card">
          <span className="eyebrow">PENDAPATAN HARI INI</span>
          <strong>{money(stats.todayEarnings)}</strong>
          <small>Akumulasi biaya kurir selesai hari ini</small>
        </div>
        <div className="panel admin-kpi-card">
          <span className="eyebrow">TOTAL AKUMULASI PENDAPATAN</span>
          <strong>{money(stats.totalEarnings)}</strong>
          <small>Dari {stats.totalCompleted} penjemputan selesai</small>
        </div>
        <div className="panel admin-kpi-card">
          <span className="eyebrow">PENJEMPUTAN HARI INI</span>
          <strong>{stats.todayCompleted}</strong>
          <small>Order selesai pada {today}</small>
        </div>
      </div>

      <div className="admin-subnav" role="tablist" aria-label="Menu Kurir">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "tasks"}
          className={"admin-tab " + (tab === "tasks" ? "active" : "")}
          onClick={() => setTab("tasks")}
        >
          <Truck size={15} />
          <span>Tugas Aktif ({activeTasks.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "chat"}
          className={"admin-tab " + (tab === "chat" ? "active" : "")}
          onClick={() => setTab("chat")}
        >
          <MessageSquare size={15} />
          <span>Chat &amp; Koordinasi</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "history"}
          className={"admin-tab " + (tab === "history" ? "active" : "")}
          onClick={() => setTab("history")}
        >
          <Wallet size={15} />
          <span>Riwayat &amp; Pendapatan ({completedTasks.length})</span>
        </button>
      </div>

      {tab === "tasks" && (
        <>
          {(data.notifications || []).length > 0 && (
            <section className="panel" style={{ marginBottom: 16 }}>
              <div className="section-heading">
                <h2>
                  <Bell size={16} style={{ display: "inline", marginRight: 6 }} />
                  Notifikasi Terbaru{" "}
                  {unreadCount > 0 && (
                    <span className="tag green">{unreadCount} baru</span>
                  )}
                </h2>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() =>
                      action(
                        { action: "readNotifications" },
                        "Notifikasi ditandai sudah dibaca.",
                      )
                    }
                  >
                    Tandai dibaca
                  </button>
                )}
              </div>
              <div className="transactions">
                {(data.notifications || []).slice(0, 4).map((n: any) => (
                  <div className="transaction" key={n.id}>
                    <div>
                      <b>
                        {n.title} {!n.isRead && <span className="tag green">Baru</span>}
                      </b>
                      <small>
                        {n.message} · {shortDate(n.createdAt)}
                      </small>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {activeTasks.length === 0 ? (
            <div className="panel">
              <div className="empty compact">
                <Truck size={30} />
                <h3>Belum ada tugas penjemputan aktif</h3>
                <p>
                  Tugas baru akan muncul di sini setelah Admin menugaskan Anda.
                </p>
              </div>
            </div>
          ) : (
            <div className="cards-grid">
              {activeTasks.map((o, idx) => {
                const currentStageIdx = Math.max(0, stages.indexOf(o.status));
                return (
                  <section className="panel" key={o.id}>
                    <div className="row">
                      <span className="tag green">{o.status}</span>
                      <span className="tag">
                        Urutan #{o.routeOrder ?? idx + 1} · Upah{" "}
                        {money(o.courierFee ?? 6000)}
                      </span>
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(6, 1fr)",
                        gap: 4,
                        margin: "12px 0",
                      }}
                    >
                      {stages.map((s, sIdx) => (
                        <div
                          key={s}
                          title={s}
                          style={{
                            height: 6,
                            borderRadius: 99,
                            background:
                              sIdx <= currentStageIdx
                                ? "#2c7351"
                                : "rgba(120,131,124,0.22)",
                          }}
                        />
                      ))}
                    </div>

                    <h3>SP-{o.id.slice(0, 8)}</h3>
                    <p className="muted">{o.address}</p>
                    <p>
                      <b>Jadwal:</b> {o.officialDate || o.date} ·{" "}
                      {o.officialSlot || o.slot} WIB
                    </p>
                    <p>
                      <b>Pelanggan:</b> {o.customer?.name} ·{" "}
                      <a href={`tel:${o.customer?.phone}`}>
                        {o.customer?.phone}
                      </a>
                    </p>

                    <div style={{ margin: "10px 0" }}>
                      <MapView
                        lat={o.lat}
                        lng={o.lng}
                        courierLat={profile?.lastLat ?? null}
                        courierLng={profile?.lastLng ?? null}
                        courierLabel={profile?.name || "Kurir"}
                      />
                    </div>

                    {o.weighingStatus === "submitted" && (
                      <div className="tag" style={{ marginBottom: 8 }}>
                        Timbangan sudah dikirim · Menunggu verifikasi Admin
                      </div>
                    )}
                    {o.weighingStatus === "pending_customer" && (
                      <div className="tag" style={{ marginBottom: 8 }}>
                        Menunggu pelanggan menyetujui harga baru
                      </div>
                    )}

                    <div className="row" style={{ gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                      {o.status === "Dikonfirmasi" && (
                        <button
                          type="button"
                          className="button primary"
                          disabled={!isActive || busy}
                          onClick={() =>
                            action(
                              {
                                action: "operate",
                                orderId: o.id,
                                status: "Menuju lokasi",
                              },
                              "Status: Menuju lokasi.",
                            )
                          }
                        >
                          Berangkat ke Lokasi
                        </button>
                      )}

                      {o.status === "Menuju lokasi" && (
                        <>
                          <button
                            type="button"
                            className="button primary"
                            disabled={!isActive || busy}
                            onClick={() =>
                              action(
                                {
                                  action: "operate",
                                  orderId: o.id,
                                  status: "Sampah diambil",
                                },
                                "Status: Sampah diambil.",
                              )
                            }
                          >
                            Tiba &amp; Ambil Sampah
                          </button>
                          <button
                            type="button"
                            className="button outline"
                            disabled={!isActive || busy || simulatingOrderId === o.id}
                            onClick={() => startRouteSimulation(o)}
                          >
                            <Navigation size={14} />
                            {simulatingOrderId === o.id
                              ? "Simulasi Bergerak…"
                              : "Simulasi Rute Bergerak"}
                          </button>
                        </>
                      )}

                      {["Sampah diambil", "Penimbangan"].includes(o.status) &&
                        o.weighingStatus !== "pending_customer" && (
                          <button
                            type="button"
                            className="button primary"
                            disabled={!isActive || busy}
                            onClick={() => {
                              setActionOrderId(o.id);
                              setActionKind("weigh");
                            }}
                          >
                            <Scale size={14} /> Input Timbangan Ulang
                          </button>
                        )}

                      <button
                        type="button"
                        className="button outline"
                        disabled={!isActive || busy}
                        onClick={() => {
                          setChatOrderId(o.id);
                          setTab("chat");
                        }}
                      >
                        <MessageSquare size={14} /> Chat
                      </button>

                      <button
                        type="button"
                        className="button outline"
                        disabled={!isActive || busy}
                        onClick={() => {
                          setActionOrderId(o.id);
                          setActionKind("field");
                          setFieldCond("Pelanggan tidak ada di lokasi");
                          setReason("");
                        }}
                      >
                        Kondisi Lapangan
                      </button>

                      <button
                        type="button"
                        className="button outline"
                        disabled={!isActive || busy}
                        onClick={() => {
                          setActionOrderId(o.id);
                          setActionKind("reschedule");
                          setNewDate(o.officialDate || o.date || today);
                          setNewSlot(o.officialSlot || o.slot || "08.00–10.00");
                          setReason("");
                        }}
                      >
                        Req Ganti Jadwal
                      </button>

                      <button
                        type="button"
                        className="button outline"
                        disabled={!isActive || busy}
                        onClick={() => {
                          setActionOrderId(o.id);
                          setActionKind("reassign");
                          setReason("");
                        }}
                      >
                        Req Ganti Kurir
                      </button>

                      <button
                        type="button"
                        className="button outline"
                        disabled={!isActive || busy}
                        onClick={() => {
                          setActionOrderId(o.id);
                          setActionKind("fail");
                          setReason("");
                        }}
                      >
                        <AlertTriangle size={14} /> Gagal Jemput
                      </button>
                    </div>

                    {actionOrderId === o.id && actionKind === "weigh" && (
                      <form
                        style={{
                          marginTop: 14,
                          paddingTop: 12,
                          borderTop: "1px solid rgba(120,131,124,0.2)",
                          display: "grid",
                          gap: 10,
                        }}
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const f = new FormData(e.currentTarget);
                          const items = (o.items || []).map((i: any) => ({
                            materialId: i.materialId,
                            weight: Number(f.get(i.materialId)),
                          }));
                          const ok = await action(
                            {
                              action: "submitWeighing",
                              orderId: o.id,
                              items,
                            },
                            "Hasil timbangan ulang dikirim ke Admin untuk verifikasi.",
                          );
                          if (ok) {
                            setActionOrderId("");
                            setActionKind("");
                          }
                        }}
                      >
                        <strong>Input Berat Aktual Hasil Penimbangan Ulang (kg)</strong>
                        {(o.items || []).map((i: any) => (
                          <label className="field" key={i.id}>
                            {domainMaterials.find((m) => m.id === i.materialId)?.name ||
                              i.materialId}{" "}
                            (estimasi awal: {i.estimatedWeight} kg)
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
                        <div className="row" style={{ gap: 8 }}>
                          <button className="button primary" disabled={!isActive || busy}>
                            Kirim ke Admin
                          </button>
                          <button
                            type="button"
                            className="button outline"
                            onClick={() => {
                              setActionOrderId("");
                              setActionKind("");
                            }}
                          >
                            Tutup
                          </button>
                        </div>
                      </form>
                    )}

                    {actionOrderId === o.id && actionKind && actionKind !== "weigh" && (
                      <form
                        style={{
                          marginTop: 14,
                          paddingTop: 12,
                          borderTop: "1px solid rgba(120,131,124,0.2)",
                          display: "grid",
                          gap: 10,
                        }}
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (reason.trim().length < 5) {
                            onToast("Isi alasan/keterangan minimal 5 karakter.");
                            return;
                          }
                          let ok = false;
                          if (actionKind === "reschedule") {
                            ok = await action(
                              {
                                action: "proposeSchedule",
                                orderId: o.id,
                                proposedDate: newDate,
                                proposedSlot: newSlot,
                                reason: reason.trim(),
                              },
                              "Usulan ganti jadwal dikirim (menunggu ACC).",
                            );
                          } else if (actionKind === "reassign") {
                            ok = await action(
                              {
                                action: "requestCourierChange",
                                orderId: o.id,
                                reason: reason.trim(),
                              },
                              "Permintaan ganti kurir dikirim (menunggu ACC Owner).",
                            );
                          } else if (actionKind === "field") {
                            ok = await action(
                              {
                                action: "reportFieldIssue",
                                orderId: o.id,
                                condition: fieldCond,
                                note: reason.trim(),
                              },
                              "Kondisi lapangan dilaporkan ke Owner & Pelanggan.",
                            );
                          } else {
                            ok = await action(
                              {
                                action: "failPickup",
                                orderId: o.id,
                                reason: reason.trim(),
                              },
                              "Penjemputan ditandai Gagal jemput.",
                            );
                          }
                          if (ok) {
                            setActionOrderId("");
                            setActionKind("");
                            setReason("");
                          }
                        }}
                      >
                        <strong>
                          {actionKind === "reschedule"
                            ? "Usulkan Ganti Jadwal (Menunggu ACC)"
                            : actionKind === "reassign"
                              ? "Minta Penggantian Kurir (Menunggu ACC Owner)"
                              : actionKind === "field"
                                ? "Laporkan Kondisi Lapangan"
                                : "Tandai Gagal Jemput"}
                        </strong>
                        {actionKind === "field" && (
                          <label className="field">
                            Kondisi di lokasi
                            <select
                              value={fieldCond}
                              onChange={(e) => setFieldCond(e.target.value)}
                            >
                              <option value="Pelanggan tidak ada di lokasi">
                                Pelanggan tidak ada di lokasi
                              </option>
                              <option value="Berat / jenis sampah tidak sesuai">
                                Berat / jenis sampah tidak sesuai
                              </option>
                              <option value="Akses lokasi tertutup / sulit dijangkau">
                                Akses lokasi tertutup / sulit dijangkau
                              </option>
                              <option value="Kendala lapangan lainnya">
                                Kendala lapangan lainnya
                              </option>
                            </select>
                          </label>
                        )}
                        {actionKind === "reschedule" && (
                          <div className="two-fields">
                            <label className="field">
                              Tanggal baru
                              <input
                                type="date"
                                min={today}
                                value={newDate}
                                onChange={(e) => setNewDate(e.target.value)}
                                required
                              />
                            </label>
                            <label className="field">
                              Slot waktu (WIB)
                              <select
                                value={newSlot}
                                onChange={(e) => setNewSlot(e.target.value)}
                              >
                                {[
                                  "08.00–10.00",
                                  "10.00–12.00",
                                  "13.00–15.00",
                                  "15.00–17.00",
                                ].map((s) => (
                                  <option key={s}>{s}</option>
                                ))}
                              </select>
                            </label>
                          </div>
                        )}
                        <label className="field">
                          Alasan / Keterangan (min. 5 karakter)
                          <textarea
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            minLength={5}
                            maxLength={300}
                            required
                            placeholder="Tuliskan keterangan singkat…"
                          />
                        </label>
                        <div className="row" style={{ gap: 8 }}>
                          <button className="button primary" disabled={!isActive || busy}>
                            Kirim
                          </button>
                          <button
                            type="button"
                            className="button outline"
                            onClick={() => {
                              setActionOrderId("");
                              setActionKind("");
                              setReason("");
                            }}
                          >
                            Tutup
                          </button>
                        </div>
                      </form>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === "chat" && (
        <RoleChatPanel
          role="courier"
          currentUserId={data.user?.id || ""}
          privateChats={data.privateChats || []}
          orders={tasks}
          busy={busy}
          action={action}
          initialOrderId={chatOrderId}
        />
      )}

      {tab === "history" && (
        <div className="admin-two-col">
          <section className="panel">
            <h2>Rekor Harian Penjemputan &amp; Upah</h2>
            {dailySummary.length === 0 ? (
              <p className="muted">Belum ada penjemputan selesai.</p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Tanggal</th>
                      <th>Jemput Selesai</th>
                      <th>Pendapatan Kurir</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dailySummary.map((row) => (
                      <tr key={row.date}>
                        <td>{row.date}</td>
                        <td>{row.count} order</td>
                        <td>
                          <b>{money(row.earnings)}</b>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="panel">
            <h2>Riwayat Tugas Selesai / Batal</h2>
            {completedTasks.length === 0 ? (
              <p className="muted">Belum ada riwayat tugas.</p>
            ) : (
              <div className="transactions">
                {completedTasks.map((o) => (
                  <div className="transaction" key={o.id}>
                    <span className="transaction-icon">
                      <History size={16} />
                    </span>
                    <div>
                      <b>
                        SP-{o.id.slice(0, 8)} · {o.status}
                      </b>
                      <small>
                        {o.officialDate || o.date} ({o.officialSlot || o.slot}) ·{" "}
                        {o.customer?.name} · {o.actualWeight || 0} kg
                      </small>
                    </div>
                    <strong>
                      {o.status === "Selesai" ? money(o.courierFee ?? 6000) : "-"}
                    </strong>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
