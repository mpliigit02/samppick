import bcrypt from "bcryptjs";
import { getDb } from "@/db";
import { count } from "drizzle-orm";
import { couriers, missionDefinitions, users, wasteMaterials } from "@/db/schema";
import { materials, missions } from "@/lib/domain";

let seeded = false;

export async function ensureSeedData() {
  if (seeded) return;
  const db = getDb();
  await db
    .insert(wasteMaterials)
    .values(
      materials.map((m) => ({
        id: m.id,
        name: m.name,
        category: m.category,
        price: m.price,
        points: m.points,
        preparation: m.prep,
      })),
    )
    .onConflictDoNothing();

  await db
    .insert(missionDefinitions)
    .values(
      missions.map((m) => ({
        id: m.id,
        title: m.title,
        description: m.desc,
        reward: m.reward,
        target: m.target,
        kind: m.kind,
      })),
    )
    .onConflictDoNothing();

  const [{ total: courierCount }] = await db
    .select({ total: count() })
    .from(couriers);
  if (courierCount === 0) {
    await db.insert(couriers).values([
      {
        name: "Rudi Hartono",
        phone: "081270010001",
        zone: "Padang Utara",
        vehicle: "Motor Bak",
        isActive: true,
      },
      {
        name: "Andi Saputra",
        phone: "081270010002",
        zone: "Padang Barat",
        vehicle: "Pickup",
        isActive: true,
      },
      {
        name: "Beni Kurniawan",
        phone: "081270010003",
        zone: "Koto Tangah",
        vehicle: "Motor Bak",
        isActive: true,
      },
    ]);
  }

  seeded = true;
}

export async function runFullSeed() {
  await ensureSeedData();
  const db = getDb();

  await db
    .insert(users)
    .values([
      {
        email: "operator@samppick.id",
        passwordHash: bcrypt.hashSync("Operator123!", 10),
        name: "Petugas SampPick Padang",
        phone: "081234567890",
        address: "Jl. Prof. Dr. Hamka, Tabing, Kota Padang",
        role: "operator",
        quizPassed: 1,
      },
      {
        email: "warga@samppick.id",
        passwordHash: bcrypt.hashSync("Warga123!", 10),
        name: "Warga Contoh",
        phone: "081298765432",
        address: "Jl. Khatib Sulaiman No. 12, Kota Padang",
        role: "customer",
        quizPassed: 0,
      },
    ])
    .onConflictDoNothing();
}

if (
  typeof process !== "undefined" &&
  process.argv[1] &&
  process.argv[1].endsWith("seed.ts")
) {
  runFullSeed()
    .then(() => {
      console.log("Seed SampPick berhasil (termasuk password bcrypt).");
      process.exit(0);
    })
    .catch((err) => {
      console.error("Seed gagal:", err);
      process.exit(1);
    });
}





























































