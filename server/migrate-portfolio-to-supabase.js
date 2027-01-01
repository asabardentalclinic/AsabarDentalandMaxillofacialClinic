import { createClient } from "@supabase/supabase-js";
import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { join, resolve } from "node:path";

if (typeof process.loadEnvFile === "function") {
  try {
    process.loadEnvFile();
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }
}

const supabaseUrl = process.env.SUPABASE_URL || "";
const supabaseSecretKey =
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  "";
if (!supabaseUrl || !supabaseSecretKey) {
  throw new Error("Set SUPABASE_URL and SUPABASE_SECRET_KEY before migrating.");
}

const databasePath =
  process.env.DATABASE_PATH ||
  join(import.meta.dirname, "data", "clinic.sqlite");
if (!existsSync(databasePath)) {
  throw new Error(`Local portfolio database not found: ${databasePath}`);
}

const database = new DatabaseSync(databasePath, { readOnly: true });
const hasAfterSource = database
  .prepare("PRAGMA table_info(portfolio)")
  .all()
  .some((column) => column.name === "after_source");
const items = database
  .prepare(
    `SELECT id, source, ${hasAfterSource ? "after_source" : "NULL"} AS afterSource, alt, class_name AS className, position FROM portfolio ORDER BY position, id`,
  )
  .all()
  .map(({ id, source, afterSource, alt, className, position }) => ({
    id,
    source,
    after_source: afterSource,
    alt,
    class_name: className,
    position,
  }));
database.close();

if (items.length > 24) {
  throw new Error("Local portfolio contains more than 24 items.");
}

const supabase = createClient(supabaseUrl, supabaseSecretKey, {
  auth: {
    autoRefreshToken: false,
    detectSessionInUrl: false,
    persistSession: false,
  },
});
const { error } = await supabase.rpc("replace_portfolio_items", {
  p_items: items,
});
if (error) {
  throw error;
}

console.log(`Migrated ${items.length} portfolio items to Supabase.`);
