import { existsSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createClient } from "@supabase/supabase-js";

if (typeof process.loadEnvFile === "function") {
  try {
    process.loadEnvFile();
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }
}

const databasePath =
  process.env.DATABASE_PATH ||
  join(import.meta.dirname, "data", "clinic.sqlite");
const supabaseUrl = process.env.SUPABASE_URL || "";
const supabaseSecretKey =
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  "";

if (!supabaseUrl || !supabaseSecretKey) {
  throw new Error("Set SUPABASE_URL and SUPABASE_SECRET_KEY before migrating.");
}

if (!existsSync(databasePath)) {
  throw new Error(`SQLite database not found at ${databasePath}.`);
}

const database = new DatabaseSync(databasePath, { readOnly: true });
const columns = database.prepare("PRAGMA table_info(private_records)").all();
if (columns.length === 0) {
  database.close();
  throw new Error("The SQLite database does not contain private_records.");
}

const hasStatus = columns.some((column) => column.name === "status");
const rows = database
  .prepare(
    hasStatus
      ? "SELECT id, kind, encrypted_payload, created_at, status FROM private_records"
      : `SELECT id, kind, encrypted_payload, created_at,
          CASE WHEN kind = 'patient-card' THEN 'pending-payment' ELSE 'pending' END AS status
        FROM private_records`,
  )
  .all();
database.close();

for (const row of rows) {
  if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(row.encrypted_payload)) {
    throw new Error(
      "A local private record is not in the encrypted storage format.",
    );
  }
}

if (rows.length === 0) {
  console.log("No local private records need migration.");
  process.exit(0);
}

const supabase = createClient(supabaseUrl, supabaseSecretKey, {
  auth: {
    autoRefreshToken: false,
    detectSessionInUrl: false,
    persistSession: false,
  },
});
const { error } = await supabase
  .from("private_records")
  .upsert(rows, { onConflict: "id", ignoreDuplicates: true });

if (error) {
  throw new Error(`Could not migrate private records: ${error.message}`);
}

console.log(
  `Migrated ${rows.length} encrypted record(s). Existing Supabase IDs were left unchanged.`,
);
