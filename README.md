# Mucusless & Mental Science Healing App

An offline-first wellness application built around Arnold Ehret's mucusless tradition and a mental-science practice: **a daily rhythm of traditional herbs, clean nourishment, and mental stillness** - with the Vitality formula **V = P - O** at its heart.

> **The client is the hero; the app is the guide.** Nothing here claims to be a miracle cure. Empathy (cleansing takes patience) is paired with Authority (traditional herbal precision and strict medical safety checks).

## What's inside

```
mucusless-healing-app/
├── README.md                  <- you are here (5-minute local setup)
├── DEPLOYMENT_GUIDE.md        <- Play Store, App Store, Web/PWA, payment webhooks
├── docker-compose.yml         <- one-command PostgreSQL for local dev
├── database/
│   ├── schema.sql             <- full PostgreSQL schema (14 tables)
│   └── seed.sql               <- herbs (incl. Mufandichimuka), vouchers, audio
│                                 transcripts, lessons, quotes, test users
├── backend/                   <- Node.js (Express) + PostgreSQL REST API
│   ├── src/server.js          <- app entry (port 4000)
│   ├── src/routes/            <- auth, onboarding, rhythm, vitality, herbs,
│   │                             scan, vouchers, audio, quotes, lessons,
│   │                             healer Q&A, subscriptions, webhooks, admin
│   ├── src/services/          <- vitality engine, safety checker, voucher
│   │                             service, payment adapters (Paynow/EcoCash,
│   │                             Stripe, Google Play, Apple IAP)
│   └── src/scripts/initDb.js  <- npm run db:init
├── admin-portal/              <- React + Vite + Tailwind dashboard (healer)
│   └── src/pages/             <- Dashboard, Users, Vouchers/QR, Herbs,
│                                 Content CMS, Subscriptions, Healer Inbox
└── mobile-app/                <- React Native (Expo SDK 52) + Expo Router
    ├── app/                   <- all screens (onboarding, 5 tabs, scanner,
    │                             player, paywall, healer Q&A)
    ├── src/components/        <- animated UI kit (Reanimated/Moti/Lottie)
    ├── src/lib/               <- API client, SQLite offline cache, offline
    │                             queue, vitality/safety mirrors
    └── src/stores/            <- zustand auth + global audio player
```

## Run everything locally in under 5 minutes

Prerequisites: **Node.js 18+**, **Docker** (for the database), and any OS.

### Running in Cursor (or VS Code)

Cursor is just a code editor - the project runs exactly as below, from Cursor's
built-in terminal. This repo ships Cursor-specific extras:

- **`.cursorrules`** (repo root) - gives Cursor's AI full project context: the
  architecture map, run commands, coding conventions, and the safety invariants
  it must never weaken (server-authoritative triage, V = P - O mirrors, tier
  checks, signed media tokens). Ask it things like "add a herb category filter
  to the dispensary" and it will follow the project's patterns.
- **`.vscode/launch.json`** - press **F5** to launch the API with debugging
  (breakpoints work), re-run `db:init --fresh`, or start the Vite admin portal
  and Expo dev server as tasks.
- **`.vscode/extensions.json`** - Cursor will suggest Prettier, Tailwind IntelliSense,
  React Native tools and Docker on first open.

Steps:

```bash
# 1. Open the project folder in Cursor (File -> Open Folder)
# 2. Open the integrated terminal (Ctrl+`) and run, in three terminal tabs:
docker compose up -d db          # tab 1: PostgreSQL
cd backend && npm install && cp .env.example .env && npm run db:init && npm run dev   # tab 2
cd admin-portal && npm install && npm run dev                          # tab 3
cd mobile-app && npm install && npx expo start                         # tab 4
```

Cursor opens its own preview for the admin portal at
`http://localhost:5173`, and the web PWA at the Expo URL (press `w`). For a
phone, scan the Expo QR from the terminal with the **Expo Go** app. When you
ask Cursor's AI (Ctrl+L) to change code, it reads `.cursorrules` automatically;
restart the backend tab (or F5) after backend changes to see them live.
```bash
# 1) Start PostgreSQL (one command)
docker compose up -d db

# 2) Backend API on http://localhost:4000
cd backend
cp .env.example .env              # defaults work with the compose file
npm install
npm run db:init                   # creates schema + seed + real password hashes
npm run dev                       # "Mucusless Healing API listening on :4000"

# 3) Admin portal on http://localhost:5173 (new terminal)
cd admin-portal
npm install
npm run dev                       # opens in your browser

# 4) Mobile app / PWA (new terminal)
cd mobile-app
npm install
npx expo start                    # press W = web PWA, A = Android, I = iOS
```

On a phone: install **Expo Go**, then scan the QR printed by `expo start`.
The app auto-detects the API at `http://<your-LAN-IP>:4000/api`. If your phone
cannot reach the machine, set the API URL explicitly when starting:

```bash
EXPO_PUBLIC_API_URL=http://192.168.1.100:4000 npx expo start
```

### Seeded logins (created by `npm run db:init`)

| Role | Email | Password |
| --- | --- | --- |
| Admin portal | `admin@mucusless.app` | `Healer#2026` |
| Healer inbox | `healer@mucusless.app` | `Healer#2026` |
| Herb Buyer demo (14-day vitality history) | `demo@mucusless.app` | `Demo#2026` |
| Inner Circle (premium) demo | `premium@mucusless.app` | `Premium#2026` |
| Gentle Nourishment Mode demo | `gentle@mucusless.app` | `Gentle#2026` |

Try the unlock flow with seeded voucher codes: **`HERB-2026-FREE`** (14 days),
**`HERB-2026-MUF-30`** (Mufandichimuka, 30 days), or the `LAUNCH-2026` batch
(e.g. `HERB-2026-A7K2QM`) - redeem them in the app's paywall or after scanning.

### Making the audio actually play

Four seeded tracks point at MP3s served by the backend. Either
1. drop files named `morning-alignment.mp3`, `emotional-clearing.mp3`,
   `evening-stillness.mp3`, `thought-as-soil.mp3` into `backend/uploads/audio/`, or
2. upload MP3s through **Admin Portal -> Audio & Lessons** (it sets the URLs for you).

All transcripts, titles, durations and tier gating are already seeded - the
"Morning Alignment" sample is the free-tier track.

## The three access tiers (RBAC, enforced server-side AND client-side)

| Feature | Free Explorer | Herb Buyer | Inner Circle |
| --- | :-: | :-: | :-: |
| Daily quote + one-tap share | Y | Y | Y |
| 3 intro lessons (Ehret, V=P-O, transition) | Y | Y | Y |
| View-only rhythm clock + hydration counter | Y | Y | Y |
| "Morning Alignment" sample audio (stream) | Y | Y | Y |
| QR scanner + voucher redemption | Y (voucher) | Y | Y |
| Full herb profiles, dosage, salad pairing | - | Y | Y |
| Personalized safety/contraindication checker | - | Y | Y |
| V = P - O tracker + weekly weight log | - | Y | Y |
| Full audio studio + offline downloads | - | - | Y |
| Multi-month dual-line charts, insights, badges | - | - | Y |
| Scheduled local notifications (customizable) | default | default | Y |
| Direct Healer Q&A | - | - | Y |

Expiry is automatic: an expired `herb_buyer`/`premium` tier silently reverts to
`free` on the next request. Unlock paths: package voucher (Herb Buyer) or
Stripe / Paynow-EcoCash / Google Play / Apple IAP subscription (Inner Circle).

## Safety model (non-negotiable rules implemented in code)

- Mandatory triage gate on first launch: 6 Yes/No flags + height/weight/age.
- **ANY "Yes" flag, or starting BMI <= 18.5** locks `is_gentle_mode = true`
  (Gentle Nourishment Mode): fasting timers locked, potent purgative herbs
  hidden entirely (404, not just styled), prominent medical consultation notice.
- Vitality safety floor: logged BMI <= 18.5 switches the dashboard to
  **Maintenance & Rebuilding Mode** (no weight-loss framing).
- Herb-level contraindication tags (`avoid_if_pregnant`, `avoid_if_hypertension`,
  `avoid_if_diabetes`, `avoid_if_kidney_liver`, `avoid_if_medicated`) are
  cross-referenced against user flags on every herb profile response.

## Vitality engine - exact formula

```
P          = 100 (fixed)
BMI        = weight_kg / (height_m ^ 2)
structural = 0 if BMI <= 23.5 else min(40, (BMI - 23.5) * 2.5)
functional = bloating(0-10) + fog(0-10) + mucus(0-10)      [max 30]
V          = 100 - (structural + functional)
```

Milestones unlock at V >= 60 / 70 / 80 / 90 (*Loosening, Sweeping, Lightening,
Aligned Vitality*). The identical math ships in the mobile client
(`src/lib/vitality.ts`) for instant previews; PostgreSQL remains the source of truth.

## Offline-first behaviour (mobile)

- **SQLite** (expo-sqlite) caches herbs, audio metadata, rhythm payloads and
  quotes; screens render instantly from cache when offline.
- A **pending-actions queue** captures morning-tea logs, water cups and
  vitality check-ins offline and flushes them automatically when connectivity
  returns (NetInfo-triggered).
- **Offline audio**: Inner Circle members download MP3s to device storage
  (expo-file-system); playback prefers the local copy with zero data.
- Auth tokens persist in **expo-secure-store** (AsyncStorage on web), with
  silent refresh-token rotation.

## API overview (all under `/api`)

| Group | Endpoints |
| --- | --- |
| auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `GET /auth/me`, `POST /auth/logout` |
| onboarding | `POST /onboarding/triage`, `POST /onboarding/protocol`, `GET /onboarding/status` |
| rhythm | `GET /rhythm/today`, `GET /rhythm/config`, `POST /rhythm/log`, `POST /rhythm/water`, `GET /rhythm/hydration` |
| vitality | `GET /vitality/summary`, `POST /vitality/log`, `GET /vitality/logs`, `GET /vitality/milestones`, `GET /vitality/insights` |
| herbs | `GET /herbs`, `GET /herbs/:id`, `GET /herbs/safety/check` |
| scan & vouchers | `POST /scan`, `POST /vouchers/redeem` |
| audio | `GET /audio`, `GET /audio/:id`, `GET /audio/:id/stream-url`, `GET /audio/:id/download-url` |
| content | `GET /quotes/daily`, `GET /lessons` |
| healer | `POST /healer/messages`, `GET /healer/messages` (premium) |
| subscriptions | `GET /subscriptions/plans`, `POST /subscriptions/paynow/initiate`, `GET /subscriptions/paynow/status/:ref`, `POST /subscriptions/stripe/checkout`, `GET /subscriptions/stripe/session/:id`, `POST /subscriptions/store/verify`, `GET /subscriptions/me` |
| webhooks | `POST /webhooks/stripe` (signature-verified), `GET|POST /webhooks/paynow` (hash-verified) |
| admin | `GET /admin/stats`, users CRUD + tier grants, `POST /admin/vouchers/generate` (QR PNGs), herbs/audio/lessons/quotes CRUD, inbox replies, settings, CSV exports |

Protected MP3s stream through `/media/audio/:file?token=<signed-JWT>` - the
server issues short-lived media tokens after a tier check, so raw files are
never publicly listable. Cover art is public.

## Stack decisions (one codebase, three targets)

- **Mobile + PWA**: React Native with **Expo SDK 52 + Expo Router v4** -
  Android, iOS and a single-page PWA (`npx expo export --platform web`,
  manifest + service worker in `mobile-app/public/`) all build from one
  TypeScript codebase. Animations use **React Native Reanimated 3 + Moti**
  (and one Lottie file for the gentle-mode shield) to keep 60fps physics-based
  motion on all platforms.
- **Backend**: Express + PostgreSQL with minimal dependencies
  (`express`, `pg`, `multer`, `qrcode`). JWT (HS256, dependency-free
  implementation in `src/utils/jwt.js`), scrypt password hashing, role-based
  middleware, in-memory rate limiting, and hash-verified payment webhooks.
- **Admin portal**: React 18 + Vite 5 + Tailwind CSS 3 + Recharts.

## Environment variables

Backend (`.env` - see `backend/.env.example`): `DATABASE_URL`, `JWT_SECRET`,
`JWT_REFRESH_SECRET`, `MEDIA_TOKEN_SECRET`, `WEB_ORIGINS`, `PUBLIC_API_URL`,
`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `PAYNOW_INTEGRATION_ID`,
`PAYNOW_INTEGRATION_KEY`, `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY`,
`ANDROID_PACKAGE_NAME`, `APPLE_SHARED_SECRET`, `APPLE_BUNDLE_ID`.
Payment features degrade gracefully with clear "not configured" errors until
keys are set.

Mobile: `EXPO_PUBLIC_API_URL` (set per EAS profile in `eas.json`).
Admin portal: `VITE_API_BASE` (defaults to the Vite dev proxy in dev, and
same-origin `/api` in production).

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `db:init` fails with ECONNREFUSED | `docker compose up -d db` first; check `DATABASE_URL` |
| Backend starts but warns "database not reachable" | endpoints will 500 until Postgres is up - see the warning text at boot |
| Phone can't reach API | use `EXPO_PUBLIC_API_URL=http://<LAN-IP>:4000` and same Wi-Fi |
| Play says audio requires tier | tiers are enforced - use `demo@mucusless.app` (Herb Buyer) or `premium@mucusless.app` |
| Paywall buttons disabled | Stripe/Paynow keys missing in `backend/.env` - the API returns a clear 503 |
| 401 loops in the admin portal | re-run `npm run db:init` (sentinel passwords get real hashes) |

Next step: **[DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md)** covers Google Play
(AAB + Play Billing), the Apple App Store (IPA + IAP), Web/PWA hosting and
wiring the Paynow/EcoCash + Stripe webhooks in production.
