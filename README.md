# Asabar Dental & Maxillofacial Clinic

A responsive React and Vite website for Asabar Dental and Maxillofacial Clinic
(ADMC), Asaba, Delta State.

## Run locally

1. Install Node.js 22.13 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and set `ADMIN_USERNAME`, a unique
   `ADMIN_PASSWORD` with at least 12 characters, and a random `SESSION_SECRET`
   with at least 32 characters. Set `DATA_ENCRYPTION_KEY` to 64 random
   hexadecimal characters; keep it private and backed up because patient
   records cannot be decrypted without it. `CLIENT_ORIGIN` can be left blank
   for local development. Supabase is optional locally; without its settings,
   the app keeps using SQLite. For phone testing, set `CLIENT_ORIGIN` to the
   exact origin opened on the phone (for example
   `http://<computer-LAN-IP>:5173`), keep both devices on the same network, and
   restart the API server.
4. In one terminal, run `npm run dev:server`.
5. In another terminal, run `npm run dev` and open the local URL printed by
   Vite.

## Production build

Run `npm run build`, then run `npm start` with the admin environment values
configured. Set `NODE_ENV=production` and `CLIENT_ORIGIN` to the exact HTTPS
site origin (`https://asabardentalandmaxillofacialclinic.com`) before starting
the server. Set `PRIVATE_RECORDS_STORAGE=supabase` to store appointment and
patient-card records in the configured Supabase project instead of local
SQLite. The local `.env` also permits localhost and the development LAN
origins. The server exposes the API and serves the production files from
`dist/`.

The home page (`/`) contains the hero, services, and about sections.
`/portfolio`, `/get-your-card`, `/appointment`, and `/contact` are separate
pages; `/about` and `/services` link back to their sections on the home page.
The admin dashboard remains at `/admin`. Internal page changes show a
full-screen skeleton loading state.

## Supabase portfolio storage

1. Create a Supabase project and open its SQL Editor.
2. Run [`supabase/setup.sql`](./supabase/setup.sql). It creates the portfolio
   table, a restricted replacement function, the private encrypted
   `private_records` table, the public-read `admc-portfolio` image bucket, and
   the initial portfolio entries.
3. Set `SUPABASE_URL` and `SUPABASE_SECRET_KEY` in the server's private
   environment. Use the project's secret API key only on the Node server; never
   add it to client-side `VITE_` variables. `SUPABASE_STORAGE_BUCKET` defaults
   to `admc-portfolio` and must match the bucket created by the SQL.
4. To preserve edits in the local SQLite portfolio, run
   `npm run migrate:portfolio` after setting the Supabase environment. This
   replaces the SQL-seeded portfolio rows with the local portfolio records.
5. Restart the server. With both Supabase values set, portfolio records and new
   image uploads use Supabase. Without them, the local app uses SQLite and
   existing image paths under `public/images`. Private appointment and
   patient-card records use Supabase when `PRIVATE_RECORDS_STORAGE=supabase`;
   otherwise they use local SQLite.

To copy existing local encrypted records to Supabase, first run the SQL setup
above, configure the same `DATA_ENCRYPTION_KEY` used by the local database,
then run `npm run migrate:private-records`. This transfers ciphertext without
decrypting it and does not overwrite rows that already have matching IDs.
Keep the local SQLite database until you have verified that the migrated
records can be opened in the admin dashboard.

The admin can upload JPG, PNG, WebP, GIF, or AVIF images up to 8 MB when
Supabase is configured. Add a before and after image pair to show an interactive
comparison slider; existing single-photo entries stay single-photo entries
until an after image is supplied. The public gallery shows four items at first
and reveals more in groups of four with **See more**. Edits and removals remain
drafts until **Save portfolio** is selected.

## Appointment requests and patient cards

The public **Request a visit** form saves an appointment request; it does not
confirm a booking. Before filling in the **Get your card** form, patients choose
an individual card (₦5,000), a six-person family card (₦15,000), or
maxillofacial services (₦10,000). Family-card requests include names, dates of
birth, and optional health-history notes for the other five members. Submitting
displays Moniepoint transfer instructions; payment is verified manually, not
through an online payment gateway. The payment dialog tells patients their
request is being processed and that the card will be sent to their submitted
phone number after payment is confirmed. Religion and tribe are optional. Both
forms require consent. These records are encrypted with AES-256-GCM before
being stored in SQLite or
Supabase and are only returned by an authenticated admin endpoint. Sign in at
the Admin section to review and delete appointment requests and patient cards.
Admins can approve an appointment and open a prefilled SMS draft, and each
patient-card request has a **Text client** link addressed to the submitted
phone number. The admin must tap **Send** in their messaging app. Actual SMS
delivery is not automated and does not use an SMS provider. Do not enter
emergency details into the website form.
The dashboard is separate from the public homepage and is available at
`/admin` (also linked in the footer).

Keep the same `DATA_ENCRYPTION_KEY` for as long as records must remain
readable. Back it up securely with the database; changing or losing it makes
existing records unreadable. Use HTTPS in production and limit admin access to
authorized clinic staff. Production intake requests are rejected unless the
Node server receives TLS directly or `TRUST_PROXY=true` is set behind a trusted
reverse proxy that overwrites `X-Forwarded-Proto`. The same check protects
admin sign-in and private record access. Never trust that header from untrusted
clients.

## Source formatting

Run `npm run format` to format the project files, or `npm run format:check` to
check formatting without changing files.

## Tests

Run `npm test` to verify the server's login, portfolio save and delete,
validation, and logout flow.

## Before publishing

- Confirm the clinic has permission to publish every photo, especially photos
  of identifiable people or clinical cases.
- Verify the phone, WhatsApp number, email, opening hours, exact address, and
  whether the clinic prefers “Shop” or “Suite” for 25/26.
- Confirm Dr Osagie's preferred public name and verify the stated credentials,
  specialist title, experience, aseptic-care description, and CAC registration
  before publication.
- Appointment requests are stored securely for admin review but do not confirm
  an appointment.
- Keep `.env` private and configure HTTPS in production so the admin session
  cookie is secure.
- Provide an exact map pin or official social links if desired.
