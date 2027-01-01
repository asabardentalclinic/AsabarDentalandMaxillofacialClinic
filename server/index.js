import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { createServer } from "node:http";
import { existsSync, mkdirSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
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

const rootDirectory = resolve(import.meta.dirname, "..");
const imageDirectory = join(rootDirectory, "public", "images");
const dataDirectory = join(import.meta.dirname, "data");
const databasePath =
  process.env.DATABASE_PATH || join(dataDirectory, "clinic.sqlite");
const port = Number(process.env.PORT || 4174);
const supabaseUrl = process.env.SUPABASE_URL || "";
const supabaseSecretKey =
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  "";
const supabaseBucket = process.env.SUPABASE_STORAGE_BUCKET || "admc-portfolio";
const supabaseConfigured = Boolean(supabaseUrl && supabaseSecretKey);
const privateRecordsStorage = process.env.PRIVATE_RECORDS_STORAGE || "sqlite";
const sessionLifetimeSeconds = 8 * 60 * 60;
const allowedOrigins = new Set(
  (
    process.env.CLIENT_ORIGIN ||
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4174,http://127.0.0.1:4174"
  )
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be a valid TCP port.");
}

if (Boolean(supabaseUrl) !== Boolean(supabaseSecretKey)) {
  throw new Error(
    "Set both SUPABASE_URL and SUPABASE_SECRET_KEY to enable Supabase.",
  );
}

if (!/^[a-z0-9][a-z0-9_-]{0,62}$/.test(supabaseBucket)) {
  throw new Error("SUPABASE_STORAGE_BUCKET must be a valid bucket name.");
}

if (!["sqlite", "supabase"].includes(privateRecordsStorage)) {
  throw new Error("PRIVATE_RECORDS_STORAGE must be sqlite or supabase.");
}

if (privateRecordsStorage === "supabase" && !supabaseConfigured) {
  throw new Error(
    "Set SUPABASE_URL and SUPABASE_SECRET_KEY to store private records in Supabase.",
  );
}

const supabase = supabaseConfigured
  ? createClient(supabaseUrl, supabaseSecretKey, {
      auth: {
        autoRefreshToken: false,
        detectSessionInUrl: false,
        persistSession: false,
      },
    })
  : null;

mkdirSync(dataDirectory, { recursive: true });
mkdirSync(resolve(databasePath, ".."), { recursive: true });

const database = new DatabaseSync(databasePath);
database.exec(`
  CREATE TABLE IF NOT EXISTS portfolio (
    id TEXT PRIMARY KEY,
    source TEXT NOT NULL,
    after_source TEXT,
    alt TEXT NOT NULL,
    class_name TEXT NOT NULL,
    position INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS private_records (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('appointment', 'patient-card')),
    encrypted_payload TEXT NOT NULL,
    created_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending'
  )
`);
if (
  !database
    .prepare("PRAGMA table_info(private_records)")
    .all()
    .some((column) => column.name === "status")
) {
  database.exec(
    "ALTER TABLE private_records ADD COLUMN status TEXT NOT NULL DEFAULT 'pending'",
  );
}
if (
  !database
    .prepare("PRAGMA table_info(portfolio)")
    .all()
    .some((column) => column.name === "after_source")
) {
  database.exec("ALTER TABLE portfolio ADD COLUMN after_source TEXT");
}

const initialPortfolio = [
  {
    id: "chair",
    source: "/images/dental-chair.webp",
    alt: "Dental chair and treatment equipment in the clinic",
    className: "gallery-image--chair",
  },
  {
    id: "team",
    source: "/images/surgery-team.jpg",
    alt: "Members of the clinic's surgical care team",
    className: "gallery-image--team",
  },
  {
    id: "restoration",
    source: "/images/dental-bridge.webp",
    alt: "Dental bridge restoration",
    className: "gallery-image--restoration",
  },
  {
    id: "plaza",
    source: "/images/amadubem-plaza.webp",
    alt: "Amadubem Plaza, where the clinic is located",
    className: "gallery-image--plaza",
  },
];

const insertPortfolioItem = database.prepare(`
  INSERT OR IGNORE INTO portfolio (
    id, source, after_source, alt, class_name, position
  ) VALUES (?, ?, ?, ?, ?, ?)
`);

initialPortfolio.forEach((item, position) => {
  insertPortfolioItem.run(
    item.id,
    item.source,
    null,
    item.alt,
    item.className,
    position,
  );
});

const adminUsername = process.env.ADMIN_USERNAME || "";
const adminPassword = process.env.ADMIN_PASSWORD || "";
const sessionSecret = process.env.SESSION_SECRET || "";
const dataEncryptionKeyValue = process.env.DATA_ENCRYPTION_KEY || "";
if (dataEncryptionKeyValue && !/^[a-f\d]{64}$/i.test(dataEncryptionKeyValue)) {
  throw new Error("DATA_ENCRYPTION_KEY must be 64 hexadecimal characters.");
}
const dataEncryptionKey = dataEncryptionKeyValue
  ? Buffer.from(dataEncryptionKeyValue, "hex")
  : null;
const adminConfigured =
  adminUsername.length > 0 &&
  adminPassword.length >= 12 &&
  sessionSecret.length >= 32;

function inputError(message) {
  return Object.assign(new Error(message), { status: 400 });
}

function readTextField(body, field, label, maxLength, required = false) {
  const value = body[field];
  if (value === undefined || value === null || value === "") {
    if (required) {
      throw inputError(`${label} is required.`);
    }
    return "";
  }
  if (typeof value !== "string") {
    throw inputError(`${label} must be text.`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength || (required && trimmed.length < 2)) {
    throw inputError(`${label} must be between 2 and ${maxLength} characters.`);
  }
  return trimmed;
}

function validatePhone(value) {
  const phone = readTextField(
    { phone: value },
    "phone",
    "Phone number",
    40,
    true,
  );
  if (phone.length < 7 || !/^[\d+\s().-]+$/.test(phone)) {
    throw inputError("Enter a valid phone number.");
  }
  return phone;
}

function validateDate(
  value,
  label,
  { required = false, allowPast = false } = {},
) {
  const date = readTextField({ date: value }, "date", label, 10, required);
  if (!date) {
    return "";
  }
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    throw inputError(`${label} must be a valid date.`);
  }
  const today = new Date().toISOString().slice(0, 10);
  if (allowPast && date > today) {
    throw inputError(`${label} cannot be in the future.`);
  }
  if (!allowPast && date < today) {
    throw inputError(`${label} cannot be in the past.`);
  }
  return date;
}

const patientCardPlans = {
  individual: {
    id: "individual",
    label: "Individual card",
    amountNaira: 5000,
    people: 1,
  },
  family: {
    id: "family",
    label: "Family card (6 people)",
    amountNaira: 15000,
    people: 6,
  },
  maxillofacial: {
    id: "maxillofacial",
    label: "Maxillofacial services",
    amountNaira: 10000,
    people: 1,
  },
};

function validateIntakeRecord(kind, body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw inputError("Provide the requested form details.");
  }
  if (body.consent !== true) {
    throw inputError("Please confirm the privacy notice before submitting.");
  }

  if (kind === "appointment") {
    return {
      name: readTextField(body, "name", "Name", 120, true),
      phone: validatePhone(body.phone),
      service: readTextField(body, "service", "Requested service", 120, true),
      preferredDate: validateDate(body.preferredDate, "Preferred date"),
      message: readTextField(body, "message", "Message", 1000),
    };
  }

  if (kind === "patient-card") {
    const plan = Object.hasOwn(patientCardPlans, body.planId)
      ? patientCardPlans[body.planId]
      : null;
    if (!plan) {
      throw inputError("Choose a valid patient card plan.");
    }

    if (!Array.isArray(body.familyMembers)) {
      throw inputError("Provide the family member details.");
    }
    if (plan.id === "family" && body.familyMembers.length !== 5) {
      throw inputError(
        "A family card includes the primary patient and five other family members.",
      );
    }
    if (plan.id !== "family" && body.familyMembers.length !== 0) {
      throw inputError("Family member details require the family card plan.");
    }
    const familyMembers = body.familyMembers.map((member, index) => {
      if (!member || typeof member !== "object" || Array.isArray(member)) {
        throw inputError(`Family member ${index + 2} details are invalid.`);
      }
      return {
        name: readTextField(
          member,
          "name",
          `Family member ${index + 2} name`,
          120,
          true,
        ),
        dateOfBirth: validateDate(
          member.dateOfBirth,
          `Family member ${index + 2} date of birth`,
          { required: true, allowPast: true },
        ),
        medicalHistory: readTextField(
          member,
          "medicalHistory",
          `Family member ${index + 2} medical history`,
          1000,
        ),
      };
    });

    const allowedHistory = new Set([
      "heart-disease",
      "hypertension",
      "drug-allergies",
      "diabetes",
      "surgeries",
      "kidney-disease",
      "other",
    ]);
    if (
      !Array.isArray(body.medicalHistory) ||
      body.medicalHistory.some(
        (item) => typeof item !== "string" || !allowedHistory.has(item),
      )
    ) {
      throw inputError("Choose valid medical history options.");
    }

    return {
      plan,
      name: readTextField(body, "name", "Name", 120, true),
      phone: validatePhone(body.phone),
      address: readTextField(body, "address", "Address", 300, true),
      dateOfBirth: validateDate(body.dateOfBirth, "Date of birth", {
        required: true,
        allowPast: true,
      }),
      occupation: readTextField(body, "occupation", "Occupation", 120),
      religion: readTextField(body, "religion", "Religion", 100),
      tribe: readTextField(body, "tribe", "Tribe", 100),
      medicalHistory: [...new Set(body.medicalHistory)],
      medicalHistoryDetails: readTextField(
        body,
        "medicalHistoryDetails",
        "Medical history details",
        1500,
      ),
      remarks: readTextField(body, "remarks", "Special remarks", 1500),
      familyMembers,
    };
  }

  throw inputError("Unknown intake form.");
}

function encryptRecord(payload) {
  if (!dataEncryptionKey) {
    throw Object.assign(
      new Error("Secure patient record storage is not configured."),
      { status: 503 },
    );
  }
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", dataEncryptionKey, iv);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(payload), "utf8"),
    cipher.final(),
  ]);
  return [
    iv.toString("base64url"),
    cipher.getAuthTag().toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

function decryptRecord(value) {
  if (!dataEncryptionKey) {
    throw Object.assign(
      new Error("Secure patient record storage is not configured."),
      { status: 503 },
    );
  }
  const [encodedIv, encodedTag, encodedData] = value.split(".");
  if (!encodedIv || !encodedTag || !encodedData) {
    throw new Error("Stored record has an invalid encrypted format.");
  }
  const decipher = createDecipheriv(
    "aes-256-gcm",
    dataEncryptionKey,
    Buffer.from(encodedIv, "base64url"),
  );
  decipher.setAuthTag(Buffer.from(encodedTag, "base64url"));
  return JSON.parse(
    Buffer.concat([
      decipher.update(Buffer.from(encodedData, "base64url")),
      decipher.final(),
    ]).toString("utf8"),
  );
}

async function savePrivateRecord(kind, payload) {
  const id = randomUUID();
  const createdAt = new Date().toISOString();
  const status = kind === "patient-card" ? "pending-payment" : "pending";
  const record = {
    id,
    kind,
    encrypted_payload: encryptRecord(payload),
    created_at: createdAt,
    status,
  };
  if (privateRecordsStorage === "supabase") {
    const { error } = await supabase.from("private_records").insert(record);
    if (error) {
      throw new Error(`Could not save private record: ${error.message}`);
    }
  } else {
    database
      .prepare(
        "INSERT INTO private_records (id, kind, encrypted_payload, created_at, status) VALUES (?, ?, ?, ?, ?)",
      )
      .run(id, kind, record.encrypted_payload, createdAt, status);
  }
  return { id, createdAt };
}

async function readPrivateRecords() {
  let rows;
  if (privateRecordsStorage === "supabase") {
    const { data, error } = await supabase
      .from("private_records")
      .select("id, kind, status, encrypted_payload, created_at")
      .order("created_at", { ascending: false });
    if (error) {
      throw new Error(`Could not read private records: ${error.message}`);
    }
    rows = data.map(
      ({
        id,
        kind,
        status,
        encrypted_payload: encryptedPayload,
        created_at: createdAt,
      }) => ({ id, kind, status, encryptedPayload, createdAt }),
    );
  } else {
    rows = database
      .prepare(
        "SELECT id, kind, status, encrypted_payload AS encryptedPayload, created_at AS createdAt FROM private_records ORDER BY created_at DESC",
      )
      .all();
  }
  return rows.map(({ encryptedPayload, ...record }) => ({
    ...record,
    payload: decryptRecord(encryptedPayload),
  }));
}

async function findPrivateRecordKind(id) {
  if (privateRecordsStorage === "supabase") {
    const { data, error } = await supabase
      .from("private_records")
      .select("kind")
      .eq("id", id)
      .limit(1);
    if (error) {
      throw new Error(`Could not find private record: ${error.message}`);
    }
    return data[0] || null;
  }
  return (
    database.prepare("SELECT kind FROM private_records WHERE id = ?").get(id) ||
    null
  );
}

async function updatePrivateRecordStatus(id, status) {
  if (privateRecordsStorage === "supabase") {
    const { error } = await supabase
      .from("private_records")
      .update({ status })
      .eq("id", id);
    if (error) {
      throw new Error(`Could not update private record: ${error.message}`);
    }
    return;
  }
  database
    .prepare("UPDATE private_records SET status = ? WHERE id = ?")
    .run(status, id);
}

async function deletePrivateRecord(id) {
  if (privateRecordsStorage === "supabase") {
    const { data, error } = await supabase
      .from("private_records")
      .delete()
      .eq("id", id)
      .select("id");
    if (error) {
      throw new Error(`Could not delete private record: ${error.message}`);
    }
    return data.length;
  }
  return database.prepare("DELETE FROM private_records WHERE id = ?").run(id)
    .changes;
}

const loginAttempts = new Map();
const loginWindowMilliseconds = 15 * 60 * 1000;
const maxFailedLogins = 8;

function sendJson(response, status, value, headers = {}) {
  response.writeHead(status, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
    ...headers,
  });
  response.end(JSON.stringify(value));
}

function readJson(request, maxBytes = 64 * 1024) {
  return new Promise((resolveBody, rejectBody) => {
    if (!request.headers["content-type"]?.startsWith("application/json")) {
      rejectBody(
        Object.assign(new Error("Send a JSON request body."), { status: 415 }),
      );
      return;
    }

    const chunks = [];
    let bytesRead = 0;
    let tooLarge = false;

    request.on("data", (chunk) => {
      if (tooLarge) {
        return;
      }
      bytesRead += chunk.length;
      if (bytesRead > maxBytes) {
        tooLarge = true;
        rejectBody(
          Object.assign(new Error("Request body is too large."), {
            status: 413,
          }),
        );
        request.resume();
        return;
      }
      chunks.push(chunk);
    });

    request.on("end", () => {
      try {
        resolveBody(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        rejectBody(
          Object.assign(new Error("Request body must be valid JSON."), {
            status: 400,
          }),
        );
      }
    });

    request.on("error", rejectBody);
  });
}

function readBuffer(request, maxBytes) {
  return new Promise((resolveBody, rejectBody) => {
    const chunks = [];
    let bytesRead = 0;
    let tooLarge = false;

    request.on("data", (chunk) => {
      if (tooLarge) {
        return;
      }
      bytesRead += chunk.length;
      if (bytesRead > maxBytes) {
        tooLarge = true;
        rejectBody(
          Object.assign(new Error("Uploaded image is larger than 8 MB."), {
            status: 413,
          }),
        );
        request.resume();
        return;
      }
      chunks.push(chunk);
    });

    request.on("end", () => {
      if (!tooLarge) {
        resolveBody(Buffer.concat(chunks));
      }
    });
    request.on("error", rejectBody);
  });
}

async function readPortfolioImage(request) {
  const contentType = request.headers["content-type"]
    ?.split(";")[0]
    .trim()
    .toLowerCase();
  if (contentType !== "application/json") {
    return {
      contentType,
      image: await readBuffer(request, 8 * 1024 * 1024),
    };
  }

  const body = await readJson(request, 12 * 1024 * 1024);
  if (
    typeof body?.data !== "string" ||
    body.data.length > 11_184_812 ||
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
      body.data,
    )
  ) {
    throw Object.assign(new Error("The uploaded image is invalid."), {
      status: 400,
    });
  }
  return {
    contentType: body.contentType,
    image: Buffer.from(body.data, "base64"),
  };
}

function passwordsMatch(candidate, expected) {
  const candidateHash = createHash("sha256").update(candidate).digest();
  const expectedHash = createHash("sha256").update(expected).digest();
  return timingSafeEqual(candidateHash, expectedHash);
}

function createSessionToken(username) {
  const payload = Buffer.from(
    JSON.stringify({
      username,
      expiresAt: Math.floor(Date.now() / 1000) + sessionLifetimeSeconds,
    }),
  ).toString("base64url");
  const signature = createHmac("sha256", sessionSecret)
    .update(payload)
    .digest("base64url");
  return `${payload}.${signature}`;
}

function getSession(request) {
  if (!adminConfigured) {
    return null;
  }

  const cookie = request.headers.cookie
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("admc_admin_session="));
  const token = cookie?.slice("admc_admin_session=".length);
  const [payload, signature] = token?.split(".") || [];

  if (!payload || !signature) {
    return null;
  }

  const expectedSignature = createHmac("sha256", sessionSecret)
    .update(payload)
    .digest("base64url");

  if (
    signature.length !== expectedSignature.length ||
    !timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature))
  ) {
    return null;
  }

  try {
    const session = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    );
    if (
      session.username !== adminUsername ||
      session.expiresAt <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

function sessionCookie(token, maxAge = sessionLifetimeSeconds) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `admc_admin_session=${token}; HttpOnly; SameSite=Strict; Path=/api/admin; Max-Age=${maxAge}${secure}`;
}

function originIsAllowed(request) {
  const fetchSite = request.headers["sec-fetch-site"];
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    return false;
  }

  const origin = request.headers.origin;
  return !origin || allowedOrigins.has(origin);
}

function intakeTransportIsSecure(request) {
  if (request.socket.encrypted) {
    return true;
  }
  if (process.env.NODE_ENV !== "production") {
    return true;
  }
  const forwardedProtocol =
    process.env.TRUST_PROXY === "true"
      ? request.headers["x-forwarded-proto"]?.split(",")[0].trim().toLowerCase()
      : "";
  return forwardedProtocol === "https";
}

function loginIsBlocked(address) {
  const attempt = loginAttempts.get(address);
  if (!attempt) {
    return false;
  }
  if (Date.now() - attempt.startedAt >= loginWindowMilliseconds) {
    loginAttempts.delete(address);
    return false;
  }
  return attempt.failures >= maxFailedLogins;
}

function recordFailedLogin(address) {
  const now = Date.now();
  const attempt = loginAttempts.get(address);
  if (!attempt || now - attempt.startedAt >= loginWindowMilliseconds) {
    loginAttempts.set(address, { failures: 1, startedAt: now });
    return;
  }
  attempt.failures += 1;
}

async function readPortfolio() {
  if (supabase) {
    const { data, error } = await supabase
      .from("portfolio")
      .select("id, source, afterSource:after_source, alt, className:class_name")
      .order("position")
      .order("id");
    if (error) {
      throw error;
    }
    return data;
  }

  return database
    .prepare(
      "SELECT id, source, after_source AS afterSource, alt, class_name AS className FROM portfolio ORDER BY position, id",
    )
    .all();
}

function validatePortfolioSource(source, label) {
  if (typeof source !== "string" || !source) {
    throw Object.assign(new Error(`${label} image source is required.`), {
      status: 400,
    });
  }

  if (source.startsWith("/images/")) {
    const imageName = source.slice("/images/".length);
    if (
      !imageName ||
      source.includes("..") ||
      imageName !== imageName.split(/[\\/]/).pop() ||
      !/\.(avif|gif|jpe?g|png|webp)$/i.test(imageName)
    ) {
      throw Object.assign(
        new Error(
          `Choose a valid ${label.toLowerCase()} image from the images folder.`,
        ),
        { status: 400 },
      );
    }

    const imagePath = join(imageDirectory, imageName);
    if (!existsSync(imagePath) || !statSync(imagePath).isFile()) {
      throw Object.assign(new Error(`Image not found: ${source}`), {
        status: 400,
      });
    }
    return source;
  }

  let sourceUrl;
  try {
    sourceUrl = new URL(source);
  } catch {
    sourceUrl = null;
  }
  const projectUrl = supabase ? new URL(supabaseUrl) : null;
  const storagePath = projectUrl
    ? `${projectUrl.pathname.replace(/\/$/, "")}/storage/v1/object/public/${supabaseBucket}/portfolio/`
    : "";
  if (
    !sourceUrl ||
    !projectUrl ||
    sourceUrl.origin !== projectUrl.origin ||
    !sourceUrl.pathname.startsWith(storagePath) ||
    sourceUrl.search ||
    sourceUrl.hash
  ) {
    throw Object.assign(
      new Error(
        `${label} images must use a local /images/ path or this project's public portfolio storage.`,
      ),
      { status: 400 },
    );
  }
  return source;
}

function validatePortfolioItems(items) {
  if (!Array.isArray(items) || items.length > 24) {
    throw Object.assign(
      new Error("Portfolio must contain no more than 24 items."),
      {
        status: 400,
      },
    );
  }

  const ids = new Set();
  return items.map((item, position) => {
    if (
      !item ||
      typeof item.id !== "string" ||
      !/^[a-z0-9][a-z0-9-]{0,63}$/.test(item.id) ||
      ids.has(item.id)
    ) {
      throw Object.assign(
        new Error("Each portfolio item needs a unique valid ID."),
        {
          status: 400,
        },
      );
    }
    ids.add(item.id);

    const source = validatePortfolioSource(item.source, "Before");
    const afterSource =
      typeof item.afterSource === "string" && item.afterSource
        ? validatePortfolioSource(item.afterSource, "After")
        : null;

    if (
      typeof item.alt !== "string" ||
      item.alt.trim().length < 3 ||
      item.alt.trim().length > 180
    ) {
      throw Object.assign(
        new Error("Image descriptions must be 3–180 characters."),
        {
          status: 400,
        },
      );
    }

    const className =
      typeof item.className === "string" &&
      /^gallery-image--[a-z-]+$/.test(item.className)
        ? item.className
        : "gallery-image--chair";

    return {
      id: item.id,
      source,
      afterSource,
      alt: item.alt.trim(),
      className,
      position,
    };
  });
}

async function writePortfolio(items) {
  if (supabase) {
    const { error } = await supabase.rpc("replace_portfolio_items", {
      p_items: items.map(
        ({ id, source, afterSource, alt, className, position }) => ({
          id,
          source,
          after_source: afterSource,
          alt,
          class_name: className,
          position,
        }),
      ),
    });
    if (error) {
      throw error;
    }
    return;
  }

  const transaction = database.prepare(
    "INSERT INTO portfolio (id, source, after_source, alt, class_name, position) VALUES (?, ?, ?, ?, ?, ?)",
  );
  database.exec("BEGIN IMMEDIATE");
  try {
    database.prepare("DELETE FROM portfolio").run();
    items.forEach((item) => {
      transaction.run(
        item.id,
        item.source,
        item.afterSource,
        item.alt,
        item.className,
        item.position,
      );
    });
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

async function uploadPortfolioImage(contentType, image) {
  const contentTypes = new Map([
    ["image/avif", "avif"],
    ["image/gif", "gif"],
    ["image/jpeg", "jpg"],
    ["image/png", "png"],
    ["image/webp", "webp"],
  ]);
  const extension = contentTypes.get(contentType);
  if (!extension) {
    throw Object.assign(
      new Error("Choose a JPG, PNG, WebP, GIF, or AVIF image."),
      { status: 400 },
    );
  }
  if (!Buffer.isBuffer(image) || image.length === 0) {
    throw Object.assign(new Error("The uploaded image is empty."), {
      status: 400,
    });
  }
  if (image.length > 8 * 1024 * 1024) {
    throw Object.assign(
      new Error("Portfolio images must be no larger than 8 MB."),
      { status: 413 },
    );
  }

  const objectPath = `portfolio/${randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from(supabaseBucket)
    .upload(objectPath, image, {
      contentType,
      upsert: false,
    });
  if (error) {
    throw error;
  }
  const { data } = supabase.storage
    .from(supabaseBucket)
    .getPublicUrl(objectPath);
  return data.publicUrl;
}

function requireAdmin(request, response) {
  const session = getSession(request);
  if (!session) {
    sendJson(response, 401, { error: "Sign in to manage the portfolio." });
    return null;
  }
  return session;
}

const mimeTypes = new Map([
  [".css", "text/css; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".jpeg", "image/jpeg"],
  [".jpg", "image/jpeg"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
  [".webp", "image/webp"],
]);

async function serveClient(pathname, response) {
  const distDirectory = join(rootDirectory, "dist");
  const indexPath = join(distDirectory, "index.html");
  if (!existsSync(indexPath)) {
    sendJson(response, 404, {
      error: "Client build not found. Run npm run build.",
    });
    return;
  }

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    sendJson(response, 400, { error: "Invalid URL path." });
    return;
  }

  const requestedPath = resolve(distDirectory, `.${decodedPath}`);
  if (
    requestedPath !== distDirectory &&
    requestedPath !== indexPath &&
    !requestedPath.startsWith(`${distDirectory}${sep}`)
  ) {
    sendJson(response, 403, { error: "Invalid file path." });
    return;
  }

  const filePath =
    existsSync(requestedPath) && statSync(requestedPath).isFile()
      ? requestedPath
      : indexPath;
  const contents = await readFile(filePath);
  response.writeHead(200, {
    "Cache-Control":
      filePath === indexPath ? "no-cache" : "public, max-age=3600",
    "Content-Type":
      mimeTypes.get(extname(filePath)) || "application/octet-stream",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(contents);
}

async function handleRequest(request, response) {
  const requestUrl = new URL(request.url, `http://${request.headers.host}`);
  const route = `${request.method} ${requestUrl.pathname}`;

  if (route === "GET /api/health") {
    sendJson(response, 200, {
      ok: true,
      adminConfigured,
      portfolioStorage: supabase ? "supabase" : "sqlite",
      privateRecordsStorage,
    });
    return;
  }

  if (route === "GET /api/portfolio") {
    sendJson(response, 200, { items: await readPortfolio() });
    return;
  }

  if (route === "POST /api/intake/appointment") {
    if (!intakeTransportIsSecure(request)) {
      sendJson(response, 426, {
        error: "Submit patient information over a secure HTTPS connection.",
      });
      return;
    }
    if (!originIsAllowed(request)) {
      sendJson(response, 403, { error: "Request origin is not allowed." });
      return;
    }
    const body = await readJson(request, 24 * 1024);
    const payload = validateIntakeRecord("appointment", body);
    const record = await savePrivateRecord("appointment", payload);
    sendJson(response, 201, record);
    return;
  }

  if (route === "POST /api/intake/patient-card") {
    if (!intakeTransportIsSecure(request)) {
      sendJson(response, 426, {
        error: "Submit patient information over a secure HTTPS connection.",
      });
      return;
    }
    if (!originIsAllowed(request)) {
      sendJson(response, 403, { error: "Request origin is not allowed." });
      return;
    }
    const body = await readJson(request, 24 * 1024);
    const payload = validateIntakeRecord("patient-card", body);
    const record = await savePrivateRecord("patient-card", payload);
    sendJson(response, 201, { ...record, plan: payload.plan });
    return;
  }

  if (route === "GET /api/admin/session") {
    sendJson(response, 200, {
      configured: adminConfigured,
      authenticated: Boolean(getSession(request)),
      storageConfigured: Boolean(supabase),
    });
    return;
  }

  if (route === "POST /api/admin/login") {
    if (!intakeTransportIsSecure(request)) {
      sendJson(response, 426, {
        error: "Sign in over a secure HTTPS connection.",
      });
      return;
    }
    if (!originIsAllowed(request)) {
      sendJson(response, 403, { error: "Request origin is not allowed." });
      return;
    }
    if (!adminConfigured) {
      sendJson(response, 503, {
        error:
          "Admin login is not configured. Set ADMIN_USERNAME, ADMIN_PASSWORD, and SESSION_SECRET.",
      });
      return;
    }

    const address = request.socket.remoteAddress || "unknown";
    if (loginIsBlocked(address)) {
      sendJson(response, 429, {
        error: "Too many sign-in attempts. Try again later.",
      });
      return;
    }

    const body = await readJson(request);
    const username =
      body && typeof body.username === "string" ? body.username : "";
    const password =
      body && typeof body.password === "string" ? body.password : "";
    const usernameMatches = passwordsMatch(username, adminUsername);
    const passwordMatches = passwordsMatch(password, adminPassword);
    if (!usernameMatches || !passwordMatches) {
      recordFailedLogin(address);
      sendJson(response, 401, { error: "Username or password is incorrect." });
      return;
    }

    loginAttempts.delete(address);
    sendJson(
      response,
      200,
      {
        configured: true,
        authenticated: true,
        storageConfigured: Boolean(supabase),
      },
      { "Set-Cookie": sessionCookie(createSessionToken(adminUsername)) },
    );
    return;
  }

  if (route === "POST /api/admin/logout") {
    if (!originIsAllowed(request)) {
      sendJson(response, 403, { error: "Request origin is not allowed." });
      return;
    }
    sendJson(
      response,
      200,
      { authenticated: false },
      { "Set-Cookie": sessionCookie("", 0) },
    );
    return;
  }

  if (route === "GET /api/admin/records") {
    if (!intakeTransportIsSecure(request)) {
      sendJson(response, 426, {
        error: "Access private records over a secure HTTPS connection.",
      });
      return;
    }
    if (!requireAdmin(request, response)) {
      return;
    }
    sendJson(response, 200, { records: await readPrivateRecords() });
    return;
  }

  const recordDeleteMatch = requestUrl.pathname.match(
    /^\/api\/admin\/records\/([0-9a-f-]{36})$/i,
  );
  const appointmentApproveMatch = requestUrl.pathname.match(
    /^\/api\/admin\/records\/([0-9a-f-]{36})\/approve$/i,
  );
  if (request.method === "POST" && appointmentApproveMatch) {
    if (!intakeTransportIsSecure(request)) {
      sendJson(response, 426, {
        error: "Access private records over a secure HTTPS connection.",
      });
      return;
    }
    if (!originIsAllowed(request)) {
      sendJson(response, 403, { error: "Request origin is not allowed." });
      return;
    }
    if (!requireAdmin(request, response)) {
      return;
    }
    const record = await findPrivateRecordKind(appointmentApproveMatch[1]);
    if (!record) {
      sendJson(response, 404, { error: "Appointment request not found." });
      return;
    }
    if (record.kind !== "appointment") {
      sendJson(response, 400, {
        error: "Only appointment requests can be approved.",
      });
      return;
    }
    await updatePrivateRecordStatus(appointmentApproveMatch[1], "approved");
    sendJson(response, 200, { approved: true });
    return;
  }

  if (request.method === "DELETE" && recordDeleteMatch) {
    if (!intakeTransportIsSecure(request)) {
      sendJson(response, 426, {
        error: "Access private records over a secure HTTPS connection.",
      });
      return;
    }
    if (!originIsAllowed(request)) {
      sendJson(response, 403, { error: "Request origin is not allowed." });
      return;
    }
    if (!requireAdmin(request, response)) {
      return;
    }
    const deletedCount = await deletePrivateRecord(recordDeleteMatch[1]);
    if (deletedCount === 0) {
      sendJson(response, 404, { error: "Record not found." });
      return;
    }
    sendJson(response, 200, { deleted: true });
    return;
  }

  if (route === "PUT /api/admin/portfolio") {
    if (!originIsAllowed(request)) {
      sendJson(response, 403, { error: "Request origin is not allowed." });
      return;
    }
    if (!requireAdmin(request, response)) {
      return;
    }
    const body = await readJson(request);
    const items = validatePortfolioItems(body.items);
    await writePortfolio(items);
    sendJson(response, 200, { items: await readPortfolio() });
    return;
  }

  if (route === "POST /api/admin/portfolio/image") {
    if (!originIsAllowed(request)) {
      sendJson(response, 403, { error: "Request origin is not allowed." });
      return;
    }
    if (!requireAdmin(request, response)) {
      return;
    }
    if (!supabase) {
      sendJson(response, 503, {
        error: "Supabase Storage is not configured on this server.",
      });
      return;
    }
    const { contentType, image } = await readPortfolioImage(request);
    const source = await uploadPortfolioImage(contentType, image);
    sendJson(response, 201, { source });
    return;
  }

  if (requestUrl.pathname.startsWith("/api/")) {
    sendJson(response, 404, { error: "API endpoint not found." });
    return;
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    sendJson(response, 405, { error: "Method not allowed." });
    return;
  }

  await serveClient(requestUrl.pathname, response);
}

const server = createServer((request, response) => {
  handleRequest(request, response).catch((error) => {
    if (response.headersSent) {
      response.destroy(error);
      return;
    }
    console.error("Request failed:", error);
    sendJson(response, error.status || 500, {
      error: error.status
        ? error.message
        : "The server could not complete the request.",
    });
  });
});

server.listen(port, "0.0.0.0", () => {
  console.log(`ADMC server listening on http://localhost:${port}`);
  if (!adminConfigured) {
    console.warn(
      "Admin login is disabled until ADMIN_USERNAME, ADMIN_PASSWORD (12+ characters), and SESSION_SECRET (32+ characters) are configured.",
    );
  }
});
