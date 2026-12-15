"use client";

import { useMemo, useState } from "react";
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
  ArrowUpRight,
  Droplets,
  Leaf,
  Newspaper,
  Sparkles,
  TreePine,
  TrendingUp,
} from "lucide-react";
import { materials } from "@/lib/domain";

type OrderItem = {
  materialId: string;
  estimatedWeight: number;
  actualWeight?: number | null;
};

type Order = {
  id: string;
  date: string;
  status: string;
  actualWeight: number;
  actualCash: number;
  actualPoints: number;
  items?: OrderItem[];
};

const ECO_NEWS = [
  {
    id: "circular-padang",
    category: "Berita Go Green",
    readTime: "3 mnt baca",
    title: "Ekonomi Sirkular Kota Padang: Sampah Terpilah Bernilai Ekonomi",
    summary:
      "Pemilahan botol PET, kardus kering, dan logam dari rumah mengurangi beban TPA hingga 35% sekaligus memberi pemasukan tambahan bagi warga.",
    target: "catalog",
    cta: "Lihat nilai material",
  },
  {
    id: "pet-prep",
    category: "Tips Pilah",
    readTime: "2 mnt baca",
    title: "Kenapa Botol PET Perlu Dibilas & Dipipihkan Sebelum Dijemput?",
    summary:
      "Botol yang bersih bebas residu gula menjaga kualitas cacahan daur ulang, sedangkan botol pipih menghemat ruang angkut armada hingga 3x lipat.",
    target: "education",
    cta: "Baca panduan pilah",
  },
  {
    id: "jelantah-biodiesel",
    category: "Dampak Iklim",
    readTime: "4 mnt baca",
    title: "Minyak Jelantah Rumah Tangga Bisa Diolah Menjadi Biodiesel",
    summary:
      "Membuang 1 liter jelantah ke saluran air mencemari hingga 1.000 liter air tanah. Kumpulkan dalam botol tertutup untuk disalurkan ke pengolahan energi.",
    target: "booking",
    cta: "Jadwalkan jemput jelantah",
  },
  {
    id: "zero-waste-home",
    category: "Berita Go Green",
    readTime: "3 mnt baca",
    title: "Kebiasaan 3 Wadah di Dapur: Cara Praktis Memulai Zero Waste",
    summary:
      "Pisahkan wadah untuk organik, anorganik bernilai (plastik, kertas, logam), dan residu agar tidak ada material daur ulang yang terkontaminasi.",
    target: "missions",
    cta: "Ikuti misi pilah",
  },
];

export function DashboardInsights({
  orders,
  totalWeight,
  onNavigate,
}: {
  orders: Order[];
  totalWeight: number;
  onNavigate: (page: string) => void;
}) {
  const [newsFilter, setNewsFilter] = useState("Semua");

  const completedOrders = useMemo(
    () => orders.filter((o) => o.status === "Selesai"),
    [orders],
  );

  const trendData = useMemo(() => {
    if (completedOrders.length === 0) {
      return [
        { label: "Mgg 1", kg: 2.0, co2: 4.2 },
        { label: "Mgg 2", kg: 3.5, co2: 7.4 },
        { label: "Mgg 3", kg: 5.0, co2: 10.5 },
        { label: "Mgg 4", kg: 7.5, co2: 15.8 },
      ];
    }

    const grouped = new Map<
      string,
      { label: string; kg: number; co2: number }
    >();
    for (const o of [...completedOrders].reverse()) {
      const key = o.date.slice(0, 7);
      const label = new Date(o.date + "T00:00:00").toLocaleDateString("id-ID", {
        month: "short",
        day: "numeric",
      });
      const prev = grouped.get(o.id) || { label, kg: 0, co2: 0 };
      const kg = Number((prev.kg + (o.actualWeight || 0)).toFixed(1));
      grouped.set(o.id, {
        label: grouped.has(key) ? label : label,
        kg,
        co2: Number((kg * 2.1).toFixed(1)),
      });
    }
    return Array.from(grouped.values()).slice(-6);
  }, [completedOrders]);

  const materialData = useMemo(() => {
    const totals = new Map<string, number>();
    for (const o of completedOrders) {
      for (const item of o.items || []) {
        const w = item.actualWeight ?? item.estimatedWeight ?? 0;
        totals.set(item.materialId, (totals.get(item.materialId) || 0) + w);
      }
    }
    if (totals.size === 0) {
      const uniqueCategories = Array.from(new Set(materials.map((m) => m.category)));
      return uniqueCategories.map((category, idx) => ({
        name: category,
        kg: [2.4, 3.1, 1.8, 1.2, 0.9][idx] || 1,
      }));
    }
    return materials
      .map((m) => ({
        name: m.name,
        kg: Number((totals.get(m.id) || 0).toFixed(1)),
      }))
      .filter((x) => x.kg > 0);
  }, [completedOrders]);

  const co2Saved = (totalWeight * 2.1).toFixed(1);
  const treeEquiv = (totalWeight * 0.12).toFixed(1);
  const waterSaved = Math.round(totalWeight * 18);

  const visibleNews =
    newsFilter === "Semua"
      ? ECO_NEWS
      : ECO_NEWS.filter((n) => n.category === newsFilter);

  return (
    <div className="insights-stack">
      <section className="panel insights-panel">
        <div className="section-heading">
          <div>
            <span className="eyebrow">PEMANTAUAN DAMPAK & DATA SAMPAH</span>
            <h2>Statistik daur ulangmu</h2>
            <p>
              {completedOrders.length > 0
                ? "Ringkasan berat sampah terverifikasi, komposisi material, dan estimasi emisi yang berhasil dihindari."
                : "Pratinjau target bulanan. Selesaikan penjemputan pertamamu untuk melihat grafik data nyata."}
            </p>
          </div>
          <span className="pill-badge">
            <TrendingUp size={14} />
            {completedOrders.length > 0 ? "Data Live" : "Target Simulasi"}
          </span>
        </div>

        <div className="eco-impact-row">
          <div className="impact-pill">
            <span className="impact-pill-icon">
              <Leaf size={18} />
            </span>
            <div>
              <strong>{co2Saved} kg</strong>
              <span>Emisi CO₂e dihindari</span>
            </div>
          </div>
          <div className="impact-pill">
            <span className="impact-pill-icon">
              <TreePine size={18} />
            </span>
            <div>
              <strong>{treeEquiv} pohon</strong>
              <span>Setara serapan karbon</span>
            </div>
          </div>
          <div className="impact-pill">
            <span className="impact-pill-icon">
              <Droplets size={18} />
            </span>
            <div>
              <strong>{waterSaved} L</strong>
              <span>Air bersih terlindungi</span>
            </div>
          </div>
        </div>

        <div className="charts-grid">
          <div className="chart-card">
            <div className="chart-card-head">
              <h3>Tren Berat & CO₂e Terselamatkan</h3>
              <small>
                {completedOrders.length > 0
                  ? "Per penjemputan"
                  : "Simulasi target"}
              </small>
            </div>
            <div className="chart-box">
              <ResponsiveContainer width="100%" height={210}>
                <AreaChart
                  data={trendData}
                  margin={{ top: 10, right: 12, left: -18, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="samppickKg" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="5%"
                        stopColor="#2c7351"
                        stopOpacity={0.38}
                      />
                      <stop
                        offset="95%"
                        stopColor="#2c7351"
                        stopOpacity={0.02}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(120,131,124,0.18)"
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "#546250" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#546250" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "rgba(255, 253, 247, 0.92)",
                      backdropFilter: "blur(12px)",
                      border: "1px solid rgba(145, 160, 130, 0.3)",
                      borderRadius: "14px",
                      fontSize: "12px",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="kg"
                    name="Berat (kg)"
                    stroke="#21382b"
                    strokeWidth={2.5}
                    fill="url(#samppickKg)"
                  />
                  <Area
                    type="monotone"
                    dataKey="co2"
                    name="CO₂e (kg)"
                    stroke="#6f9c5b"
                    strokeWidth={2}
                    fillOpacity={0}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="chart-card">
            <div className="chart-card-head">
              <h3>Komposisi Jenis Sampah (kg)</h3>
              <small>
                {completedOrders.length > 0
                  ? "Terverifikasi"
                  : "Contoh sebaran"}
              </small>
            </div>
            <div className="chart-box">
              <ResponsiveContainer width="100%" height={210}>
                <BarChart
                  data={materialData}
                  margin={{ top: 10, right: 12, left: -18, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(120,131,124,0.18)"
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "#546250" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#546250" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "rgba(255, 253, 247, 0.92)",
                      backdropFilter: "blur(12px)",
                      border: "1px solid rgba(145, 160, 130, 0.3)",
                      borderRadius: "14px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="kg"
                    name="Berat (kg)"
                    fill="#2c7351"
                    radius={[10, 10, 4, 4]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>

      <section className="panel news-panel">
        <div className="section-heading">
          <div>
            <span className="eyebrow">
              <Newspaper size={13} /> WAWASAN & BERITA GO GREEN
            </span>
            <h2>Kabar lingkungan & tips pilah terkini</h2>
            <p>
              Pelajari dampak nyata pemilahan sampah dan praktik hijau dari
              rumah.
            </p>
          </div>
          <div
            className="filters news-filters"
            role="tablist"
            aria-label="Filter berita go green"
          >
            {["Semua", "Berita Go Green", "Tips Pilah", "Dampak Iklim"].map(
              (tab) => (
                <button
                  key={tab}
                  type="button"
                  className={newsFilter === tab ? "selected" : ""}
                  onClick={() => setNewsFilter(tab)}
                >
                  {tab}
                </button>
              ),
            )}
          </div>
        </div>

        <div className="news-grid">
          {visibleNews.map((item) => (
            <article key={item.id} className="news-card">
              <div className="news-card-meta">
                <span className="tag">{item.category}</span>
                <small>{item.readTime}</small>
              </div>
              <h3>{item.title}</h3>
              <p>{item.summary}</p>
              <button
                type="button"
                className="text-button news-cta"
                onClick={() => onNavigate(item.target)}
              >
                <Sparkles size={14} /> {item.cta} <ArrowUpRight size={14} />
              </button>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
