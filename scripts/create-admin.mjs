import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import bcrypt from "bcryptjs";
import pg from "pg";

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const match = line.match(/^\s*([A-Za-z_0-9]+)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    const key = match[1];
    if (process.env[key]) continue;
    const val = match[2].trim().replace(/^['"]|['"]$/g, "");
    process.env[key] = val;
  }
}

async function promptHidden(question) {
  const rl = readline.createInterface({ input, output });
  try {
    const answer = await rl.question(question);
    return answer;
  } finally {
    rl.close();
  }
}

async function main() {
  const root = process.cwd();
  loadEnvFile(path.join(root, ".env.local"));
  loadEnvFile(path.join(root, ".env"));

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("ERROR: DATABASE_URL belum diatur di .env.local atau environment.");
    process.exit(1);
  }

  const email = (process.env.ADMIN_EMAIL || (await promptHidden("Email Admin: ")))
    .trim()
    .toLowerCase();
  const name = (process.env.ADMIN_NAME || (await promptHidden("Nama Admin: "))).trim();
  const phone = (process.env.ADMIN_PHONE || (await promptHidden("Nomor HP Admin (08...): "))).trim();
  const password = process.env.ADMIN_PASSWORD || (await promptHidden("Kata sandi Admin (min 6 karakter): "));

  if (!email || !email.includes("@")) {
    console.error("ERROR: Format email Admin tidak valid.");
    process.exit(1);
  }
  if (!name || name.length < 2) {
    console.error("ERROR: Nama Admin minimal 2 karakter.");
    process.exit(1);
  }
  if (!/^(\+62|0)[0-9]{8,13}$/.test(phone)) {
    console.error("ERROR: Nomor HP harus format Indonesia (contoh: 081234567890).");
    process.exit(1);
  }
  if (!password || password.length < 6) {
    console.error("ERROR: Kata sandi minimal 6 karakter.");
    process.exit(1);
  }

  const isLocal =
    databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1");
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    ...(isLocal ? {} : { ssl: { rejectUnauthorized: false } }),
  });
  try {
    const existing = await pool.query(
      "SELECT id, role FROM users WHERE email = $1 LIMIT 1",
      [email],
    );
    if (existing.rows.length > 0) {
      const row = existing.rows[0];
      console.log(
        `INFO: Akun dengan email ${email} sudah terdaftar (role: ${row.role}). Tidak ada perubahan yang dibuat.`,
      );
      process.exit(0);
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    const created = await pool.query(
      `INSERT INTO users (email, password_hash, name, phone, role)
       VALUES ($1, $2, $3, $4, 'operator')
       RETURNING id, email, name, role`,
      [email, passwordHash, name, phone],
    );

    console.log("BERHASIL: Akun Admin Operasional dibuat:", created.rows[0]);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("ERROR setup admin:", err?.message || err);
  process.exit(1);
});
