import crypto from "node:crypto";
import { closePool, getPool, loadServerEnv, runSchemaAndSeed } from "./index.js";

loadServerEnv();

function resolveAdminPasswordHash() {
  const configuredHash = (process.env.ADMIN_PASSWORD_HASH || "").trim();
  if (configuredHash) return configuredHash;

  const plaintext = process.env.ADMIN_PASSWORD || "";
  if (plaintext) {
    const salt = crypto.randomBytes(16).toString("hex");
    return `${salt}:${crypto.scryptSync(plaintext, salt, 64).toString("hex")}`;
  }

  throw new Error("Configure ADMIN_PASSWORD_HASH or ADMIN_PASSWORD in server/.env.");
}

const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
const adminName = (process.env.ADMIN_NAME || "Central Blood Bank Admin").trim();

if (!adminEmail) {
  throw new Error("Configure ADMIN_EMAIL in server/.env.");
}

try {
  const pool = await getPool();
  await runSchemaAndSeed(pool, {
    adminEmail,
    adminName,
    adminPasswordHash: resolveAdminPasswordHash(),
  });
  console.log("PostgreSQL schema, auto-dispatch triggers, blood stock, and admin account initialized.");
} catch (error) {
  console.error("Database initialization failed:", error.message);
  process.exitCode = 1;
} finally {
  await closePool();
}
