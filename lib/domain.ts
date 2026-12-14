export const materials = [
  {
    id: "pet",
    name: "Botol plastik PET",
    category: "Plastik",
    price: 3500,
    points: 35,
    prep: "Kosongkan, bilas, lalu pipihkan. Lepaskan tutup botol.",
  },
  {
    id: "cardboard",
    name: "Kardus & karton",
    category: "Kertas",
    price: 2500,
    points: 25,
    prep: "Pastikan kering. Lipat kardus dan pisahkan lakban.",
  },
  {
    id: "paper",
    name: "Kertas HVS & buku",
    category: "Kertas",
    price: 2200,
    points: 20,
    prep: "Pisahkan dari tisu, kertas berminyak, dan laminasi.",
  },
  {
    id: "metal",
    name: "Kaleng aluminium",
    category: "Logam",
    price: 9000,
    points: 90,
    prep: "Bilas dan keringkan. Amankan bagian yang tajam.",
  },
  {
    id: "oil",
    name: "Minyak jelantah",
    category: "Jelantah",
    price: 5000,
    points: 50,
    prep: "Dinginkan dan simpan di botol tertutup. Jangan campur air.",
  },
  {
    id: "glass",
    name: "Botol kaca",
    category: "Kaca",
    price: 1000,
    points: 10,
    prep: "Pisahkan menurut jenis. Bungkus pecahan secara aman.",
  },
];
export const missions = [
  {
    id: "profile",
    title: "Kenalan dulu, yuk",
    desc: "Lengkapi nama, nomor telepon, dan alamat penjemputan.",
    reward: 30,
    target: 1,
    label: "Profil lengkap",
    kind: "profile",
  },
  {
    id: "quiz",
    title: "Jago pilah dari rumah",
    desc: "Selesaikan kuis singkat tentang pemilahan sampah.",
    reward: 50,
    target: 1,
    label: "Kuis selesai",
    kind: "quiz",
  },
  {
    id: "first",
    title: "Langkah kecil pertama",
    desc: "Selesaikan penjemputan pertama yang diverifikasi petugas.",
    reward: 100,
    target: 1,
    label: "Penjemputan selesai",
    kind: "orders",
  },
  {
    id: "five",
    title: "Lima kilo, banyak makna",
    desc: "Kumpulkan 5 kg sampah dari penimbangan terverifikasi.",
    reward: 150,
    target: 5,
    label: "kg terverifikasi",
    kind: "weight",
  },
  {
    id: "habit",
    title: "Pilah jadi kebiasaan",
    desc: "Selesaikan 3 penjemputan, satu kebiasaan baik baru.",
    reward: 200,
    target: 3,
    label: "Penjemputan selesai",
    kind: "orders",
  },
  {
    id: "cardboard-cycle",
    title: "Kardus kembali berguna",
    desc: "Lipat dan kumpulkan 2 kg kardus kering. Berat dihitung setelah petugas menimbangnya.",
    reward: 75,
    target: 2,
    label: "kg kardus terverifikasi",
    kind: "cardboard",
  },
  {
    id: "variety",
    title: "Kenali tiga material",
    desc: "Setorkan tiga jenis material berbeda. Kamu bisa mengumpulkannya dalam beberapa penjemputan.",
    reward: 120,
    target: 3,
    label: "jenis terverifikasi",
    kind: "variety",
  },
];
export const stages = [
  "Diajukan",
  "Dikonfirmasi",
  "Menuju lokasi",
  "Sampah diambil",
  "Penimbangan",
  "Selesai",
];
export const zones = [
  "Kota Padang",
  "Padang Utara",
  "Padang Barat",
  "Padang Timur",
  "Koto Tangah",
];
export function estimate(
  items: {
    materialId: string;
    weight: number;
  }[],
) {
  return items.reduce(
    (a, i) => {
      const m = materials.find((m) => m.id === i.materialId);
      if (!m) throw Error("Jenis sampah tidak tersedia.");
      return {
        cash: a.cash + m.price * i.weight,
        points: a.points + Math.floor(m.points * i.weight),
        weight: a.weight + i.weight,
      };
    },
    { cash: 0, points: 0, weight: 0 },
  );
}
export function missionProgress(m: any, user: any, orders: any[]) {
  const done = orders.filter((o) => o.status === "Selesai");
  if (m.kind === "profile")
    return user.name && user.phone && user.address ? 1 : 0;
  if (m.kind === "quiz") return user.quizPassed;
  if (m.kind === "weight")
    return done.reduce((sum, order) => sum + order.actualWeight, 0);
  if (m.kind === "orders") return done.length;
  const items = done
    .flatMap((order) => order.items || [])
    .filter((item) => item.actualWeight > 0);
  if (m.kind === "variety")
    return new Set(items.map((item) => item.materialId)).size;
  if (m.kind === "cardboard") {
    return items
      .filter((item) => item.materialId === "cardboard")
      .reduce((sum, item) => sum + item.actualWeight, 0);
  }
  return 0;
}
