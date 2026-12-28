import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENV_PATH = path.resolve(__dirname, "..", ".env");

export function loadServerEnv() {
  if (!fs.existsSync(ENV_PATH)) return;
  const content = fs.readFileSync(ENV_PATH, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const separatorIndex = line.indexOf("=");
    if (separatorIndex === -1) continue;
    const key = line.slice(0, separatorIndex).trim();
    const value = line.slice(separatorIndex + 1).trim();
    if (key && !(key in process.env)) {
      process.env[key] = value;
    }
  }
}

loadServerEnv();

let poolPromise;

export async function getPool() {
  if (poolPromise) return poolPromise;

  poolPromise = (async () => {
    const { Pool } = await import("pg");
    const connectionString = (process.env.DATABASE_URL || "").trim();
    if (!connectionString) {
      throw new Error("DATABASE_URL is not configured in server/.env.");
    }

    const useSsl = process.env.DATABASE_SSL === "true";
    return new Pool({
      connectionString,
      ssl: useSsl ? { rejectUnauthorized: false } : undefined,
    });
  })();

  return poolPromise;
}

export async function runSchemaAndSeed(pool, { adminEmail, adminName, adminPasswordHash }) {
  const schemaPath = path.join(__dirname, "schema.sql");
  const schemaSql = fs.readFileSync(schemaPath, "utf8");
  await pool.query(schemaSql);

  if (adminEmail && adminPasswordHash) {
    await pool.query(
      `INSERT INTO admins (email, name, password_hash, role)
       VALUES ($1, $2, $3, 'admin')
       ON CONFLICT (email) DO UPDATE
         SET name = EXCLUDED.name,
             password_hash = EXCLUDED.password_hash`,
      [adminEmail, adminName || "Central Blood Bank Admin", adminPasswordHash],
    );
  }
}

export async function closePool() {
  if (!poolPromise) return;
  const pool = await poolPromise;
  await pool.end();
  poolPromise = undefined;
}
