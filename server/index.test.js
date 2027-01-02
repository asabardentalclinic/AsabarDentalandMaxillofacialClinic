import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

async function findOpenPort() {
  const listener = createServer();
  await new Promise((resolve) => listener.listen(0, "127.0.0.1", resolve));
  const { port } = listener.address();
  await new Promise((resolve, reject) => {
    listener.close((error) => (error ? reject(error) : resolve()));
  });
  return port;
}

test("admin can manage a portfolio and private appointment records", async (t) => {
  const dataDirectory = mkdtempSync(join(tmpdir(), "admc-server-test-"));
  const databasePath = join(dataDirectory, "test.sqlite");
  const legacyDatabase = new DatabaseSync(databasePath);
  legacyDatabase.exec(`
    CREATE TABLE private_records (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL CHECK (kind IN ('appointment', 'patient-card')),
      encrypted_payload TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
  `);
  legacyDatabase.close();
  const port = await findOpenPort();
  const origin = `http://localhost:${port}`;
  const child = spawn(
    process.execPath,
    [fileURLToPath(new URL("./index.js", import.meta.url))],
    {
      cwd: fileURLToPath(new URL("..", import.meta.url)),
      env: {
        ...process.env,
        ADMIN_USERNAME: "test-admin",
        ADMIN_PASSWORD: "test-password-for-admin",
        CLIENT_ORIGIN: origin,
        DATA_ENCRYPTION_KEY: "11".repeat(32),
        DATABASE_PATH: databasePath,
        NODE_ENV: "production",
        PORT: String(port),
        SESSION_SECRET: "test-session-secret-with-more-than-32-characters",
        SUPABASE_SECRET_KEY: "",
        SUPABASE_SERVICE_ROLE_KEY: "",
        SUPABASE_STORAGE_BUCKET: "admc-portfolio",
        SUPABASE_URL: "",
        TRUST_PROXY: "true",
      },
      stdio: "ignore",
    },
  );

  t.after(async () => {
    if (child.exitCode === null) {
      child.kill();
      await new Promise((resolve) => child.once("exit", resolve));
    }
    rmSync(dataDirectory, { recursive: true, force: true });
  });

  const baseUrl = `http://127.0.0.1:${port}`;
  let health;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (child.exitCode !== null) {
      assert.fail(`Server exited with code ${child.exitCode}.`);
    }
    try {
      health = await fetch(`${baseUrl}/api/health`);
      if (health.ok) {
        break;
      }
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }
  assert.equal(health?.status, 200);
  const healthResult = await health.json();
  assert.equal(healthResult.adminConfigured, true);
  assert.equal(healthResult.portfolioStorage, "sqlite");
  assert.equal(healthResult.privateRecordsStorage, "sqlite");

  const clientResponse = await fetch(baseUrl);
  assert.equal(clientResponse.status, 200);
  assert.match(await clientResponse.text(), /Asabar Dental/);
  for (const path of [
    "/about",
    "/services",
    "/portfolio",
    "/get-your-card",
    "/appointment",
    "/contact",
  ]) {
    const pageResponse = await fetch(`${baseUrl}${path}`);
    assert.equal(pageResponse.status, 200, `${path} should load directly`);
    assert.match(await pageResponse.text(), /id="root"/);
  }

  const portfolioResponse = await fetch(`${baseUrl}/api/portfolio`);
  const portfolio = await portfolioResponse.json();
  assert.equal(portfolio.items.length, 4);
  assert.equal(portfolio.items[0].afterSource, null);

  const unauthenticatedSave = await fetch(`${baseUrl}/api/admin/portfolio`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Origin: origin,
    },
    body: JSON.stringify({ items: portfolio.items }),
  });
  assert.equal(unauthenticatedSave.status, 401);

  const unauthenticatedUpload = await fetch(
    `${baseUrl}/api/admin/portfolio/image`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
      },
      body: JSON.stringify({}),
    },
  );
  assert.equal(unauthenticatedUpload.status, 401);

  const unauthenticatedRecords = await fetch(`${baseUrl}/api/admin/records`, {
    headers: { "X-Forwarded-Proto": "https" },
  });
  assert.equal(unauthenticatedRecords.status, 401);

  const insecureAppointmentSubmission = await fetch(
    `${baseUrl}/api/intake/appointment`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
      },
      body: JSON.stringify({}),
    },
  );
  assert.equal(insecureAppointmentSubmission.status, 426);

  const appointmentWithoutConsent = await fetch(
    `${baseUrl}/api/intake/appointment`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
        "X-Forwarded-Proto": "https",
      },
      body: JSON.stringify({
        name: "Ada Patient",
        phone: "08038011742",
        service: "Dental consultation",
        preferredDate: "",
        message: "",
        consent: false,
      }),
    },
  );
  assert.equal(appointmentWithoutConsent.status, 400);

  const appointmentSubmission = await fetch(
    `${baseUrl}/api/intake/appointment`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
        "X-Forwarded-Proto": "https",
      },
      body: JSON.stringify({
        name: "Ada Patient",
        phone: "08038011742",
        service: "Dental consultation",
        preferredDate: "",
        message: "Please call after 3pm",
        consent: true,
      }),
    },
  );
  assert.equal(appointmentSubmission.status, 201);

  const incompleteFamilyCardSubmission = await fetch(
    `${baseUrl}/api/intake/patient-card`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
        "X-Forwarded-Proto": "https",
      },
      body: JSON.stringify({
        planId: "family",
        familyMembers: [],
        consent: true,
      }),
    },
  );
  assert.equal(incompleteFamilyCardSubmission.status, 400);

  const patientCardSubmission = await fetch(
    `${baseUrl}/api/intake/patient-card`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
        "X-Forwarded-Proto": "https",
      },
      body: JSON.stringify({
        planId: "family",
        name: "Grace Patient",
        phone: "08055501234",
        address: "12 Example Street, Asaba",
        dateOfBirth: "1986-04-12",
        occupation: "Teacher",
        religion: "Optional faith",
        tribe: "Optional group",
        medicalHistory: ["hypertension", "drug-allergies"],
        medicalHistoryDetails: "Allergic to a test medicine",
        remarks: "Please call before visit",
        familyMembers: [
          {
            name: "Family member two",
            dateOfBirth: "2010-01-03",
            medicalHistory: "",
          },
          {
            name: "Family member three",
            dateOfBirth: "2012-02-04",
            medicalHistory: "Asthma",
          },
          {
            name: "Family member four",
            dateOfBirth: "2014-03-05",
            medicalHistory: "",
          },
          {
            name: "Family member five",
            dateOfBirth: "2016-04-06",
            medicalHistory: "",
          },
          {
            name: "Family member six",
            dateOfBirth: "2018-05-07",
            medicalHistory: "",
          },
        ],
        consent: true,
      }),
    },
  );
  assert.equal(patientCardSubmission.status, 201);

  const insecureLoginResponse = await fetch(`${baseUrl}/api/admin/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: origin,
    },
    body: JSON.stringify({
      username: "test-admin",
      password: "test-password-for-admin",
    }),
  });
  assert.equal(insecureLoginResponse.status, 426);

  const loginResponse = await fetch(`${baseUrl}/api/admin/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: origin,
      "X-Forwarded-Proto": "https",
    },
    body: JSON.stringify({
      username: "test-admin",
      password: "test-password-for-admin",
    }),
  });
  assert.equal(loginResponse.status, 200);
  const cookie = loginResponse.headers.get("set-cookie")?.split(";")[0];
  assert.ok(cookie);
  assert.equal((await loginResponse.json()).storageConfigured, false);

  const recordsResponse = await fetch(`${baseUrl}/api/admin/records`, {
    headers: { Cookie: cookie, "X-Forwarded-Proto": "https" },
  });
  assert.equal(recordsResponse.status, 200);
  const { records } = await recordsResponse.json();
  assert.equal(records.length, 2);
  assert.equal(
    records.find((record) => record.kind === "appointment").payload.name,
    "Ada Patient",
  );
  assert.deepEqual(
    records.find((record) => record.kind === "patient-card").payload
      .medicalHistory,
    ["hypertension", "drug-allergies"],
  );
  const familyCardRecord = records.find(
    (record) => record.kind === "patient-card",
  );
  assert.equal(familyCardRecord.payload.plan.amountNaira, 15000);
  assert.equal(familyCardRecord.payload.familyMembers.length, 5);
  assert.equal(familyCardRecord.status, "pending-payment");

  const appointmentRecord = records.find(
    (record) => record.kind === "appointment",
  );
  assert.equal(appointmentRecord.status, "pending");
  const approveResponse = await fetch(
    `${baseUrl}/api/admin/records/${appointmentRecord.id}/approve`,
    {
      method: "POST",
      headers: {
        Cookie: cookie,
        Origin: origin,
        "X-Forwarded-Proto": "https",
      },
      body: "{}",
    },
  );
  assert.equal(approveResponse.status, 200);
  const approvedRecordsResponse = await fetch(`${baseUrl}/api/admin/records`, {
    headers: { Cookie: cookie, "X-Forwarded-Proto": "https" },
  });
  const approvedRecords = await approvedRecordsResponse.json();
  assert.equal(
    approvedRecords.records.find((record) => record.id === appointmentRecord.id)
      .status,
    "approved",
  );

  const recordDb = new DatabaseSync(databasePath);
  const encryptedPayload = recordDb
    .prepare("SELECT encrypted_payload FROM private_records LIMIT 1")
    .get().encrypted_payload;
  assert.match(encryptedPayload, /^[\w-]+\.[\w-]+\.[\w-]+$/);
  assert.doesNotMatch(encryptedPayload, /Grace Patient|Optional faith/);
  recordDb.close();

  const deleteRecordResponse = await fetch(
    `${baseUrl}/api/admin/records/${familyCardRecord.id}`,
    {
      method: "DELETE",
      headers: {
        Cookie: cookie,
        Origin: origin,
        "X-Forwarded-Proto": "https",
      },
    },
  );
  assert.equal(deleteRecordResponse.status, 200);
  const remainingRecords = await fetch(`${baseUrl}/api/admin/records`, {
    headers: { Cookie: cookie, "X-Forwarded-Proto": "https" },
  });
  assert.equal((await remainingRecords.json()).records.length, 1);

  const uploadWithoutSupabase = await fetch(
    `${baseUrl}/api/admin/portfolio/image`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie,
        Origin: origin,
      },
      body: JSON.stringify({}),
    },
  );
  assert.equal(uploadWithoutSupabase.status, 503);

  const updatedItems = portfolio.items.map((item, index) =>
    index === 0
      ? {
          ...item,
          afterSource: "/images/surgery-team.jpg",
          alt: "Updated clinic portfolio description",
        }
      : item,
  );
  const saveResponse = await fetch(`${baseUrl}/api/admin/portfolio`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie,
      Origin: origin,
    },
    body: JSON.stringify({ items: updatedItems }),
  });
  assert.equal(saveResponse.status, 200);
  const savedPortfolio = await saveResponse.json();
  assert.equal(
    savedPortfolio.items[0].alt,
    "Updated clinic portfolio description",
  );
  assert.equal(savedPortfolio.items[0].afterSource, "/images/surgery-team.jpg");

  const invalidSave = await fetch(`${baseUrl}/api/admin/portfolio`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie,
      Origin: origin,
    },
    body: JSON.stringify({
      items: [
        {
          id: "invalid-path",
          source: "/images/../.env",
          alt: "Invalid image path",
          className: "gallery-image--chair",
        },
      ],
    }),
  });
  assert.equal(invalidSave.status, 400);

  const invalidAfterImage = await fetch(`${baseUrl}/api/admin/portfolio`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie,
      Origin: origin,
    },
    body: JSON.stringify({
      items: [
        {
          ...savedPortfolio.items[0],
          afterSource: "https://example.com/untrusted.jpg",
        },
      ],
    }),
  });
  assert.equal(invalidAfterImage.status, 400);

  const deleteResponse = await fetch(`${baseUrl}/api/admin/portfolio`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie,
      Origin: origin,
    },
    body: JSON.stringify({ items: savedPortfolio.items.slice(1) }),
  });
  assert.equal(deleteResponse.status, 200);
  assert.equal((await deleteResponse.json()).items.length, 3);

  const logoutResponse = await fetch(`${baseUrl}/api/admin/logout`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie,
      Origin: origin,
    },
    body: "{}",
  });
  assert.equal(logoutResponse.status, 200);

  const sessionResponse = await fetch(`${baseUrl}/api/admin/session`);
  assert.equal((await sessionResponse.json()).authenticated, false);
});

test("stores encrypted private records in Supabase when configured", async (t) => {
  const records = new Map();
  const supabaseServer = createServer(async (request, response) => {
    const requestUrl = new URL(request.url, `http://${request.headers.host}`);
    if (
      requestUrl.pathname !== "/rest/v1/private_records" ||
      request.headers.apikey !== "test-supabase-key"
    ) {
      response.writeHead(404).end();
      return;
    }

    const idFilter = requestUrl.searchParams.get("id");
    const filteredRows = () =>
      [...records.values()].filter(
        (record) => !idFilter || record.id === idFilter.replace(/^eq\./, ""),
      );
    if (request.method === "GET") {
      response.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
      });
      response.end(JSON.stringify(filteredRows()));
      return;
    }

    const chunks = [];
    for await (const chunk of request) {
      chunks.push(chunk);
    }
    const body = chunks.length
      ? JSON.parse(Buffer.concat(chunks).toString("utf8"))
      : {};

    if (request.method === "POST") {
      for (const record of Array.isArray(body) ? body : [body]) {
        records.set(record.id, record);
      }
      response.writeHead(201, {
        "Content-Type": "application/json; charset=utf-8",
      });
      response.end("[]");
      return;
    }

    if (request.method === "PATCH") {
      for (const record of filteredRows()) {
        records.set(record.id, { ...record, ...body });
      }
      response.writeHead(204).end();
      return;
    }

    if (request.method === "DELETE") {
      const deleted = filteredRows().map(({ id }) => ({ id }));
      for (const { id } of deleted) {
        records.delete(id);
      }
      response.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
      });
      response.end(JSON.stringify(deleted));
      return;
    }

    response.writeHead(405).end();
  });
  await new Promise((resolve) =>
    supabaseServer.listen(0, "127.0.0.1", resolve),
  );
  const supabasePort = supabaseServer.address().port;
  const dataDirectory = mkdtempSync(join(tmpdir(), "admc-supabase-test-"));
  const databasePath = join(dataDirectory, "test.sqlite");
  const port = await findOpenPort();
  const origin = `http://localhost:${port}`;
  const child = spawn(
    process.execPath,
    [fileURLToPath(new URL("./index.js", import.meta.url))],
    {
      cwd: fileURLToPath(new URL("..", import.meta.url)),
      env: {
        ...process.env,
        ADMIN_USERNAME: "test-admin",
        ADMIN_PASSWORD: "test-password-for-admin",
        CLIENT_ORIGIN: origin,
        DATA_ENCRYPTION_KEY: "22".repeat(32),
        DATABASE_PATH: databasePath,
        NODE_ENV: "production",
        PORT: String(port),
        PRIVATE_RECORDS_STORAGE: "supabase",
        SESSION_SECRET: "test-session-secret-with-more-than-32-characters",
        SUPABASE_SECRET_KEY: "test-supabase-key",
        SUPABASE_STORAGE_BUCKET: "admc-portfolio",
        SUPABASE_URL: `http://127.0.0.1:${supabasePort}`,
        TRUST_PROXY: "true",
      },
      stdio: "ignore",
    },
  );

  t.after(async () => {
    if (child.exitCode === null) {
      child.kill();
      await new Promise((resolve) => child.once("exit", resolve));
    }
    await new Promise((resolve, reject) =>
      supabaseServer.close((error) => (error ? reject(error) : resolve())),
    );
    rmSync(dataDirectory, { recursive: true, force: true });
  });

  const baseUrl = `http://127.0.0.1:${port}`;
  let health;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (child.exitCode !== null) {
      assert.fail(`Server exited with code ${child.exitCode}.`);
    }
    try {
      health = await fetch(`${baseUrl}/api/health`);
      if (health.ok) {
        break;
      }
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }
  assert.equal(health?.status, 200);
  assert.equal((await health.json()).privateRecordsStorage, "supabase");

  const submissionResponse = await fetch(`${baseUrl}/api/intake/appointment`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: origin,
      "X-Forwarded-Proto": "https",
    },
    body: JSON.stringify({
      name: "Supabase Patient",
      phone: "08038011742",
      service: "Dental consultation",
      preferredDate: "",
      message: "Supabase storage test",
      consent: true,
    }),
  });
  assert.equal(submissionResponse.status, 201);
  const submission = await submissionResponse.json();
  assert.equal(records.size, 1);
  const storedRecord = records.get(submission.id);
  assert.match(storedRecord.encrypted_payload, /^[\w-]+\.[\w-]+\.[\w-]+$/);
  assert.doesNotMatch(storedRecord.encrypted_payload, /Supabase Patient/);

  const loginResponse = await fetch(`${baseUrl}/api/admin/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: origin,
      "X-Forwarded-Proto": "https",
    },
    body: JSON.stringify({
      username: "test-admin",
      password: "test-password-for-admin",
    }),
  });
  assert.equal(loginResponse.status, 200);
  const cookie = loginResponse.headers.get("set-cookie")?.split(";")[0];
  assert.ok(cookie);

  const recordsResponse = await fetch(`${baseUrl}/api/admin/records`, {
    headers: { Cookie: cookie, "X-Forwarded-Proto": "https" },
  });
  assert.equal(recordsResponse.status, 200);
  const listedRecords = await recordsResponse.json();
  assert.equal(listedRecords.records[0].payload.name, "Supabase Patient");

  const approveResponse = await fetch(
    `${baseUrl}/api/admin/records/${submission.id}/approve`,
    {
      method: "POST",
      headers: {
        Cookie: cookie,
        Origin: origin,
        "X-Forwarded-Proto": "https",
      },
      body: "{}",
    },
  );
  assert.equal(approveResponse.status, 200);
  assert.equal(records.get(submission.id).status, "approved");

  const deleteResponse = await fetch(
    `${baseUrl}/api/admin/records/${submission.id}`,
    {
      method: "DELETE",
      headers: {
        Cookie: cookie,
        Origin: origin,
        "X-Forwarded-Proto": "https",
      },
    },
  );
  assert.equal(deleteResponse.status, 200);
  assert.equal(records.size, 0);
});
