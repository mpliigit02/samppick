"use client";
import { keepBooking, takeBooking } from "../lib/booking-draft";
import { AccountEntry } from "./account-entry";
import dynamic from "next/dynamic";
import { ScheduleStrip } from "./schedule-strip";
import { HomeMotion, MaterialDeck } from "./deck";

const MapView = dynamic(
  () => import("@/components/google-map-view").then((m) => m.GoogleMapView),
  {
    ssr: false,
    loading: () => <div className="map" style={{ minHeight: 270 }} />,
  },
);
const DashboardInsights = dynamic(
  () =>
    import("@/components/dashboard-insights").then((m) => m.DashboardInsights),
  { ssr: false },
);
const TeamProfile = dynamic(
  () => import("@/components/team-profile").then((m) => m.TeamProfile),
  { ssr: false },
);
const AdminWorkspace = dynamic(
  () => import("@/components/admin-workspace").then((m) => m.AdminWorkspace),
  { ssr: false },
);
import { useEffect, useState, useRef } from "react";
import {
  LayoutDashboard,
  Truck,
  MapPin,
  CalendarDays,
  Layers,
  Wallet,
  History,
  BookOpen,
  Target,
  LogOut,
  Menu,
  X,
  ArrowUpRight,
  Leaf,
  Package,
  Recycle,
  Check,
  Plus,
  Minus,
  LocateFixed,
  Search,
  Download,
  RefreshCw,
  User,
  ChevronRight,
  ExternalLink,
  CheckCircle2,
  Clock,
  HelpCircle,
  Bell,
  Send,
  Smartphone,
  Users,
} from "lucide-react";
import {
  materials,
  missions,
  estimate,
  missionProgress,
  stages,
} from "../lib/domain";
const money = (n: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);
const date = (s: string) =>
  new Date(s).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
const nav = [
  ["dashboard", "Ringkasan", LayoutDashboard],
  ["booking", "Pesan penjemputan", Truck],
  ["tracking", "Lacak pesanan", MapPin],
  ["schedule", "Jadwal saya", CalendarDays],
  ["catalog", "Katalog sampah", Layers],
  ["missions", "Misi lingkungan", Target],
  ["wallet", "SampWallet", Wallet],
  ["history", "Riwayat", History],
  ["education", "Panduan & bantuan", BookOpen],
  ["team", "Profil Tim", Users],
] as const;
const fresh = {
  user: { name: "", phone: "", address: "", quizPassed: 0 },
  operatorQueue: [],
  operatorTickets: [],
  orders: [],
  claims: [],
  ledger: [],
  tickets: [],
  notifications: [],
  ewalletTransactions: [],
  points: 0,
  balance: 0,
};
export default function SampPick({
  initialPage = "dashboard",
  hasSession = true,
}: {
  initialPage?: string;
  hasSession?: boolean;
}) {
  const [page, setPage] = useState(initialPage),
    [data, setData] = useState<any>(fresh),
    [loading, setLoading] = useState(true),
    [auth, setAuth] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [loadError, setLoadError] = useState(""),
    [mobile, setMobile] = useState(false),
    [modal, setModal] = useState(""),
    [query, setQuery] = useState(""),
    [category, setCategory] = useState("Semua"),
    [selected, setSelected] = useState("");
  const [step, setStep] = useState(1),
    [service, setService] = useState("Terjadwal"),
    [weights, setWeights] = useState<Record<string, number>>({
      pet: 2,
      cardboard: 3,
    }),
    [address, setAddress] = useState(""),
    [notes, setNotes] = useState(""),
    [pickupDate, setPickupDate] = useState(""),
    [slot, setSlot] = useState("08.00–10.00"),
    [lat, setLat] = useState(-0.9471),
    [lng, setLng] = useState(100.4172),
    [accuracy, setAccuracy] = useState<number | null>(null),
    [pinConfirmed, setPinConfirmed] = useState(false),
    [gpsBusy, setGpsBusy] = useState(false),
    [requestKey, setRequestKey] = useState(""),
    [answers, setAnswers] = useState<string[]>(["", "", ""]),
    [confirmAction, setConfirmAction] = useState<any>(null);
  const [selectedDay, setSelectedDay] = useState("");
  const [courierActionOrderId, setCourierActionOrderId] = useState("");
  const [courierActionKind, setCourierActionKind] = useState<
    "" | "fail" | "reschedule" | "reassign" | "field" | "chat"
  >("");
  const [courierReason, setCourierReason] = useState("");
  const [courierFieldCond, setCourierFieldCond] = useState("Pelanggan tidak ada di lokasi");
  const [courierNewDate, setCourierNewDate] = useState("");
  const [courierNewSlot, setCourierNewSlot] = useState("08.00–10.00");
  const [courierChatTarget, setCourierChatTarget] = useState<"customer" | "operator">("customer");
  const [customerChatTarget, setCustomerChatTarget] = useState<"courier" | "operator">("operator");
  const [customerChatMsg, setCustomerChatMsg] = useState("");
  const prevUnreadRef = useRef<number | null>(null);
  const toast = (s: string) => {
    setMessage(s);
  };
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => setMessage(""), 6500);
      return () => clearTimeout(t);
    }
  }, [message]);
  async function refresh() {
    setLoadError("");
    try {
      const r = await fetch("/api/action");
      const d: any = await r.json();
      const url = new URL(window.location.href);
      const entry = url.searchParams.get("akses");
      if (r.status === 401) {
        if (entry) setModal(entry === "daftar" ? "signup" : "login");
        setAuth(false);
        setData(fresh);
      } else if (!r.ok) throw Error(d.error);
      else {
        if (entry === "daftar")
          toast("Akun SampPick ini sudah terdaftar. Selamat datang kembali.");
        setData(d);
        setAuth(true);
        setAddress((previous) => previous || d.user.address || "");
      }
      if (entry) {
        url.searchParams.delete("akses");
        window.history.replaceState(
          null,
          "",
          url.pathname + url.search + url.hash,
        );
      }
    } catch (e: any) {
      setLoadError(e.message || "Koneksi gagal. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    if (hasSession) {
      refresh();
    } else {
      const url = new URL(window.location.href);
      const entry = url.searchParams.get("akses");
      if (entry) {
        setModal(entry === "daftar" ? "signup" : "login");
        url.searchParams.delete("akses");
        window.history.replaceState(null, "", url.pathname + url.search + url.hash);
      }
      setLoading(false);
    }
    const isBookingReturn = location.hash === "#booking" && new URLSearchParams(location.search).has("akses");
    const draft = isBookingReturn ? takeBooking() : undefined;
    if (draft) {
      setStep(draft.step);
      setService(draft.service);
      setWeights(draft.weights);
      setAddress(draft.address);
      setNotes(draft.notes);
      setPickupDate(draft.pickupDate);
      setSlot(draft.slot);
      setLat(draft.lat);
      setLng(draft.lng);
      setAccuracy(draft.accuracy);
      setPinConfirmed(draft.pinConfirmed);
      setRequestKey(draft.requestKey);
    } else setRequestKey(crypto.randomUUID());
    const sync = () => {
      const hash = location.hash.slice(1);
      if (!hash && initialPage !== "dashboard") {
        setPage(initialPage);
        return;
      }
      if (
        !hash ||
        nav.some((n) => n[0] === hash) ||
        hash === "operations" ||
        hash === "courier"
      ) {
        setPage(hash || initialPage || "dashboard");
        setMobile(false);
        window.scrollTo({ top: 0, behavior: "instant" });
      }
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  useEffect(() => {
    if (!loading && page === "operations" && data.user.role !== "operator") {
      window.history.replaceState(null, "", "#dashboard");
      setPage("dashboard");
    }
    if (!loading && page === "courier" && data.user.role !== "courier") {
      window.history.replaceState(null, "", "#dashboard");
      setPage("dashboard");
    }
    if (!loading && auth && data.user.role === "operator" && page !== "operations") {
      window.history.replaceState(null, "", "#operations");
      setPage("operations");
    }
    if (!loading && auth && data.user.role === "courier" && page !== "courier") {
      window.history.replaceState(null, "", "#courier");
      setPage("courier");
    }
  }, [loading, auth, page, data.user.role]);
  function go(p: string) {
    setPage(p);
    location.hash = p;
    setMobile(false);
    setQuery("");
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  async function action(body: any, success: string) {
    if (!auth) {
      setModal("login");
      return false;
    }
    setBusy(true);
    try {
      const r = await fetch("/api/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const d: any = await r.json();
      if (!r.ok) throw Error(d.error);
      setData(d);
      toast(success);
      return true;
    } catch (e: any) {
      toast(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  const [geoResults, setGeoResults] = useState<
    { label: string; lat: number; lng: number }[]
  >([]),
    [geoBusy, setGeoBusy] = useState(false),
    [ewKind, setEwKind] = useState<"redeem_points" | "withdraw_cash">(
      "redeem_points",
    ),
    [ewProvider, setEwProvider] = useState<
      "GoPay" | "OVO" | "DANA" | "ShopeePay"
    >("GoPay"),
    [ewPhone, setEwPhone] = useState(""),
    [ewAmount, setEwAmount] = useState("100");
  const unreadCount = (data.notifications || []).filter(
    (n: any) => !n.isRead,
  ).length;

  useEffect(() => {
    if (data.user?.phone && !ewPhone) {
      setEwPhone(data.user.phone);
    }
  }, [data.user?.phone, ewPhone]);

  useEffect(() => {
    if (!auth) {
      prevUnreadRef.current = null;
      return;
    }
    if (prevUnreadRef.current !== null && unreadCount > prevUnreadRef.current) {
      try {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (Ctx) {
          const ctx = new Ctx();
          const now = ctx.currentTime;
          [880, 1174.66].forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, now + i * 0.11);
            gain.gain.setValueAtTime(0.08, now + i * 0.11);
            gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.18);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + i * 0.11);
            osc.stop(now + i * 0.11 + 0.2);
          });
        }
      } catch {
        // ignore audio context block before user gesture
      }
    }
    prevUnreadRef.current = unreadCount;
  }, [auth, unreadCount]);

  useEffect(() => {
    if (!auth) return;
    const syncLatest = () => {
      if (document.visibilityState === "visible") {
        fetch("/api/action")
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (d && !d.error && d.user) setData(d);
          })
          .catch(() => {});
      }
    };
    const timer = setInterval(syncLatest, 3000);
    window.addEventListener("focus", syncLatest);
    document.addEventListener("visibilitychange", syncLatest);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", syncLatest);
      document.removeEventListener("visibilitychange", syncLatest);
    };
  }, [auth]);

  async function searchAddressOnMap(q: string) {
    const trimmed = q.trim();
    if (trimmed.length < 4) {
      setGeoResults([]);
      return;
    }
    setGeoBusy(true);
    try {
      const r = await fetch(`/api/geocode?q=${encodeURIComponent(trimmed)}`);
      const d: any = await r.json();
      if (Array.isArray(d.results) && d.results.length > 0) {
        setGeoResults(d.results);
        setLat(d.results[0].lat);
        setLng(d.results[0].lng);
        setAccuracy(null);
        setPinConfirmed(true);
      } else {
        setGeoResults([]);
      }
    } catch {
      // ignore transient network errors during typing
    } finally {
      setGeoBusy(false);
    }
  }

  async function reverseFillAddress(
    latVal: number,
    lngVal: number,
    overwrite: boolean,
  ) {
    try {
      const r = await fetch(`/api/geocode?lat=${latVal}&lng=${lngVal}`);
      const d: any = await r.json();
      if (d.address) {
        setAddress((prev) => (overwrite || !prev.trim() ? d.address : prev));
      }
    } catch {
      // ignore
    }
  }

  const autoGeoRequested = useRef(false);
  useEffect(() => {
    if (!auth || autoGeoRequested.current) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) return;
    autoGeoRequested.current = true;
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLat(p.coords.latitude);
        setLng(p.coords.longitude);
        setAccuracy(p.coords.accuracy);
        setPinConfirmed(true);
        reverseFillAddress(p.coords.latitude, p.coords.longitude, false);
      },
      () => {
        // User denied or device location unavailable; manual address search remains usable.
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  }, [auth]);
  function gps() {
    if (!navigator.geolocation) {
      toast("GPS tidak didukung. Ketik alamatmu untuk mencari di peta.");
      return;
    }
    setGpsBusy(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLat(p.coords.latitude);
        setLng(p.coords.longitude);
        setAccuracy(p.coords.accuracy);
        setPinConfirmed(true);
        setGpsBusy(false);
        reverseFillAddress(p.coords.latitude, p.coords.longitude, true);
        toast("Lokasi GPS & alamat berhasil diperbarui.");
      },
      () => {
        setGpsBusy(false);
        toast("Lokasi tidak dapat diakses. Izinkan GPS atau ketik alamatmu.");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }
  const items = Object.entries(weights)
    .filter(([, w]) => w > 0)
    .map(([materialId, weight]) => ({ materialId, weight }));
  const calc = estimate(items),
    fee = service === "Reguler" ? 15000 : 12000;
  const completed = data.orders.filter((o: any) => o.status === "Selesai"),
    active = data.orders.filter(
      (o: any) => !["Selesai", "Dibatalkan"].includes(o.status),
    );
  const totalWeight = completed.reduce(
    (a: number, o: any) => a + o.actualWeight,
    0,
  );
  const tracked =
    data.orders.find((o: any) => o.id === selected) ||
    active[0] ||
    data.orders[0];
  const level = Math.floor(data.points / 500) + 1,
    levelProgress = data.points % 500;
  useEffect(() => {
    if (!modal && !confirmAction) return;
    const previous = document.activeElement as HTMLElement;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        setModal("");
        setConfirmAction(null);
      }
      if (e.key === "Tab") {
        const elements = Array.from(
          document.querySelectorAll<HTMLElement>(
            ".modal button:not(:disabled),.modal a,.modal input,.modal textarea,.modal select",
          ),
        );
        const first = elements[0],
          last = elements[elements.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", handler);
    return () => {
      document.removeEventListener("keydown", handler);
      previous?.focus();
    };
  }, [modal, confirmAction, busy]);
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
  function exportCsv() {
    if (!auth) {
      setModal("login");
      return;
    }
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines: string[] = [
      "LAPORAN DATA SAMPPICK",
      `Nama,${esc(data.user.name)}`,
      `Email,${esc(data.user.email)}`,
      `No HP,${esc(data.user.phone)}`,
      `Saldo Tunai,${data.balance}`,
      `SampPoints,${data.points}`,
      "",
      "RIWAYAT PESANAN PENJEMPUTAN",
      "Kode,Layanan,Tanggal,Slot,Status,Alamat,Berat Aktual (kg),Hasil Tunai (Rp),SampPoints",
      ...(data.orders || []).map((o: any) =>
        [
          `SP-${o.id.slice(0, 8).toUpperCase()}`,
          o.service,
          o.officialDate || o.date,
          o.officialSlot || o.slot,
          o.status,
          o.address,
          o.actualWeight || 0,
          o.actualCash || 0,
          o.actualPoints || 0,
        ]
          .map(esc)
          .join(","),
      ),
      "",
      "AKTIVITAS DOMPET SAMPWALLET",
      "Tanggal,Keterangan,Poin,Tunai (Rp)",
      ...(data.ledger || []).map((l: any) =>
        [date(l.createdAt), l.title, l.points, l.cash].map(esc).join(","),
      ),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const u = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = u;
    a.download = "SampPick-data-saya.csv";
    a.click();
    URL.revokeObjectURL(u);
  }

  function exportPdf() {
    if (!auth) {
      setModal("login");
      return;
    }
    const w = window.open("", "_blank", "width=840,height=900");
    if (!w) {
      toast("Izinkan pop-up browser untuk mencetak/menyimpan PDF.");
      return;
    }
    const orderRows = (data.orders || [])
      .map(
        (o: any) => `
        <tr>
          <td>SP-${o.id.slice(0, 8).toUpperCase()}</td>
          <td>${o.officialDate || o.date} (${o.officialSlot || o.slot})</td>
          <td>${o.status}</td>
          <td>${o.actualWeight || 0} kg</td>
          <td>${money(o.actualCash || 0)}</td>
        </tr>`,
      )
      .join("");
    const ledgerRows = (data.ledger || [])
      .map(
        (l: any) => `
        <tr>
          <td>${date(l.createdAt)}</td>
          <td>${l.title}</td>
          <td>${l.points || 0}</td>
          <td>${money(l.cash || 0)}</td>
        </tr>`,
      )
      .join("");
    w.document.write(`<!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Laporan Data SampPick - ${data.user.name || "Pengguna"}</title>
          <style>
            body { font-family: system-ui, sans-serif; padding: 28px; color: #1d281e; }
            h1 { margin: 0 0 4px; color: #2c7351; }
            h2 { margin: 22px 0 8px; font-size: 16px; }
            p { margin: 2px 0; font-size: 13px; color: #4a554c; }
            table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12px; }
            th, td { border: 1px solid #d5ddd2; padding: 7px 9px; text-align: left; }
            th { background: #f3f6f0; }
          </style>
        </head>
        <body>
          <h1>Laporan Aktivitas SampPick</h1>
          <p><b>Nama:</b> ${data.user.name || "-"} · <b>Email:</b> ${data.user.email || "-"} · <b>HP:</b> ${data.user.phone || "-"}</p>
          <p><b>Saldo Tunai:</b> ${money(data.balance)} · <b>SampPoints:</b> ${data.points} poin</p>
          <h2>Riwayat Pesanan Penjemputan</h2>
          <table>
            <thead><tr><th>Kode</th><th>Jadwal</th><th>Status</th><th>Berat</th><th>Hasil</th></tr></thead>
            <tbody>${orderRows || "<tr><td colspan='5'>Belum ada pesanan</td></tr>"}</tbody>
          </table>
          <h2>Aktivitas SampWallet</h2>
          <table>
            <thead><tr><th>Tanggal</th><th>Keterangan</th><th>Poin</th><th>Tunai</th></tr></thead>
            <tbody>${ledgerRows || "<tr><td colspan='4'>Belum ada aktivitas</td></tr>"}</tbody>
          </table>
          <script>window.onload = () => { window.print(); };</script>
        </body>
      </html>`);
    w.document.close();
  }
  const button = (label: string, p: string) => (
    <button className="button primary" onClick={() => go(p)}>
      {label}
    </button>
  );
  function orderCard(o: any) {
    return (
      <article className="order-card" key={o.id}>
        <div className="row">
          <span className={"tag " + (o.status === "Selesai" ? "green" : "")}>
            {o.status}
          </span>
          <small>SP-{o.id.slice(0, 8).toUpperCase()}</small>
        </div>
        <h3>
          {o.service} · {date(o.date + "T12:00:00+07:00")}
        </h3>
        <p>
          {o.items
            .map((i: any) => materials.find((m) => m.id === i.materialId)?.name)
            .join(", ")}
        </p>
        <div className="row">
          <span className="muted">{o.slot} WIB</span>
          <button
            className="text-button"
            onClick={() => {
              setSelected(o.id);
              go("tracking");
            }}
          >
            Detail pesanan <ChevronRight size={16} />
          </button>
        </div>
      </article>
    );
  }
  const masthead = (
    <header className="homebar">
      <a className="wordmark" href="#dashboard" aria-label="SampPick, beranda">
        <img src="/favicon.svg" alt="" />
        SampPick
      </a>
      {data.user.role !== "operator" && data.user.role !== "courier" && (
        <nav className="pill-nav" aria-label="Navigasi utama">
          <button
            aria-current={page === "dashboard" ? "page" : undefined}
            onClick={() => go("dashboard")}
          >
            Beranda
          </button>
          <button
            aria-current={page === "booking" ? "page" : undefined}
            onClick={() => go("booking")}
          >
            Penjemputan
          </button>
          <button
            aria-current={page === "catalog" ? "page" : undefined}
            onClick={() => go("catalog")}
          >
            Katalog
          </button>
          <button
            aria-current={page === "missions" ? "page" : undefined}
            onClick={() => go("missions")}
          >
            Misi
          </button>
          <button
            aria-current={page === "team" ? "page" : undefined}
            onClick={() => go("team")}
          >
            Profil Tim
          </button>
        </nav>
      )}
      <div className="entry-controls">
        {auth && (
          <button
            type="button"
            className="notif-btn"
            aria-label="Notifikasi"
            onClick={() => setModal("notifications")}
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="notif-badge">{unreadCount}</span>
            )}
          </button>
        )}
        {!auth && (
          <button className="register-btn" onClick={() => setModal("signup")}>
            Daftar
          </button>
        )}
        <button
          className="account-btn"
          onClick={() => setModal(auth ? "profile" : "login")}
        >
          <User size={17} />
          {auth ? "Profil saya" : "Masuk"}
        </button>
        <button
          className="menu-home"
          aria-expanded={mobile}
          aria-controls="site-navigation"
          onClick={() => setMobile(true)}
          aria-label="Buka navigasi"
        >
          <Menu size={22} />
        </button>
      </div>
    </header>
  );
  return (
    <div
      className={
        "app-shell " + (page === "dashboard" ? "home-shell" : "inner-shell")
      }
    >
      <aside
        id="site-navigation"
        aria-label="Menu SampPick"
        className={"sidebar " + (mobile ? "open" : "")}
      >
        <a className="brand" href="#dashboard" onClick={() => go("dashboard")}>
          <span className="brand-icon">
            <img src="/favicon.svg" width="43" height="43" alt="" />
          </span>
          <span>
            Samp<span className="brand-green">Pick</span>
            <small>Pilah. Jemput. Berdampak.</small>
          </span>
        </a>
        <div className="nav-caption">RUANG AKTIVITAS</div>
        <nav>
          {data.user.role !== "operator" && data.user.role !== "courier" &&
            nav.map(([id, label, Icon]) => (
              <button
                key={id}
                title={label}
                aria-label={label}
                aria-current={page === id ? "page" : undefined}
                className={"nav-link " + (page === id ? "active" : "")}
                onClick={() => go(id)}
              >
                <Icon size={19} />
                <span>{label}</span>
                {id === "tracking" && active.length > 0 && <b>{active.length}</b>}
                {id === "missions" && <span className="new-label">BARU</span>}
              </button>
            ))}
          {data.user.role === "operator" && (
            <button
              className={"nav-link " + (page === "operations" ? "active" : "")}
              title="Admin Operasional"
              aria-label="Admin Operasional"
              onClick={() => go("operations")}
            >
              <Truck size={19} />
              <span>Admin Operasional</span>
            </button>
          )}
          {data.user.role === "courier" && (
            <button
              className={"nav-link " + (page === "courier" ? "active" : "")}
              title="Tugas Hari Ini"
              aria-label="Tugas Hari Ini"
              onClick={() => go("courier")}
            >
              <Truck size={19} />
              <span>Tugas Hari Ini</span>
            </button>
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className="community-card">
            <Leaf size={25} />
            <h3>
              Hal kecil.
              <br />
              Dampak yang besar.
            </h3>
            <p>Mulai dari memilah sampah di rumahmu.</p>
            <button className="text-button" onClick={() => go("education")}>
              Pelajari caranya <ChevronRight size={15} />
            </button>
          </div>
          <button
            className="account"
            onClick={() => {
              setMobile(false);
              setModal(auth ? "profile" : "login");
            }}
          >
            <span className="avatar">
              {auth ? (
                (data.user.name || data.user.email || "S")
                  .slice(0, 2)
                  .toUpperCase()
              ) : (
                <User size={18} />
              )}
            </span>
            <span>
              <strong>
                {auth ? data.user.name || "Lengkapi profil" : "Tamu SampPick"}
              </strong>
              <small>
                {auth ? "Kelola akun saya" : "Masuk untuk simpan progres"}
              </small>
            </span>
          </button>
        </div>
      </aside>
      {mobile && (
        <button
          className="nav-overlay"
          aria-label="Tutup navigasi"
          onClick={() => setMobile(false)}
        />
      )}
      <div className="workspace">
        {page !== "dashboard" && masthead}
        <main data-section={page}>
          {loadError && (
            <div className="alert">
              {loadError}
              <button onClick={refresh}>Coba lagi</button>
            </div>
          )}
          {loading && (
            <div className="loading-pill" aria-live="polite">
              Menyinkronkan data…
            </div>
          )}
          <div key={page} className="page-stage">
            {page === "dashboard" && (
              <>
                <HomeMotion />
                <section className="editorial" aria-label="Beranda SampPick">
                  <div className="editorial-photo" aria-hidden="true" />
                  {masthead}
                  <div className="intro-copy">
                    <div className="field-label">
                      <span className="short-rule" /> PENJEMPUTAN SAMPAH · KOTA
                      PADANG
                    </div>
                    <h1>
                      Pilah dari
                      <br />
                      <em>rumah.</em>
                    </h1>
                    <p>
                      Jadwalkan penjemputan sampah terpilahmu dan lihat nilai
                      daur ulangnya di SampWallet.
                    </p>
                    <div className="intro-actions">
                      <button
                        className="main-cta"
                        onClick={() => go("booking")}
                      >
                        Pesan penjemputan
                      </button>
                      <button
                        className="quiet-cta"
                        onClick={() => go("tracking")}
                      >
                        Lacak pesanan
                      </button>
                    </div>
                  </div>
                  <div className="editorial-dock">
                    <section className="material-card">
                      <div
                        className="material-cover"
                        role="img"
                        aria-label="Kardus dan botol yang sudah dipilah"
                      />
                      <div className="deck-body">
                        <div className="field-label">PANDUAN PILAH</div>
                        <MaterialDeck />
                      </div>
                    </section>
                    <section className="impact-card">
                      <div className="field-label">DAMPAK SAYA</div>
                      <div className="impact-values">
                        <div>
                          <b>
                            {totalWeight.toLocaleString("id-ID")}{" "}
                            <small>kg</small>
                          </b>
                          <span>Sampah terkelola</span>
                        </div>
                        <button onClick={() => go("wallet")}>
                          <b>{money(data.balance)}</b>
                          <span>SampWallet</span>
                        </button>
                        <button onClick={() => go("wallet")}>
                          <b>{data.points.toLocaleString("id-ID")}</b>
                          <span>SampPoints</span>
                        </button>
                      </div>
                      <small className="pickup-count">
                        {completed.length} penjemputan terverifikasi
                      </small>
                    </section>
                    <button
                      className="journey-card"
                      onClick={() => go("missions")}
                    >
                      <span className="field-label">MISI LINGKUNGAN</span>
                      <strong>Level {level}</strong>
                      <progress
                        max={500}
                        value={levelProgress}
                        aria-label="Progres level"
                      />
                      <span>
                        {500 - levelProgress} poin ke level berikutnya
                      </span>
                    </button>
                  </div>
                </section>
                <div className="pilot">
                  <span className="tag">AREA RINTISAN</span>
                  <span>
                    Permintaan tercatat di sistem. Jadwal menunggu konfirmasi
                    operator; belum terhubung armada atau pembayaran eksternal.
                  </span>
                </div>
                <div className="dashboard-grid">
                  <section className="panel">
                    <div className="section-heading">
                      <div>
                        <h2>Penjemputan saya</h2>
                        <p>Semua perjalanan sampahmu, dalam pantauan.</p>
                      </div>
                      <button
                        className="text-button"
                        onClick={() => go("tracking")}
                      >
                        Lihat semua <ChevronRight size={16} />
                      </button>
                    </div>
                    {active.length ? (
                      active.slice(0, 2).map(orderCard)
                    ) : (
                      <div className="empty compact">
                        <span className="empty-icon">
                          <Truck size={30} />
                        </span>
                        <h3>Siap untuk penjemputan pertamamu?</h3>
                        <p>
                          Pilah sampah dari rumah, kami bantu catat sisanya.
                        </p>
                        {button("Atur penjemputan", "booking")}
                      </div>
                    )}
                  </section>
                  <section className="panel mission-highlight">
                    <div className="section-heading">
                      <div>
                        <span className="eyebrow">SIDE QUEST</span>
                        <h2>Misi kecil, dampak nyata</h2>
                      </div>
                      <Target size={22} />
                    </div>
                    <div className="quest-line">
                      <span className="quest-number">01</span>
                      <div>
                        <h3>{missions[0].title}</h3>
                        <p>Lengkapi profil untuk mulai perjalananmu.</p>
                        <span className="reward-text">+30 SampPoints</span>
                      </div>
                    </div>
                    <div className="quest-line">
                      <span className="quest-number">02</span>
                      <div>
                        <h3>{missions[1].title}</h3>
                        <p>Tantang pengetahuan pilah sampahmu.</p>
                        <span className="reward-text">+50 SampPoints</span>
                      </div>
                    </div>
                    <button
                      className="button outline full"
                      onClick={() => go("missions")}
                    >
                      Jelajahi semua misi
                    </button>
                  </section>
                </div>
                <section className="education-banner">
                  <span className="edu-icon">
                    <Layers size={28} />
                  </span>
                  <div>
                    <span className="eyebrow">PILAH DULU, BARU JEMPUT</span>
                    <h3>
                      Botol bersih, kardus kering. Nilainya jadi lebih berarti.
                    </h3>
                    <p>Kenali sampah yang diterima dan cara menyiapkannya.</p>
                  </div>
                  <button
                    className="button outline"
                    onClick={() => go("education")}
                  >
                    Buka panduan
                  </button>
                </section>
                <DashboardInsights
                  orders={data.orders}
                  totalWeight={totalWeight}
                  onNavigate={go}
                />
              </>
            )}
            {page === "booking" && (
              <>
                <Heading
                  metric={step + " / 3"}
                  metricLabel="Tahap pemesanan"
                  eyebrow="LAYANAN JEMPUT · KOTA PADANG"
                  title="Pesan penjemputan"
                  desc="Pilih material, tentukan titik jemput, lalu periksa permintaanmu."
                />
                <div className="wizard-steps">
                  {["Pilih sampah", "Lokasi & jadwal", "Periksa pesanan"].map(
                    (s, i) => (
                      <div
                        className={
                          step === i + 1
                            ? "current"
                            : step > i + 1
                              ? "done"
                              : ""
                        }
                        key={s}
                      >
                        <span>
                          {step > i + 1 ? <Check size={15} /> : i + 1}
                        </span>
                        {s}
                      </div>
                    ),
                  )}
                </div>
                <div className="booking-grid">
                  <section className="panel booking-panel">
                    <div key={step} className="step-stage">
                      {step === 1 ? (
                        <>
                          <h2>Apa yang ingin kamu daur ulang?</h2>
                          <p className="muted">
                            Pilih jenis dan perkiraan beratnya. Hasil akhir
                            mengikuti penimbangan petugas.
                          </p>
                          <div className="material-choices">
                            {materials.map((m) => (
                              <div
                                className={
                                  "material-choice " +
                                  (weights[m.id] > 0 ? "chosen" : "")
                                }
                                key={m.id}
                              >
                                <label>
                                  <input
                                    type="checkbox"
                                    checked={!!weights[m.id]}
                                    onChange={(e) =>
                                      setWeights({
                                        ...weights,
                                        [m.id]: e.target.checked ? 1 : 0,
                                      })
                                    }
                                  />
                                  <img
                                    className="choice-photo"
                                    src={"/materials/" + m.id + ".webp"}
                                    width="48"
                                    height="48"
                                    alt=""
                                  />
                                  <span>
                                    <b>{m.name}</b>
                                    <small>{money(m.price)} / kg</small>
                                  </span>
                                </label>
                                {weights[m.id] > 0 && (
                                  <label className="weight-input">
                                    <input
                                      aria-label={"Berat " + m.name}
                                      type="number"
                                      min="0.1"
                                      max="100"
                                      step="0.1"
                                      value={weights[m.id]}
                                      onChange={(e) =>
                                        setWeights({
                                          ...weights,
                                          [m.id]: Number(e.target.value),
                                        })
                                      }
                                    />{" "}
                                    kg
                                  </label>
                                )}
                              </div>
                            ))}
                          </div>
                          <div className="info-note">
                            Belum menerima limbah medis, baterai, atau sampah
                            B3. Hubungi pengelola limbah berizin untuk
                            penanganannya.
                          </div>
                        </>
                      ) : step === 2 ? (
                        <>
                          <h2>Tentukan lokasi & jadwal</h2>
                          <label className="field">
                            Alamat lengkap penjemputan
                            <div className="address-search-row">
                              <textarea
                                value={address}
                                onChange={(e) => setAddress(e.target.value)}
                                placeholder="Ketik nama jalan, nomor rumah, kelurahan, atau patokan (contoh: Jl. Prof. Dr. Hamka, Tabing, Padang)"
                                minLength={10}
                                maxLength={500}
                              />
                              <button
                                type="button"
                                className="button outline address-find-btn"
                                disabled={geoBusy || address.trim().length < 4}
                                onClick={() => searchAddressOnMap(address)}
                              >
                                <Search size={15} />
                                {geoBusy ? "Mencari…" : "Cari di Peta"}
                              </button>
                            </div>
                          </label>
                          {geoResults.length > 0 && (
                            <div
                              className="geo-suggestions"
                              role="listbox"
                              aria-label="Pilih alamat di peta"
                            >
                              {geoResults.map((item, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  className="geo-suggestion-item"
                                  onClick={() => {
                                    setAddress(item.label);
                                    setLat(item.lat);
                                    setLng(item.lng);
                                    setAccuracy(null);
                                    setPinConfirmed(true);
                                    setGeoResults([]);
                                    toast(
                                      "Pin peta disesuaikan ke alamat terpilih.",
                                    );
                                  }}
                                >
                                  <MapPin size={14} />
                                  <span>{item.label}</span>
                                </button>
                              ))}
                            </div>
                          )}
                          <div className="row map-heading">
                            <b>
                              Pratinjau Google Maps (otomatis mengikuti alamat /
                              GPS)
                            </b>
                            <button
                              type="button"
                              className="text-button"
                              disabled={gpsBusy}
                              onClick={gps}
                            >
                              <LocateFixed size={16} />
                              {gpsBusy ? "Mencari lokasi…" : "Gunakan GPS"}
                            </button>
                          </div>
                          <MapView
                            lat={lat}
                            lng={lng}
                            accuracy={accuracy}
                            onChange={(a, b) => {
                              setLat(a);
                              setLng(b);
                              setAccuracy(null);
                              setPinConfirmed(true);
                              reverseFillAddress(a, b, false);
                            }}
                          />
                          <p className="small-text">
                            Ketik alamat lalu klik <b>Cari di Peta</b> atau
                            gunakan <b>GPS</b> — peta akan otomatis mengikuti
                            lokasimu seperti layanan antar-jemput.
                          </p>
                          <label className="check-field">
                            <input
                              type="checkbox"
                              checked={pinConfirmed}
                              onChange={(e) =>
                                setPinConfirmed(e.target.checked)
                              }
                            />
                            Alamat & titik penjemputan sudah sesuai.
                          </label>
                          <div className="two-fields">
                            <label className="field">
                              Layanan
                              <select
                                value={service}
                                onChange={(e) => {
                                  const nextService = e.target.value;
                                  setService(nextService);
                                  if (nextService === "Reguler" && !pickupDate) {
                                    setPickupDate(today);
                                  }
                                }}
                              >
                                <option>Terjadwal</option>
                                <option>Reguler</option>
                              </select>
                            </label>
                            <label className="field">
                              Tanggal
                              <input
                                type="date"
                                min={today}
                                value={pickupDate}
                                onChange={(e) => setPickupDate(e.target.value)}
                              />
                            </label>
                          </div>
                          <label className="field">
                            Rentang waktu (WIB)
                            <select
                              value={slot}
                              onChange={(e) => setSlot(e.target.value)}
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
                          <label className="field">
                            Catatan akses (opsional)
                            <textarea
                              value={notes}
                              onChange={(e) => setNotes(e.target.value)}
                              maxLength={500}
                              placeholder="Contoh: pagar hijau, sampah di teras depan"
                            />
                          </label>
                        </>
                      ) : (
                        <>
                          <h2>Periksa sekali lagi</h2>
                          <div className="review-box">
                            <span className="tag green">{service}</span>
                            <h3>{address}</h3>
                            <p>
                              {date(pickupDate + "T12:00:00+07:00")} · {slot}{" "}
                              WIB
                            </p>
                            <p>{notes || "Tanpa catatan tambahan"}</p>
                            <small>
                              {lat.toFixed(5)}, {lng.toFixed(5)} ·{" "}
                              {accuracy
                                ? `GPS ±${Math.round(accuracy)} m`
                                : "Pin dipilih manual"}
                            </small>
                          </div>
                          {items.map((i) => (
                            <div className="summary-row" key={i.materialId}>
                              <span>
                                {
                                  materials.find((m) => m.id === i.materialId)
                                    ?.name
                                }
                              </span>
                              <b>{i.weight} kg</b>
                            </div>
                          ))}
                          <div className="info-note">
                            Permintaan menunggu konfirmasi operator. Saldo dan
                            poin belum dikreditkan hingga penimbangan
                            diverifikasi. Estimasi tidak menjamin harga akhir
                            atau ketersediaan armada.
                          </div>
                        </>
                      )}
                      <div className="wizard-actions">
                        {step > 1 ? (
                          <button
                            className="button outline"
                            onClick={() => setStep(step - 1)}
                          >
                            Kembali
                          </button>
                        ) : (
                          <span />
                        )}
                        {step < 3 ? (
                          <button
                            className="button primary"
                            onClick={() => {
                              if (
                                step === 1 &&
                                (!items.length ||
                                  items.some(
                                    (i) =>
                                      !Number.isFinite(i.weight) ||
                                      i.weight < 0.1 ||
                                      i.weight > 100,
                                  ))
                              ) {
                                toast(
                                  "Pilih sampah dengan berat 0,1–100 kg per jenis.",
                                );
                                return;
                              }
                              if (
                                step === 2 &&
                                (!pickupDate ||
                                  address.trim().length < 10 ||
                                  !pinConfirmed)
                              ) {
                                toast(
                                  "Lengkapi alamat, tanggal, dan konfirmasi titik pada peta.",
                                );
                                return;
                              }
                              setStep(step + 1);
                              window.scrollTo({ top: 0, behavior: "instant" });
                            }}
                          >
                            Lanjutkan
                          </button>
                        ) : (
                          <button
                            className="button primary"
                            disabled={busy}
                            onClick={async () => {
                              if (
                                auth &&
                                (!data.user.name || !data.user.phone)
                              ) {
                                toast(
                                  "Lengkapi kontak untuk petugas sebelum mengirim permintaan.",
                                );
                                setModal("profile");
                                return;
                              }
                              if (
                                await action(
                                  {
                                    action: "book",
                                    requestKey,
                                    service,
                                    date: pickupDate,
                                    slot,
                                    address,
                                    notes,
                                    lat,
                                    lng,
                                    accuracy,
                                    items,
                                  },
                                  "Permintaan penjemputan tersimpan. Menunggu konfirmasi operator.",
                                )
                              ) {
                                setStep(1);
                                setService("Terjadwal");
                                setRequestKey(crypto.randomUUID());
                                go("tracking");
                              }
                            }}
                          >
                            {busy ? "Menyimpan…" : "Kirim permintaan"}
                          </button>
                        )}
                      </div>
                    </div>
                  </section>
                  <aside className="panel estimate">
                    <span className="eyebrow">ESTIMASI PENJEMPUTAN</span>
                    <h2>Sampahmu bernilai</h2>
                    <div className="estimate-main">
                      {money(calc.cash)}
                      <small>perkiraan nilai sampah</small>
                    </div>
                    <div className="summary-row">
                      <span>Total berat</span>
                      <b>{calc.weight.toLocaleString("id-ID")} kg</b>
                    </div>
                    <div className="summary-row">
                      <span>Biaya layanan</span>
                      <b>{money(fee)}</b>
                    </div>
                    <div className="summary-row">
                      <span>Potensi hasil bersih</span>
                      <b className="green-text">
                        {money(Math.max(0, calc.cash - fee))}
                      </b>
                    </div>
                    <div className="summary-row">
                      <span>Potensi biaya tambahan</span>
                      <b>{money(Math.max(0, fee - calc.cash))}</b>
                    </div>
                    <div className="estimate-points">
                      <span className="coin">P</span>Potensi +{calc.points}{" "}
                      SampPoints
                    </div>
                    <p className="small-text">
                      Harga katalog adalah acuan rintisan. Biaya yang melebihi
                      nilai sampah perlu dikonfirmasi operator sebelum
                      penjemputan.
                    </p>
                  </aside>
                </div>
              </>
            )}
            {page === "tracking" && (
              <>
                <Heading
                  metric={active.length}
                  metricLabel="Pesanan aktif"
                  eyebrow="PERJALANAN SAMPAHMU"
                  title="Lacak pesanan"
                  desc="Status bersumber dari pembaruan operator. Peta menunjukkan titik penjemputan."
                />
                {!data.orders.length ? (
                  <Empty
                    icon={MapPin}
                    title="Belum ada pesanan untuk dilacak"
                    desc="Buat permintaan penjemputan untuk mulai memantau statusnya."
                    action={() => go("booking")}
                    label="Pesan penjemputan"
                  />
                ) : (
                  <>
                    <label className="field order-select">
                      Pilih pesanan
                      <select
                        value={tracked?.id}
                        onChange={(e) => setSelected(e.target.value)}
                      >
                        {data.orders.map((o: any) => (
                          <option key={o.id} value={o.id}>
                            SP-{o.id.slice(0, 8).toUpperCase()} · {o.status}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="tracking-grid">
                      <section className="panel">
                        <div className="section-heading">
                          <h2>Titik penjemputan</h2>
                          <span className="tag green">{tracked.status}</span>
                        </div>
                        <MapView
                          key={tracked.id}
                          lat={tracked.lat}
                          lng={tracked.lng}
                          accuracy={tracked.accuracy}
                        />
                        <h3>{tracked.address}</h3>
                        <p className="muted">
                          {tracked.officialDate ? (
                            <>
                              Jadwal resmi:{" "}
                              <b>
                                {date(tracked.officialDate + "T12:00:00+07:00")}{" "}
                                · {tracked.officialSlot} WIB
                              </b>
                            </>
                          ) : (
                            <>
                              Slot permintaan:{" "}
                              {date(tracked.date + "T12:00:00+07:00")} ·{" "}
                              {tracked.slot} WIB (Menunggu konfirmasi)
                            </>
                          )}
                        </p>
                        {tracked.courier && (
                          <div className="small-text" style={{ marginTop: 4 }}>
                            Petugas jemput: <b>{tracked.courier.name}</b> (
                            {tracked.courier.vehicle}) ·{" "}
                            <a href={`tel:${tracked.courier.phone}`}>
                              {tracked.courier.phone}
                            </a>
                            {tracked.courier.isSharingLocation &&
                              tracked.courier.lastLat && (
                                <div
                                  className="info-note"
                                  style={{ marginTop: 8 }}
                                >
                                  <b>Lokasi Kurir Aktif:</b>{" "}
                                  {tracked.courier.lastLat.toFixed(5)},{" "}
                                  {tracked.courier.lastLng.toFixed(5)}{" "}
                                  (diperbarui{" "}
                                  {tracked.courier.lastLocationAt
                                    ? date(tracked.courier.lastLocationAt)
                                    : "baru saja"}
                                  ){" "}
                                  <a
                                    href={`https://www.google.com/maps?q=${tracked.courier.lastLat},${tracked.courier.lastLng}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="map-external-link"
                                  >
                                    Lihat Posisi Kurir
                                  </a>
                                </div>
                              )}
                          </div>
                        )}
                        {tracked.status === "Gagal jemput" &&
                          tracked.failureReason && (
                            <div
                              className="info-note"
                              style={{ marginTop: 10, borderColor: "#c96a56" }}
                            >
                              <b>Gagal jemput:</b> {tracked.failureReason}
                            </div>
                          )}
                        {(tracked.proposals || [])
                          .filter((p: any) => p.status === "Menunggu")
                          .map((prop: any) => (
                            <div
                              key={prop.id}
                              className="info-note"
                              style={{ marginTop: 10 }}
                            >
                              <b>Usulan Jadwal dari Admin:</b>{" "}
                              {prop.proposedDate} ({prop.proposedSlot})
                              <p
                                className="small-text"
                                style={{ margin: "4px 0 8px" }}
                              >
                                Alasan: {prop.reason}
                              </p>
                              <div className="row" style={{ gap: 8 }}>
                                <button
                                  type="button"
                                  className="button primary"
                                  disabled={busy}
                                  onClick={() =>
                                    action(
                                      {
                                        action: "respondProposal",
                                        proposalId: prop.id,
                                        decision: "Diterima",
                                      },
                                      "Usulan jadwal diterima dan dikonfirmasi.",
                                    )
                                  }
                                >
                                  Terima Jadwal
                                </button>
                                <button
                                  type="button"
                                  className="button outline"
                                  disabled={busy}
                                  onClick={() =>
                                    action(
                                      {
                                        action: "respondProposal",
                                        proposalId: prop.id,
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
                        {tracked.needsPinCorrection && (
                          <div className="info-note" style={{ marginTop: 10 }}>
                            <b>Admin meminta koreksi titik/alamat:</b>{" "}
                            {tracked.pinCorrectionNote}
                            <button
                              type="button"
                              className="button outline"
                              style={{ marginTop: 8 }}
                              disabled={busy}
                              onClick={() =>
                                action(
                                  {
                                    action: "correctPin",
                                    orderId: tracked.id,
                                    lat,
                                    lng,
                                    address: address || tracked.address,
                                    notes: notes || tracked.notes,
                                  },
                                  "Pin & petunjuk alamat diperbarui untuk Admin.",
                                )
                              }
                            >
                              Kirim Titik GPS/Alamat Terbaru
                            </button>
                          </div>
                        )}
                        {tracked.status === "Selesai" && (
                          <div className="info-note" style={{ marginTop: 10 }}>
                            <b>Bukti Timbang Resmi:</b> {tracked.actualWeight}{" "}
                            kg · Hasil bersih <b>{money(tracked.actualCash)}</b>{" "}
                            (+{tracked.actualPoints} SampPoints, biaya layanan{" "}
                            {money(tracked.fee)})
                          </div>
                        )}
                        <a
                          className="text-button"
                          href={`https://www.google.com/maps/search/?api=1&query=${tracked.lat},${tracked.lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Buka titik di Google Maps <ExternalLink size={15} />
                        </a>
                        <div className="info-note">
                          Lokasi petugas dan perkiraan waktu tiba belum
                          tersedia. Titik peta di atas adalah lokasi penjemputan
                          yang kamu pilih.
                        </div>
                        <div className="row">
                          {tracked.status === "Diajukan" && (
                            <>
                              <button
                                className="button outline"
                                onClick={() => {
                                  setSelected(tracked.id);
                                  setModal("reschedule");
                                }}
                              >
                                Ubah tanggal
                              </button>
                              <button
                                className="button danger"
                                onClick={() =>
                                  setConfirmAction({
                                    action: "cancel",
                                    orderId: tracked.id,
                                  })
                                }
                              >
                                Batalkan
                              </button>
                            </>
                          )}
                          {tracked.status === "Selesai" && !tracked.rating && (
                            <button
                              className="button primary"
                              onClick={() => {
                                setSelected(tracked.id);
                                setModal("rating");
                              }}
                            >
                              Beri penilaian
                            </button>
                          )}
                          <button className="text-button" onClick={refresh}>
                            <RefreshCw size={15} /> Perbarui
                          </button>
                        </div>
                        <div style={{ marginTop: 16, paddingTop: 14, borderTop: "1px solid rgba(120,131,124,0.2)" }}>
                          <h3>Chat dengan Kurir &amp; Admin</h3>
                          <div className="transactions" style={{ marginTop: 8, maxHeight: 160, overflowY: "auto" }}>
                            {(tracked.events || [])
                              .filter((e: any) => String(e.note || "").startsWith("[CHAT:"))
                              .map((e: any) => (
                                <div className="transaction" key={e.id}>
                                  <div>
                                    <b>{String(e.note).replace(/^\[CHAT:[^\]]+\]\s*/, "")}</b>
                                    <small>{date(e.createdAt)}</small>
                                  </div>
                                </div>
                              ))}
                          </div>
                          <form
                            style={{ marginTop: 8, display: "grid", gap: 8 }}
                            onSubmit={async (e) => {
                              e.preventDefault();
                              if (!customerChatMsg.trim()) return;
                              const ok = await action(
                                {
                                  action: "sendOrderChat",
                                  orderId: tracked.id,
                                  target: customerChatTarget,
                                  message: customerChatMsg.trim(),
                                },
                                "Pesan terkirim.",
                              );
                              if (ok) setCustomerChatMsg("");
                            }}
                          >
                            <div className="two-fields">
                              <select
                                value={customerChatTarget}
                                onChange={(e) => setCustomerChatTarget(e.target.value as "courier" | "operator")}
                              >
                                <option value="operator">Kirim ke Admin/Owner</option>
                                {tracked.courier && (
                                  <option value="courier">Kirim ke Kurir ({tracked.courier.name})</option>
                                )}
                              </select>
                              <input
                                value={customerChatMsg}
                                onChange={(e) => setCustomerChatMsg(e.target.value)}
                                placeholder="Tulis pesan untuk kurir atau admin…"
                                required
                              />
                            </div>
                            <button className="button outline" disabled={busy}>
                              <Send size={14} /> Kirim Pesan
                            </button>
                          </form>
                        </div>
                      </section>
                      <section className="panel">
                        <h2>Status penjemputan</h2>
                        <div className="timeline">
                          {(tracked.status === "Dibatalkan"
                            ? ["Diajukan", "Dibatalkan"]
                            : stages
                          ).map((s, i) => {
                            const ev = tracked.events.find(
                              (e: any) => e.status === s,
                            );
                            return (
                              <div key={s} className={ev ? "reached" : ""}>
                                <span className="timeline-dot">
                                  {ev ? <Check size={13} /> : i + 1}
                                </span>
                                <b>{s}</b>
                                <p>
                                  {ev
                                    ? new Date(ev.createdAt).toLocaleString(
                                      "id-ID",
                                      { timeZone: "Asia/Jakarta" },
                                    ) + " WIB"
                                    : "Menunggu pembaruan"}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                        <h3>Ringkasan sampah</h3>
                        {tracked.items.map((i: any) => (
                          <div key={i.id} className="summary-row">
                            <span>
                              {
                                materials.find((m) => m.id === i.materialId)
                                  ?.name
                              }
                            </span>
                            <b>{i.estimatedWeight} kg*</b>
                          </div>
                        ))}
                        <small className="muted">
                          *Berat perkiraan saat pemesanan.
                        </small>
                        {tracked.status === "Selesai" && (
                          <div className="info-note">
                            Terverifikasi: {tracked.actualWeight} kg · Hasil
                            bersih {money(tracked.actualCash)} · +
                            {tracked.actualPoints} poin
                            {tracked.rating
                              ? ` · Penilaian ${tracked.rating}/5`
                              : ""}
                          </div>
                        )}
                      </section>
                    </div>
                  </>
                )}
              </>
            )}
            {page === "schedule" && (
              <>
                <Heading
                  metric={active.length}
                  metricLabel="Jadwal aktif"
                  eyebrow="KALENDER PENJEMPUTAN"
                  title="Jadwal penjemputan"
                  desc="Rencanakan waktu memilah. Jadwal pasti mengikuti konfirmasi operator."
                />
                <ScheduleStrip
                  orders={active}
                  selected={selectedDay}
                  select={setSelectedDay}
                />
                {active.some(
                  (o: any) => !selectedDay || o.date === selectedDay,
                ) ? (
                  <div className="cards-grid">
                    {active
                      .filter(
                        (o: any) => !selectedDay || o.date === selectedDay,
                      )
                      .sort((a: any, b: any) => a.date.localeCompare(b.date))
                      .map(orderCard)}
                  </div>
                ) : (
                  <Empty
                    icon={CalendarDays}
                    title={
                      selectedDay
                        ? "Tanggal ini masih kosong"
                        : "Belum ada jadwal aktif"
                    }
                    desc="Atur penjemputan pada hari yang nyaman untukmu."
                    action={() => go("booking")}
                    label="Buat jadwal"
                  />
                )}
                <div className="info-note">
                  Pengulangan otomatis belum diaktifkan. Setiap permintaan
                  memiliki tanggal dan konfirmasi tersendiri.
                </div>
              </>
            )}
            {page === "catalog" && (
              <>
                <Heading
                  metric={materials.length}
                  metricLabel="Material diterima"
                  eyebrow="MATERIAL DAUR ULANG"
                  title="Katalog sampah"
                  desc="Harga acuan per kilogram. Nilai akhir ditentukan dari kondisi dan berat terverifikasi."
                />
                <div className="catalog-tools">
                  <div className="search">
                    <Search size={18} />
                    <input
                      aria-label="Cari jenis sampah"
                      placeholder="Cari jenis sampah…"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </div>
                  <div className="filters">
                    {[
                      "Semua",
                      "Plastik",
                      "Kertas",
                      "Logam",
                      "Jelantah",
                      "Kaca",
                    ].map((c) => (
                      <button
                        aria-pressed={category === c}
                        className={category === c ? "selected" : ""}
                        onClick={() => setCategory(c)}
                        key={c}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="cards-grid">
                  {materials
                    .filter(
                      (m) =>
                        (category === "Semua" || m.category === category) &&
                        m.name.toLowerCase().includes(query.toLowerCase()),
                    )
                    .map((m, i) => (
                      <article className="panel catalog-card" key={m.id}>
                        <div className={"material-art art-" + m.id}>
                          <img
                            src={"/materials/" + m.id + ".webp"}
                            alt={m.name}
                            loading="lazy"
                            width="508"
                            height="508"
                          />
                        </div>
                        <span className="eyebrow">{m.category}</span>
                        <h2>{m.name}</h2>
                        <div className="price">
                          {money(m.price)} <small>/ kg</small>
                        </div>
                        <p>{m.prep}</p>
                        <div className="row">
                          <span className="reward-text">
                            +{m.points} poin/kg
                          </span>
                          <button
                            className="text-button"
                            onClick={() => {
                              setWeights({ [m.id]: 1 });
                              setStep(1);
                              go("booking");
                            }}
                          >
                            Jemput ini <Plus size={16} />
                          </button>
                        </div>
                      </article>
                    ))}
                </div>
                {!materials.some(
                  (m) =>
                    (category === "Semua" || m.category === category) &&
                    m.name.toLowerCase().includes(query.toLowerCase()),
                ) && (
                    <Empty
                      icon={Search}
                      title="Jenis sampah tidak ditemukan"
                      desc="Coba kata kunci lain atau ubah kategori."
                    />
                  )}
              </>
            )}
            {page === "missions" && (
              <>
                <Heading
                  metric={data.claims.length + " / " + missions.length}
                  metricLabel="Hadiah diklaim"
                  eyebrow="PROGRES & HADIAH"
                  title="Misi lingkungan"
                  desc="Side quest untuk perjalanan hijaumu. Progres tersimpan dan hadiah hanya bisa diklaim sekali."
                />
                <div className="mission-top">
                  <div>
                    <div
                      className="progress-seal"
                      style={
                        {
                          "--completed":
                            (data.claims.length / missions.length) * 100 + "%",
                        } as React.CSSProperties
                      }
                    >
                      <span>
                        {Math.round(
                          (data.claims.length / missions.length) * 100,
                        )}
                        %
                      </span>
                    </div>
                    <span>
                      <b>
                        {data.claims.length} dari {missions.length} misi
                      </b>
                      <small>telah kamu selesaikan dan klaim</small>
                    </span>
                  </div>
                  <span className="tag green">
                    Level {level} · Perintis Hijau
                  </span>
                </div>
                <div className="cards-grid">
                  {missions.map((m) => {
                    const val = Math.min(
                      m.target,
                      missionProgress(m, data.user, data.orders),
                    );
                    const claimed = data.claims.some(
                      (c: any) => c.missionId === m.id,
                    );
                    return (
                      <article
                        data-kind={m.kind}
                        className={
                          "panel quest-card " + (claimed ? "claimed" : "")
                        }
                        key={m.id}
                      >
                        <div className="row">
                          <span className="mission-kind">
                            {
                              (
                                {
                                  profile: "Profil",
                                  quiz: "Pengetahuan",
                                  orders: "Penjemputan",
                                  weight: "Penimbangan",
                                  cardboard: "Kardus",
                                  variety: "Pemilahan",
                                } as Record<string, string>
                              )[m.kind]
                            }
                          </span>
                          <span className="tag green">+{m.reward} poin</span>
                        </div>
                        <h2>{m.title}</h2>
                        <p>{m.desc}</p>
                        <div className="row small-text">
                          <span>{m.label}</span>
                          <b>
                            {val.toLocaleString("id-ID")} / {m.target}
                          </b>
                        </div>
                        <progress max={m.target} value={val} />
                        {claimed ? (
                          <button className="button claimed-button" disabled>
                            <Check size={16} /> Hadiah diklaim
                          </button>
                        ) : val >= m.target ? (
                          <button
                            className="button primary full"
                            disabled={busy}
                            onClick={() =>
                              action(
                                { action: "claim", missionId: m.id },
                                `+${m.reward} SampPoints ditambahkan.`,
                              )
                            }
                          >
                            Klaim hadiah
                          </button>
                        ) : (
                          <button
                            className="button outline full"
                            onClick={() =>
                              m.kind === "profile"
                                ? setModal(auth ? "profile" : "login")
                                : m.kind === "quiz"
                                  ? go("education")
                                  : go("booking")
                            }
                          >
                            {m.kind === "profile"
                              ? "Lengkapi profil"
                              : m.kind === "quiz"
                                ? "Ikuti kuis"
                                : "Mulai penjemputan"}
                          </button>
                        )}
                      </article>
                    );
                  })}
                </div>
              </>
            )}
            {page === "wallet" && (
              <>
                <Heading
                  metric={data.ledger.length}
                  metricLabel="Transaksi tercatat"
                  eyebrow="DOMPET DAUR ULANG"
                  title="SampWallet"
                  desc="Pantau hasil daur ulang dan poin dari misi lingkunganmu."
                />
                <div className="wallet-grid">
                  <div className="wallet-balance">
                    <img className="wallet-mark" src="/favicon.svg" alt="" />
                    <span>SALDO HASIL DAUR ULANG</span>
                    <h2>{money(data.balance)}</h2>
                    <p>Bersumber dari penjemputan terverifikasi.</p>
                    <div className="wallet-bottom">
                      SampPick <span>DOMPET DAUR ULANG</span>
                    </div>
                  </div>
                  <div className="panel points-card">
                    <span className="coin large">P</span>
                    <div>
                      <p>SampPoints kamu</p>
                      <h2>
                        {data.points.toLocaleString("id-ID")}{" "}
                        <small>poin</small>
                      </h2>
                      <button
                        className="text-button"
                        onClick={() => go("missions")}
                      >
                        Tambah poin dari misi <ChevronRight size={16} />
                      </button>
                    </div>
                  </div>
                </div>
                <section className="panel ewallet-panel">
                  <div className="section-heading">
                    <div>
                      <span className="eyebrow">
                        PAYMENT GATEWAY · BETA / UJI COBA
                      </span>
                      <h2>Tukar poin & tarik saldo ke E-Wallet</h2>
                      <p>
                        Integrasi simulasi E-Wallet (GoPay, OVO, DANA,
                        ShopeePay). 1 SampPoint = Rp 100.
                      </p>
                    </div>
                    <span className="tag green">BETA</span>
                  </div>
                  <form
                    className="ewallet-form"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const ok = await action(
                        {
                          action: "ewalletRedeem",
                          kind: ewKind,
                          provider: ewProvider,
                          phoneNumber: ewPhone,
                          amount: Number(ewAmount),
                        },
                        ewKind === "redeem_points"
                          ? "Penukaran poin ke E-Wallet (Beta) berhasil!"
                          : "Pencairan saldo ke E-Wallet (Beta) berhasil!",
                      );
                      if (ok)
                        setEwAmount(
                          ewKind === "redeem_points" ? "100" : "10000",
                        );
                    }}
                  >
                    <div className="ewallet-tabs" role="tablist">
                      <button
                        type="button"
                        aria-pressed={ewKind === "redeem_points"}
                        onClick={() => {
                          setEwKind("redeem_points");
                          setEwAmount("100");
                        }}
                      >
                        Tukar SampPoints ({data.points} poin)
                      </button>
                      <button
                        type="button"
                        aria-pressed={ewKind === "withdraw_cash"}
                        onClick={() => {
                          setEwKind("withdraw_cash");
                          setEwAmount("10000");
                        }}
                      >
                        Tarik Saldo ({money(data.balance)})
                      </button>
                    </div>
                    <div className="two-fields">
                      <label className="field">
                        Penyedia E-Wallet
                        <select
                          value={ewProvider}
                          onChange={(e) => setEwProvider(e.target.value as any)}
                        >
                          <option value="GoPay">GoPay</option>
                          <option value="OVO">OVO</option>
                          <option value="DANA">DANA</option>
                          <option value="ShopeePay">ShopeePay</option>
                        </select>
                      </label>
                      <label className="field">
                        Nomor HP E-Wallet
                        <input
                          type="tel"
                          value={ewPhone}
                          onChange={(e) => setEwPhone(e.target.value)}
                          placeholder="081234567890"
                          pattern="(\+62|0)[0-9]{8,13}"
                          required
                        />
                      </label>
                    </div>
                    <label className="field">
                      {ewKind === "redeem_points"
                        ? `Jumlah SampPoints (min 50 poin · estimasi ${money(Math.max(0, Number(ewAmount) || 0) * 100)})`
                        : "Nominal Penarikan Rp (min Rp 10.000)"}
                      <input
                        type="number"
                        min={ewKind === "redeem_points" ? 50 : 10000}
                        max={
                          ewKind === "redeem_points"
                            ? data.points >= 50
                              ? data.points
                              : undefined
                            : data.balance >= 10000
                              ? data.balance
                              : undefined
                        }
                        step={ewKind === "redeem_points" ? 10 : 1000}
                        value={ewAmount}
                        onChange={(e) => setEwAmount(e.target.value)}
                        required
                      />
                    </label>
                    <button className="button primary" disabled={busy}>
                      <Smartphone size={16} />
                      {busy
                        ? "Memproses…"
                        : ewKind === "redeem_points"
                          ? "Tukar Poin Sekarang (Beta)"
                          : "Cairkan Saldo (Beta)"}
                    </button>
                  </form>
                  {(data.ewalletTransactions || []).length > 0 && (
                    <div className="transactions" style={{ marginTop: 18 }}>
                      {data.ewalletTransactions.map((tx: any) => (
                        <div className="transaction" key={tx.id}>
                          <span className="transaction-icon">
                            <Smartphone size={16} />
                          </span>
                          <div>
                            <b>
                              {tx.provider} · {tx.phoneNumber} ({tx.status})
                            </b>
                            <small>
                              {tx.kind === "redeem_points"
                                ? `Tukar ${tx.pointsUsed} SampPoints`
                                : "Tarik saldo tunai"}{" "}
                              · {date(tx.createdAt)}
                            </small>
                          </div>
                          <strong>{money(tx.amountIdr)}</strong>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
                <section className="panel">
                  <div className="section-heading">
                    <h2>Aktivitas dompet</h2>
                    <div className="row" style={{ gap: 8 }}>
                      <button className="text-button" onClick={exportCsv}>
                        <Download size={16} /> Excel (.csv)
                      </button>
                      <button className="text-button" onClick={exportPdf}>
                        <Download size={16} /> PDF
                      </button>
                    </div>
                  </div>
                  {data.ledger.length ? (
                    <div className="transactions">
                      {data.ledger.map((l: any) => (
                        <div className="transaction" key={l.id}>
                          <span className="transaction-icon">
                            {l.cash < 0 || l.points < 0 ? <Minus size={18} /> : <Plus size={18} />}
                          </span>
                          <div>
                            <b>{l.title}</b>
                            <small>{date(l.createdAt)}</small>
                          </div>
                          <strong>
                            {l.cash
                              ? money(l.cash)
                              : `${l.points > 0 ? "+" : ""}${l.points} poin`}
                          </strong>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="empty compact">
                      <Wallet size={30} />
                      <h3>Dompetmu siap mencatat manfaat</h3>
                      <p>
                        Selesaikan misi atau penjemputan untuk aktivitas
                        pertamamu.
                      </p>
                    </div>
                  )}
                </section>
              </>
            )}
            {page === "history" && (
              <>
                <Heading
                  metric={data.orders.length}
                  metricLabel="Total pesanan"
                  eyebrow="ARSIP PESANAN"
                  title="Riwayat aktivitas"
                  desc="Lihat pesanan dan unduh salinan data milikmu."
                />
                <div className="catalog-tools">
                  <div className="search">
                    <Search size={17} />
                    <input
                      placeholder="Cari ID, alamat, atau status…"
                      aria-label="Cari riwayat"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </div>
                  <div className="row" style={{ gap: 8 }}>
                    <button className="button outline" onClick={exportCsv}>
                      <Download size={17} /> Excel (.csv)
                    </button>
                    <button className="button outline" onClick={exportPdf}>
                      <Download size={17} /> Cetak / PDF
                    </button>
                  </div>
                </div>
                {data.orders.filter((o: any) =>
                  (o.id + o.address + o.status)
                    .toLowerCase()
                    .includes(query.toLowerCase()),
                ).length ? (
                  <div className="cards-grid">
                    {data.orders
                      .filter((o: any) =>
                        (o.id + o.address + o.status)
                          .toLowerCase()
                          .includes(query.toLowerCase()),
                      )
                      .map(orderCard)}
                  </div>
                ) : (
                  <Empty
                    icon={History}
                    title={
                      query
                        ? "Tidak ada hasil yang sesuai"
                        : "Belum ada riwayat pesanan"
                    }
                    desc={
                      query
                        ? "Coba kata kunci lain."
                        : "Pesanan yang kamu buat akan tersimpan di sini."
                    }
                  />
                )}
              </>
            )}
            {page === "team" && (
              <>
                <Heading
                  metric="5"
                  metricLabel="Anggota tim pengembang"
                  eyebrow="TIM PENGEMBANG SAMPPICK"
                  title="Profil Tim"
                  desc="Mengenal tim di balik perancangan, pengembangan, dan pengujian sistem SampPick."
                />
                <TeamProfile />
              </>
            )}
            {page === "operations" && data.user.role === "operator" && (
              <>
                <Heading
                  metric={data.operatorQueue.length}
                  metricLabel="Pesanan dalam antrean"
                  eyebrow="RUANG ADMIN OPERASIONAL"
                  title="Operasional penjemputan"
                  desc="Kelola antrean, penugasan kurir, kapasitas slot, kendala, dan pengesahan timbang."
                />
                <AdminWorkspace
                  data={data}
                  busy={busy}
                  action={action}
                  onRefresh={refresh}
                />
              </>
            )}
            {page === "courier" && data.user.role === "courier" && (
              <>
                <Heading
                  metric={(data.courierTasks || []).length}
                  metricLabel="Tugas ditugaskan"
                  eyebrow="RUANG KURIR"
                  title="Tugas Hari Ini"
                  desc="Daftar penjemputan, berbagi lokasi GPS lapangan, dan urutan pemberhentian."
                />
                <div className="panel" style={{ marginBottom: 18 }}>
                  <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="button primary"
                      disabled={busy}
                      onClick={() => {
                        if (!navigator.geolocation) {
                          toast("GPS tidak didukung di perangkat ini.");
                          return;
                        }
                        navigator.geolocation.getCurrentPosition(
                          (pos) =>
                            action(
                              {
                                action: "updateCourierLocation",
                                lat: pos.coords.latitude,
                                lng: pos.coords.longitude,
                              },
                              "Lokasi GPS kurir dibagikan ke pesanan aktif.",
                            ),
                          () => toast("Izin lokasi ditolak oleh perangkat."),
                          { enableHighAccuracy: true, timeout: 15000 },
                        );
                      }}
                    >
                      <LocateFixed size={15} /> Mulai / Perbarui Berbagi Lokasi
                    </button>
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
                      Hentikan Berbagi Lokasi
                    </button>
                  </div>
                </div>
                {(data.notifications || []).length > 0 && (
                  <section className="panel" style={{ marginBottom: 18 }}>
                    <div className="section-heading">
                      <h2>
                        Notifikasi Masuk{" "}
                        {unreadCount > 0 && (
                          <span className="tag green">{unreadCount} baru</span>
                        )}
                      </h2>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          className="text-button"
                          onClick={() =>
                            action({ action: "readNotifications" }, "Notifikasi ditandai sudah dibaca.")
                          }
                        >
                          Tandai semua dibaca
                        </button>
                      )}
                    </div>
                    <div className="transactions">
                      {(data.notifications || []).slice(0, 5).map((n: any) => (
                        <div className="transaction" key={n.id}>
                          <span className="transaction-icon">
                            <Bell size={16} />
                          </span>
                          <div>
                            <b>
                              {n.title} {!n.isRead && <span className="tag green">Baru</span>}
                            </b>
                            <small>
                              {n.message} · {date(n.createdAt)}
                            </small>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
                <div className="cards-grid">
                  {(data.courierTasks || [])
                    .filter(
                      (o: any) =>
                        !["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status),
                    )
                    .slice()
                    .sort(
                      (a: any, b: any) =>
                        (a.routeOrder ?? 999) - (b.routeOrder ?? 999),
                    )
                    .map((o: any, idx: number, arr: any[]) => (
                      <section className="panel" key={o.id}>
                        <div className="row">
                          <span className="tag green">{o.status}</span>
                          <span className="tag">
                            Urutan #{o.routeOrder ?? idx + 1}
                          </span>
                        </div>
                        <h3 style={{ marginTop: 10 }}>SP-{o.id.slice(0, 8)}</h3>
                        <p className="muted">{o.address}</p>
                        <p>
                          {o.officialDate || o.date} ·{" "}
                          {o.officialSlot || o.slot}
                        </p>
                        <p>
                          {o.customer?.name} ·{" "}
                          <a href={`tel:${o.customer?.phone}`}>
                            {o.customer?.phone}
                          </a>
                        </p>
                        <div
                          className="row"
                          style={{ gap: 8, marginTop: 12, flexWrap: "wrap" }}
                        >
                          {!["Selesai", "Dibatalkan", "Gagal jemput"].includes(
                            o.status,
                          ) &&
                            o.status === "Dikonfirmasi" && (
                              <button
                                className="button primary"
                                disabled={busy}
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
                          {!["Selesai", "Dibatalkan", "Gagal jemput"].includes(
                            o.status,
                          ) &&
                            o.status === "Menuju lokasi" && (
                              <button
                                className="button primary"
                                disabled={busy}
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
                                Sampah Diambil
                              </button>
                            )}
                          {!["Selesai", "Dibatalkan", "Gagal jemput"].includes(
                            o.status,
                          ) &&
                            o.status === "Sampah diambil" && (
                              <button
                                className="button primary"
                                disabled={busy}
                                onClick={() =>
                                  action(
                                    {
                                      action: "operate",
                                      orderId: o.id,
                                      status: "Penimbangan",
                                    },
                                    "Status: Penimbangan.",
                                  )
                                }
                              >
                                Mulai Penimbangan
                              </button>
                            )}
                          {!["Selesai", "Dibatalkan", "Gagal jemput"].includes(
                            o.status,
                          ) && (
                            <>
                              <button
                                type="button"
                                className="button outline"
                                disabled={busy}
                                onClick={() => {
                                  setCourierActionOrderId(o.id);
                                  setCourierActionKind("reschedule");
                                  setCourierNewDate(o.officialDate || o.date || today);
                                  setCourierNewSlot(o.officialSlot || o.slot || "08.00–10.00");
                                  setCourierReason("");
                                }}
                              >
                                Req Ganti Jadwal
                              </button>
                              <button
                                type="button"
                                className="button outline"
                                disabled={busy}
                                onClick={() => {
                                  setCourierActionOrderId(o.id);
                                  setCourierActionKind("reassign");
                                  setCourierReason("");
                                }}
                              >
                                Req Ganti Kurir
                              </button>
                              <button
                                type="button"
                                className="button outline"
                                disabled={busy}
                                onClick={() => {
                                  setCourierActionOrderId(o.id);
                                  setCourierActionKind("field");
                                  setCourierFieldCond("Pelanggan tidak ada di lokasi");
                                  setCourierReason("");
                                }}
                              >
                                Kondisi Lapangan
                              </button>
                              <button
                                type="button"
                                className="button outline"
                                disabled={busy}
                                onClick={() => {
                                  setCourierActionOrderId(o.id);
                                  setCourierActionKind("chat");
                                  setCourierReason("");
                                }}
                              >
                                Chat
                              </button>
                              <button
                                type="button"
                                className="button outline"
                                disabled={busy}
                                onClick={() => {
                                  setCourierActionOrderId(o.id);
                                  setCourierActionKind("fail");
                                  setCourierReason("");
                                }}
                              >
                                Gagal Jemput
                              </button>
                            </>
                          )}
                          {idx > 0 && (
                            <button
                              type="button"
                              className="button outline"
                              disabled={busy}
                              onClick={() => {
                                const reordered = [...arr];
                                const [moved] = reordered.splice(idx, 1);
                                reordered.splice(idx - 1, 0, moved);
                                action(
                                  {
                                    action: "reorderStops",
                                    orderIds: reordered.map((x) => x.id),
                                  },
                                  "Urutan pemberhentian diperbarui.",
                                );
                              }}
                            >
                              Naikkan Urutan
                            </button>
                          )}
                        </div>
                        {(o.events || []).some((e: any) => String(e.note || "").startsWith("[CHAT:")) && (
                          <div style={{ marginTop: 10, paddingTop: 8, borderTop: "1px solid rgba(120,131,124,0.15)" }}>
                            <small className="muted">Pesan terbaru:</small>
                            {(o.events || [])
                              .filter((e: any) => String(e.note || "").startsWith("[CHAT:"))
                              .slice(-3)
                              .map((e: any) => (
                                <div key={e.id} className="small-text">
                                  • {String(e.note).replace(/^\[CHAT:[^\]]+\]\s*/, "")}
                                </div>
                              ))}
                          </div>
                        )}
                        {courierActionOrderId === o.id && courierActionKind && (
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
                              if (courierActionKind !== "chat" && courierReason.trim().length < 5) {
                                toast("Isi alasan/keterangan minimal 5 karakter.");
                                return;
                              }
                              let ok = false;
                              if (courierActionKind === "reschedule") {
                                ok = await action(
                                  {
                                    action: "proposeSchedule",
                                    orderId: o.id,
                                    proposedDate: courierNewDate,
                                    proposedSlot: courierNewSlot,
                                    reason: courierReason.trim(),
                                  },
                                  "Usulan ganti jadwal dikirim (menunggu ACC Owner/Pelanggan).",
                                );
                              } else if (courierActionKind === "reassign") {
                                ok = await action(
                                  {
                                    action: "requestCourierChange",
                                    orderId: o.id,
                                    reason: courierReason.trim(),
                                  },
                                  "Permintaan ganti kurir dikirim (menunggu ACC Owner).",
                                );
                              } else if (courierActionKind === "field") {
                                ok = await action(
                                  {
                                    action: "reportFieldIssue",
                                    orderId: o.id,
                                    condition: courierFieldCond,
                                    note: courierReason.trim(),
                                  },
                                  "Kondisi lapangan dilaporkan ke Owner & Pelanggan.",
                                );
                              } else if (courierActionKind === "chat") {
                                ok = await action(
                                  {
                                    action: "sendOrderChat",
                                    orderId: o.id,
                                    target: courierChatTarget,
                                    message: courierReason.trim(),
                                  },
                                  "Pesan terkirim.",
                                );
                              } else {
                                ok = await action(
                                  {
                                    action: "failPickup",
                                    orderId: o.id,
                                    reason: courierReason.trim(),
                                  },
                                  "Penjemputan ditandai gagal & dilaporkan.",
                                );
                              }
                              if (ok) {
                                setCourierActionOrderId("");
                                setCourierActionKind("");
                                setCourierReason("");
                              }
                            }}
                          >
                            <strong>
                              {courierActionKind === "reschedule"
                                ? "Usulkan Ganti Jadwal (Menunggu ACC)"
                                : courierActionKind === "reassign"
                                  ? "Minta Penggantian Kurir (Menunggu ACC Owner)"
                                  : courierActionKind === "field"
                                    ? "Laporkan Kondisi Lapangan"
                                    : courierActionKind === "chat"
                                      ? "Kirim Chat"
                                      : "Tandai Gagal Jemput"}
                            </strong>
                            {courierActionKind === "field" && (
                              <label className="field">
                                Kondisi di lokasi
                                <select
                                  value={courierFieldCond}
                                  onChange={(e) => setCourierFieldCond(e.target.value)}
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
                            {courierActionKind === "chat" && (
                              <label className="field">
                                Tujuan chat
                                <select
                                  value={courierChatTarget}
                                  onChange={(e) =>
                                    setCourierChatTarget(e.target.value as "customer" | "operator")
                                  }
                                >
                                  <option value="customer">Pelanggan ({o.customer?.name})</option>
                                  <option value="operator">Owner / Admin</option>
                                </select>
                              </label>
                            )}
                            {courierActionKind === "reschedule" && (
                              <div className="two-fields">
                                <label className="field">
                                  Tanggal baru
                                  <input
                                    type="date"
                                    min={today}
                                    value={courierNewDate}
                                    onChange={(e) => setCourierNewDate(e.target.value)}
                                    required
                                  />
                                </label>
                                <label className="field">
                                  Rentang waktu (WIB)
                                  <select
                                    value={courierNewSlot}
                                    onChange={(e) => setCourierNewSlot(e.target.value)}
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
                              {courierActionKind === "chat"
                                ? "Pesan"
                                : "Alasan / Keterangan (min. 5 karakter)"}
                              <textarea
                                value={courierReason}
                                onChange={(e) => setCourierReason(e.target.value)}
                                minLength={courierActionKind === "chat" ? 1 : 5}
                                maxLength={500}
                                placeholder={
                                  courierActionKind === "chat"
                                    ? "Tulis pesan singkat..."
                                    : "Tuliskan alasan atau kondisi secara singkat..."
                                }
                                required
                              />
                            </label>
                            <div className="row" style={{ gap: 8 }}>
                              <button className="button primary" disabled={busy}>
                                {busy ? "Mengirim…" : "Kirim"}
                              </button>
                              <button
                                type="button"
                                className="button outline"
                                onClick={() => {
                                  setCourierActionOrderId("");
                                  setCourierActionKind("");
                                  setCourierReason("");
                                }}
                              >
                                Tutup
                              </button>
                            </div>
                          </form>
                        )}
                      </section>
                    ))}
                </div>
                {(data.courierTasks || []).filter(
                  (o: any) =>
                    !["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status),
                ).length === 0 && (
                  <div className="empty compact">
                    <Truck size={30} />
                    <h3>Belum ada tugas penjemputan aktif</h3>
                    <p>
                      Pesanan akan muncul di sini setelah Admin menugaskan Anda sebagai kurir penjemput.
                    </p>
                  </div>
                )}
                {(data.courierTasks || []).filter((o: any) =>
                  ["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status),
                ).length > 0 && (
                  <section className="panel" style={{ marginTop: 18 }}>
                    <div className="section-heading">
                      <h2>Riwayat Jemputan Kurir</h2>
                    </div>
                    <div className="transactions">
                      {(data.courierTasks || [])
                        .filter((o: any) =>
                          ["Selesai", "Dibatalkan", "Gagal jemput"].includes(o.status),
                        )
                        .map((o: any) => (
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
                                {o.address}
                                {o.actualWeight ? ` · ${o.actualWeight} kg` : ""}
                              </small>
                            </div>
                            <span className="tag">{o.customer?.name || "Pelanggan"}</span>
                          </div>
                        ))}
                    </div>
                  </section>
                )}
              </>
            )}
            {page === "education" && (
              <>
                <Heading
                  metric={data.user.quizPassed ? "Lulus" : "3"}
                  metricLabel={
                    data.user.quizPassed ? "Kuis pemilahan" : "Pertanyaan kuis"
                  }
                  eyebrow="KENALI, PILAH, LAKUKAN"
                  title="Panduan & bantuan"
                  desc="Bekal sederhana untuk memilah sampah dengan lebih baik."
                />
                <div className="education-grid">
                  <section className="panel">
                    <h2>Mulai dari tiga kebiasaan</h2>
                    {[
                      [
                        "Pisahkan dari sumbernya",
                        "Sediakan wadah berbeda untuk daur ulang, organik, dan residu. Hindari mencampur bahan berbahaya.",
                      ],
                      [
                        "Bersihkan, keringkan, ringkas",
                        "Bilas kemasan makanan, keringkan kardus, dan pipihkan botol agar mudah diangkut.",
                      ],
                      [
                        "Catat dan siapkan penjemputan",
                        "Perkirakan berat, periksa titik peta, dan simpan sampah di tempat yang mudah dijangkau.",
                      ],
                    ].map(([t, d], i) => (
                      <div className="guide-step" key={t}>
                        <img
                          src={
                            "/materials/" +
                            ["glass", "cardboard", "pet"][i] +
                            ".webp"
                          }
                          alt=""
                          width="60"
                          height="60"
                        />
                        <div>
                          <h3>{t}</h3>
                          <p>{d}</p>
                        </div>
                      </div>
                    ))}
                    <h2 className="quiz-title">Kuis jago pilah</h2>
                    <p className="muted">
                      Jawab tiga pertanyaan. Lalu klaim 50 poin di halaman misi.
                    </p>
                    {[
                      {
                        q: "Bagaimana menyiapkan kardus?",
                        a: [
                          ["a", "Dicampur sisa makanan"],
                          ["b", "Dikeringkan dan dilipat"],
                          ["c", "Dibasahi agar berat"],
                        ],
                      },
                      {
                        q: "Baterai bekas sebaiknya…",
                        a: [
                          ["a", "Dicampur botol plastik"],
                          ["b", "Dibuang ke saluran air"],
                          [
                            "c",
                            "Dipisahkan dan diserahkan ke pengelola berizin",
                          ],
                        ],
                      },
                      {
                        q: "Minyak jelantah disimpan…",
                        a: [
                          ["a", "Dalam botol tertutup setelah dingin"],
                          ["b", "Dalam kantong terbuka"],
                          ["c", "Bersama air cucian"],
                        ],
                      },
                    ].map((q, i) => (
                      <fieldset className="quiz-question" key={q.q}>
                        <legend>
                          {i + 1}. {q.q}
                        </legend>
                        {q.a.map(([v, t]) => (
                          <label key={v}>
                            <input
                              type="radio"
                              name={"q" + i}
                              value={v}
                              checked={answers[i] === v}
                              onChange={() =>
                                setAnswers(
                                  answers.map((a, n) => (n === i ? v : a)),
                                )
                              }
                            />
                            {t}
                          </label>
                        ))}
                      </fieldset>
                    ))}
                    <button
                      className="button primary"
                      disabled={
                        busy ||
                        answers.some((a) => !a) ||
                        !!data.user.quizPassed
                      }
                      onClick={() =>
                        action(
                          { action: "quiz", answers },
                          "Kuis selesai! Klaim hadiahmu di Misi lingkungan.",
                        )
                      }
                    >
                      {data.user.quizPassed
                        ? "Kuis telah diselesaikan"
                        : "Periksa jawaban"}
                    </button>
                  </section>
                  <aside>
                    <section className="panel faq">
                      <h2>Pertanyaan yang sering muncul</h2>
                      {[
                        [
                          "Apakah harga di katalog sudah pasti?",
                          "Harga adalah acuan rintisan. Nilai akhir mengikuti kondisi dan penimbangan yang diverifikasi operator.",
                        ],
                        [
                          "Kenapa lokasi petugas belum terlihat?",
                          "Sistem belum menerima GPS armada. Peta hanya menampilkan titik penjemputanmu agar tidak memberikan posisi atau estimasi waktu yang keliru.",
                        ],
                        [
                          "Bisakah saya mengubah jadwal?",
                          "Permintaan berstatus Diajukan dapat diubah tanggalnya atau dibatalkan. Jika sudah diproses, kirim tiket bantuan.",
                        ],
                        [
                          "Bagaimana data saya disimpan?",
                          "Data disimpan di basis data server dengan akses berdasarkan akun masuk. Unduh salinan dari halaman Riwayat.",
                        ],
                        [
                          "Bagaimana cara mencairkan saldo SampWallet?",
                          "Saldo dapat dicairkan melalui fitur E-Wallet Beta yang tersedia pada halaman SampWallet.",
                        ],
                        [
                          "Bagaimana cara menghubungi operator?",
                          "Gunakan menu tiket bantuan pada halaman Panduan & Bantuan.",
                        ],
                      ].map(([q, a]) => (
                        <details key={q}>
                          <summary>{q}</summary>
                          <p>{a}</p>
                        </details>
                      ))}
                    </section>
                    <section className="panel support">
                      <h2>Butuh bantuan?</h2>
                      <p>
                        Kirim pertanyaan terkait pesanan atau akun. Tiket
                        tersimpan untuk ditindaklanjuti operator.
                      </p>
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const f = e.currentTarget;
                          const message = String(
                            new FormData(f).get("message"),
                          );
                          if (
                            await action(
                              { action: "ticket", message },
                              "Tiket bantuan tersimpan.",
                            )
                          )
                            f.reset();
                        }}
                      >
                        <label className="field">
                          Pesan
                          <textarea
                            name="message"
                            minLength={10}
                            maxLength={2000}
                            required
                            placeholder="Sertakan ID pesanan jika ada."
                          />
                        </label>
                        <button className="button outline full" disabled={busy}>
                          Kirim tiket bantuan
                        </button>
                      </form>
                      {data.tickets.map((t: any) => (
                        <div className="ticket" key={t.id}>
                          <span className={"tag " + (t.status === "Selesai" ? "green" : "")}>
                            {t.status}
                          </span>
                          <small> #{t.id.slice(0, 8)}</small>
                          <p>{t.message}</p>
                          {t.adminReply && (
                            <div
                              style={{
                                marginTop: 8,
                                padding: "8px 10px",
                                borderRadius: 10,
                                background: "rgba(44, 115, 81, 0.08)",
                                fontSize: "0.88rem",
                              }}
                            >
                              <b>Balasan Admin:</b> {t.adminReply}
                            </div>
                          )}
                        </div>
                      ))}
                    </section>
                  </aside>
                </div>
              </>
            )}
            {["booking", "tracking", "schedule"].includes(page) && (
              <div className="pilot">
                <span className="tag">AREA RINTISAN</span>
                <span>
                  Jadwal penjemputan di Kota Padang menunggu konfirmasi
                  operator.
                </span>
              </div>
            )}
          </div>
          <footer>
            <span>
              Samp<span className="green-text">Pick</span>{" "}
              <span className="footer-divider">/</span> Satu rumah, satu langkah
              lebih hijau.
            </span>
            <span>Dirancang untuk kebiasaan baik.</span>
          </footer>
        </main>
      </div>
      {message && (
        <div className="toast" role="status">
          <span>{message}</span>
          <button aria-label="Tutup pesan" onClick={() => setMessage("")}>
            <X size={17} />
          </button>
        </div>
      )}
      {(modal || confirmAction) && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) {
              setModal("");
              setConfirmAction(null);
            }
          }}
        >
          <section
            className={
              "modal " +
              (["login", "signup"].includes(modal) && !confirmAction
                ? "auth-modal"
                : "")
            }
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
            onKeyDown={(e) => {
              if (e.key === "Escape" && !busy) {
                setModal("");
                setConfirmAction(null);
              }
            }}
          >
            <button
              className="modal-close"
              autoFocus
              aria-label="Tutup dialog"
              onClick={() => {
                setModal("");
                setConfirmAction(null);
              }}
            >
              <X size={20} />
            </button>
            {confirmAction ? (
              <>
                <h2 id="modal-title">Batalkan penjemputan?</h2>
                <p>
                  Pesanan ini akan ditandai dibatalkan. Kamu dapat membuat
                  permintaan baru kapan saja.
                </p>
                <div className="row">
                  <button
                    className="button outline"
                    onClick={() => setConfirmAction(null)}
                  >
                    Kembali
                  </button>
                  <button
                    className="button danger"
                    disabled={busy}
                    onClick={async () => {
                      if (await action(confirmAction, "Pesanan dibatalkan."))
                        setConfirmAction(null);
                    }}
                  >
                    Ya, batalkan
                  </button>
                </div>
              </>
            ) : modal === "login" || modal === "signup" ? (
              <AccountEntry
                mode={modal}
                switchMode={setModal}
                onComplete={async () => {
                  await refresh();
                  setModal("");
                  toast("Selamat datang di SampPick.");
                }}
              />
            ) : modal === "notifications" ? (
              <>
                <div className="section-heading" style={{ marginBottom: 12 }}>
                  <div>
                    <h2 id="modal-title">Notifikasi Real-Time</h2>
                    <p className="muted">
                      Pesan dari driver/petugas dan pembaruan sistem.
                    </p>
                  </div>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      className="text-button"
                      disabled={busy}
                      onClick={() =>
                        action(
                          { action: "readNotifications" },
                          "Semua notifikasi ditandai dibaca.",
                        )
                      }
                    >
                      Tandai dibaca
                    </button>
                  )}
                </div>
                {(data.notifications || []).length > 0 ? (
                  <div className="notif-list">
                    {data.notifications.map((n: any) => (
                      <div
                        key={n.id}
                        className={"notif-item " + (!n.isRead ? "unread" : "")}
                      >
                        <div className="notif-item-head">
                          <span className="tag">
                            {n.sender === "driver" ? "Driver" : "Sistem"}
                          </span>
                          <small>{date(n.createdAt)}</small>
                        </div>
                        <b>{n.title}</b>
                        <p>{n.message}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty compact">
                    <Bell size={28} />
                    <h3>Belum ada notifikasi</h3>
                    <p>
                      Info status penjemputan dan pesan driver akan muncul di
                      sini secara real-time.
                    </p>
                  </div>
                )}
              </>
            ) : modal === "profile" ? (
              <>
                <h2 id="modal-title">Profil & alamat saya</h2>
                <p className="muted">{data.user.email}</p>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    if (
                      await action(
                        {
                          action: "profile",
                          name: f.get("name"),
                          phone: f.get("phone"),
                          address: f.get("address"),
                        },
                        "Profil tersimpan.",
                      )
                    ) {
                      setAddress(String(f.get("address")));
                      setModal("");
                    }
                  }}
                >
                  <label className="field">
                    Nama lengkap
                    <input
                      name="name"
                      defaultValue={data.user.name}
                      required
                      minLength={2}
                      maxLength={80}
                    />
                  </label>
                  <label className="field">
                    Nomor telepon
                    <input
                      name="phone"
                      type="tel"
                      defaultValue={data.user.phone}
                      placeholder="081234567890"
                      required
                      pattern="(\+62|0)[0-9]{8,13}"
                    />
                  </label>
                  <label className="field">
                    Alamat default
                    <textarea
                      name="address"
                      defaultValue={data.user.address || address}
                      required
                      minLength={10}
                      maxLength={500}
                    />
                  </label>
                  <button className="button primary full" disabled={busy}>
                    Simpan profil
                  </button>
                </form>
                <button
                  type="button"
                  className="signout"
                  onClick={async () => {
                    await fetch("/api/auth/logout", { method: "POST" });
                    setAuth(false);
                    setData(fresh);
                    setModal("");
                    toast("Berhasil keluar akun.");
                  }}
                >
                  <LogOut size={15} /> Keluar akun
                </button>
              </>
            ) : modal === "reschedule" ? (
              <>
                <h2 id="modal-title">Ubah tanggal penjemputan</h2>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    if (
                      await action(
                        {
                          action: "reschedule",
                          orderId: tracked.id,
                          date: f.get("date"),
                        },
                        "Tanggal penjemputan diperbarui.",
                      )
                    )
                      setModal("");
                  }}
                >
                  <label className="field">
                    Tanggal baru
                    <input
                      name="date"
                      type="date"
                      required
                      min={new Date(Date.now() + 864e5)
                        .toISOString()
                        .slice(0, 10)}
                    />
                  </label>
                  <p>Rentang waktu tetap {tracked?.slot} WIB.</p>
                  <button className="button primary" disabled={busy}>
                    Simpan tanggal
                  </button>
                </form>
              </>
            ) : (
              <>
                <h2 id="modal-title">Bagaimana penjemputanmu?</h2>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (
                      await action(
                        {
                          action: "rate",
                          orderId: tracked.id,
                          rating: Number(
                            new FormData(e.currentTarget).get("rating"),
                          ),
                        },
                        "Terima kasih atas penilaianmu.",
                      )
                    )
                      setModal("");
                  }}
                >
                  <label className="field">
                    Penilaian
                    <select name="rating">
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>
                          {n} dari 5
                        </option>
                      ))}
                    </select>
                  </label>
                  <button className="button primary" disabled={busy}>
                    Kirim penilaian
                  </button>
                </form>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
function Heading({ eyebrow, title, desc, metric, metricLabel }: any) {
  const words = String(title).split(" ");
  const last = words.pop();
  return (
    <div className="page-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>
          {words.length > 0 && words.join(" ") + " "}
          <em>{last}.</em>
        </h1>
        <p>{desc}</p>
      </div>
      <div className="heading-metric">
        <strong>{metric}</strong>
        <span>{metricLabel}</span>
      </div>
    </div>
  );
}
function Empty({ title, desc, action, label }: any) {
  return (
    <div className="panel empty">
      <div className="empty-picture" aria-hidden="true" />
      <div className="empty-content">
        <h2>{title}</h2>
        <p>{desc}</p>
        {action && (
          <button className="button primary" onClick={action}>
            {label}
          </button>
        )}
      </div>
    </div>
  );
}
