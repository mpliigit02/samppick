import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  pgPool: Pool | undefined;
};

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Configure PostgreSQL connection string in .env.local or Vercel Environment Variables.",
    );
  }

  const isLocal =
    connectionString.includes("localhost") ||
    connectionString.includes("127.0.0.1");

  return new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    ...(isLocal ? {} : { ssl: { rejectUnauthorized: false } }),
  });
}

export function getPool(): Pool {
  if (!globalForDb.pgPool) {
    globalForDb.pgPool = createPool();
  }
  return globalForDb.pgPool;
}

export function getDb() {
  return drizzle(getPool(), { schema });
}

export function formatDbError(e: unknown, fallback: string): string {
  const err = e as { code?: string; message?: string };
  if (err?.code === "28P01") {
    return "Autentikasi PostgreSQL gagal. Periksa password di DATABASE_URL (.env.local).";
  }
  if (err?.code === "3D000") {
    return "Database 'samppick' belum dibuat di PostgreSQL / pgAdmin.";
  }
  if (err?.code === "42P01") {
    return "Tabel database belum dibuat. Jalankan db/schema.sql di pgAdmin atau npm run db:push.";
  }
  if (err?.code === "ECONNREFUSED" || /DATABASE_URL is not set/i.test(err?.message || "")) {
    return "Server PostgreSQL tidak terjangkau atau DATABASE_URL belum diatur.";
  }
  return fallback;
}








































































































































































