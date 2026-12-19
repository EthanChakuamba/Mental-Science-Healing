# Deployment Guide - Mucusless & Mental Science Healing App

Step-by-step instructions for taking this project to production:

1. [Prerequisites & accounts](#1-prerequisites--accounts)
2. [Backend + PostgreSQL to production](#2-backend--postgresql-to-production)
3. [Web / PWA deployment (Vercel, Netlify or VPS)](#3-web--pwa-deployment)
4. [Admin Portal deployment](#4-admin-portal-deployment)
5. [Google Play Store (AAB + Play Billing)](#5-google-play-store)
6. [Apple App Store (IPA + In-App Purchases)](#6-apple-app-store)
7. [Payment webhooks: Paynow/EcoCash & Stripe](#7-payment-webhooks)
8. [Post-deploy checklist](#8-post-deploy-checklist)

---

## 1. Prerequisites & accounts

| Tool / account | Used for |
| --- | --- |
| Node.js 18+ | backend, admin build, Expo builds |
| PostgreSQL 14+ (managed or VPS) | production database |
| [Expo account](https://expo.dev) + EAS CLI (`npm i -g eas-cli`) | mobile builds & store submission |
| [Google Play Console](https://play.google.com/console) ($25 once) | Android release + Play Billing |
| [Apple Developer Program](https://developer.apple.com) ($99/yr) | iOS release + In-App Purchases |
| [Stripe](https://dashboard.stripe.com) | global card subscriptions |
| [Paynow Zimbabwe](https://www.paynow.co.zw) merchant account | EcoCash / OneMoney / local cards |
| Domain + DNS | API, PWA and admin portal |

You will deploy **one API** (backend), **one PWA** (mobile export), and **one
admin portal**. They can share a domain (e.g. `api.yourdomain.com`,
`app.yourdomain.com`, `admin.yourdomain.com`) or co-exist behind one nginx host.

---

## 2. Backend + PostgreSQL to production

### 2a. Provision the database

**Option A - managed (recommended):** Supabase, Neon, Amazon RDS or DigitalOcean
Managed Postgres. Create a `mucusless` database and note the connection string.

**Option B - VPS:** `sudo apt install postgresql`, then:

```bash
sudo -u postgres psql -c "CREATE USER mucusless WITH PASSWORD '<strong-password>';"
sudo -u postgres psql -c "CREATE DATABASE mucusless OWNER mucusless;"
```

### 2b. Configure and initialize

```bash
cd backend
cp .env.example .env
```

Edit `.env` (values matter in production):

```ini
NODE_ENV=production
DATABASE_URL=postgres://mucusless:<password>@<host>:5432/mucusless
JWT_SECRET=<64-hex-random>          # node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
JWT_REFRESH_SECRET=<different-64-hex>
MEDIA_TOKEN_SECRET=<different-64-hex>
WEB_ORIGINS=https://app.yourdomain.com,https://admin.yourdomain.com
PUBLIC_API_URL=https://api.yourdomain.com
UPLOAD_DIR=/var/lib/mucusless/uploads   # persistent volume!
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...         # from section 7
PAYNOW_INTEGRATION_ID=...
PAYNOW_INTEGRATION_KEY=...
GOOGLE_SERVICE_ACCOUNT_EMAIL=...        # section 5d
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n..."
APPLE_SHARED_SECRET=...                 # section 6c
```

The server refuses to start in production with default dev secrets - generate
them properly. Initialize the schema and seed (safe to re-run; it is idempotent):

```bash
npm ci --omit=dev
npm run db:init
```

### 2c. Run it (PM2 on a VPS)

```bash
sudo npm i -g pm2
pm2 start src/server.js --name mucusless-api
pm2 save && pm2 startup       # survives reboots
```

**Or Docker:** `docker build -t mucusless-api backend/ && docker run -d -p 4000:4000 --env-file backend/.env -v /var/lib/mucusless/uploads:/app/uploads mucusless-api`

### 2d. nginx reverse proxy + SSL

```nginx
server {
    listen 443 ssl http2;
    server_name api.yourdomain.com;
    ssl_certificate     /etc/letsencrypt/live/api.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.yourdomain.com/privkey.pem;

    client_max_body_size 100m;               # MP3 uploads
    proxy_read_timeout 120s;

    location / {
        proxy_pass http://127.0.0.1:4000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Issue the certificate with `sudo certbot --nginx -d api.yourdomain.com`
(TCP 80/443 open). Keep `backend/uploads` on a persistent volume or move MP3s
to object storage later - the audio URLs in the DB are relative (`/media/audio/...`),
so a CDN or bucket proxied under `/media` works without re-seeding.

---

## 3. Web / PWA deployment

Build the single-page PWA once:

```bash
cd mobile-app
EXPO_PUBLIC_API_URL=https://api.yourdomain.com npx expo export --platform web
# output: mobile-app/dist/
```

`dist/` contains `index.html`, `manifest.json` (PWA metadata) and `sw.js`
(service worker - cache-first for static assets, never for `/api`).

### Option A - Vercel

```bash
npm i -g vercel
cd mobile-app && vercel --prod
```

Project settings: Framework preset **Other**, build command
`npx expo export --platform web`, output directory `dist`, env
`EXPO_PUBLIC_API_URL=https://api.yourdomain.com`. Vercel rewrites are not
required because the mobile web client calls the API by absolute URL.

### Option B - Netlify

```bash
npm i -g netlify-cli
cd mobile-app && netlify deploy --prod --dir=dist
```

`netlify.toml` (optional, for SPA routing + SW headers):

```toml
[build]
  command = "npx expo export --platform web"
  publish = "dist"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

### Option C - VPS + nginx (same host as admin portal)

```nginx
server {
    listen 443 ssl http2;
    server_name app.yourdomain.com;
    root /var/www/mucusless-pwa;           # copy dist/ here
    index index.html;
    location / { try_files $uri $uri/ /index.html; }
    location = /sw.js { add_header Cache-Control "no-cache"; }
}
```

`sudo certbot --nginx -d app.yourdomain.com` for SSL. PWA installability
needs **HTTPS** - all three options above provide it.

---

## 4. Admin Portal deployment

```bash
cd admin-portal
VITE_API_BASE=https://api.yourdomain.com npm run build   # -> dist/
```

Deploy `dist/` to Vercel/Netlify (same flow as section 3) or serve it from the
same nginx VPS under `admin.yourdomain.com`. Add the admin origin to
`WEB_ORIGINS` in the backend `.env` (CORS) and restart the API.

Create the first admin in production: register a normal account, then promote it:

```bash
psql "$DATABASE_URL" -c "UPDATE users SET role='admin' WHERE email='<you@example.com>';"
```

(The seeded `admin@mucusless.app` also works after `db:init` - change its
password immediately via the sign-out-everywhere flow: rotate
`JWT_SECRET` + bump `token_version` for that user.)

---

## 5. Google Play Store

### 5a. App identity

- Package name: `app.mucusless.healing` (already set in `mobile-app/app.json`). Keep it or change once, before any store listing.

### 5b. Signing key

```bash
keytool -genkeypair -v -storetype PKCS12 \
  -keystore mucusless-release.jks -alias mucusless \
  -keyalg RSA -keysize 2048 -validity 10000
```

Store the `.jks` + passwords in a password manager. EAS can also manage keys:

```bash
cd mobile-app
eas credentials            # choose Android -> generate/upload keystore
```

### 5c. Build the AAB

`eas.json` already defines the `production` profile (app-bundle,
auto-increment version, production `EXPO_PUBLIC_API_URL`). Edit the env value
first, then:

```bash
eas build -p android --profile production
# -> produces app.mucusless.healing-<version>.aab (downloadable from the EAS URL)
```

Local alternative: `eas build --local -p android --profile production`.

### 5d. Play Billing subscriptions (Inner Circle)

1. Play Console -> your app -> **Monetize -> Products -> Subscriptions** -> Create:
   - `premium_monthly` - $9.99 / 1 month, base plan "auto-renew monthly"
   - `premium_annual` - $79.99 / 1 year, base plan "auto-renew yearly"
   (or set your own prices; then update **Admin Portal -> Subscriptions -> Pricing**
   so the app paywall matches, including the product IDs).
2. Backend verification needs a **service account**: Google Cloud Console ->
   create service account -> create JSON key -> in Play Console
   **Users & permissions** invite the service-account email with **View financial
   data** (Android Publisher API). Put its email + private key into the backend
   `.env` (`GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY`,
   `ANDROID_PACKAGE_NAME`).
3. The app calls `POST /api/subscriptions/store/verify` with the purchase token
   after `react-native-iap` completes the purchase; the server verifies against
   `subscriptionsv2` and grants premium until the store's own `expiryTime`.
   Note: `react-native-iap` requires a **dev-client build** (Expo Go cannot do
   store purchases) - `eas build -p android --profile development` gives you a
   testable APK.

### 5e. Store listing & the Health apps declaration

- **App category**: Health & Fitness. Content rating questionnaire: complete honestly (no user-generated video, no gambling).
- **Health apps declaration** (App content -> Health apps): declare that the app
  offers **general wellness guidance, not medical diagnosis/treatment**; the app
  does not require a prescription; it includes a visible medical disclaimer
  (Profile -> About, and every herb dosage line). Because fasting tools are
  locked for at-risk users, the "dangerous behavior promotion" declaration is "No".
- **Data safety form**: declare collection of name, email, phone (optional),
  age/height/weight + health flags, with **encrypted in transit (TLS)**, no ads,
  no data selling; health data deletion available on request (implement: delete user row cascades all data).
- **Privacy policy URL** (required): host a simple page on your domain stating what section 5e lists.
- **Testing**: internal testing track with a license-tester Gmail account to
  exercise Play Billing in test mode before production.

### 5f. Submit

```bash
eas submit -p android --latest      # or upload the .aab manually in Play Console
```

Complete: Store listing -> Content rating -> Data safety -> Health declaration
-> Pricing (free app; subscriptions are in-app) -> Countries -> **Release to
production**. First review typically takes 1-7 days.

---

## 6. Apple App Store

### 6a. Certificates & identifiers

1. Apple Developer -> **Certificates, IDs & Profiles** -> Identifiers -> new
   App ID `app.mucusless.healing` with capabilities **In-App Purchase** and
   **Background Modes -> Audio** (the `UIBackgroundModes: audio` key is already
   in `app.json`).
2. EAS manages signing: `eas credentials` (iOS) - accept generated distribution
   certificate + provisioning profile.

### 6b. Build & submit

```bash
cd mobile-app
eas build -p ios --profile production    # .ipa for App Store
eas submit -p ios --latest               # uploads to App Store Connect
```

Fill `submit.production.ios` in `eas.json` (appleId, ascAppId, appleTeamId) or
submit manually with Transporter.

### 6c. In-App Purchases & shared secret

1. App Store Connect -> your app -> **Subscriptions** -> create a Subscription
   Group ("Inner Circle") with:
   - `premium_monthly` - $9.99, 1 month
   - `premium_annual` - $79.99, 1 year
2. App-specific shared secret: App Store Connect -> App -> **App Information ->
   App-Specific Shared Secret** -> generate -> put into backend `.env`
   (`APPLE_SHARED_SECRET`, `APPLE_BUNDLE_ID=app.mucusless.healing`). The
   backend verifies receipts at `verifyReceipt` with automatic sandbox fallback
   (status 21007), so **Sandbox Apple ID testing works before release**.

### 6d. App Review compliance notes (wellness app)

- **Guideline 1.4.1 (medical apps)**: state clearly in review notes: "This app
  provides general wellness and lifestyle guidance (traditional herbal teas,
  hydration, fruit/vegetable rhythm, meditation). It does not diagnose, treat,
  or prescribe, and displays a persistent medical disclaimer. Safety triage
  locks fasting tools for pregnant users, minors' risk groups, and users on
  medication."
- Screenshots must show real UI (onboarding, rhythm dashboard, vitality gauge,
  audio studio) - no "healing promises" text in marketing copy.
- Demo account for review: create `review@mucusless.app` (free tier) and a
  premium demo, note the credentials in the **Review Notes** field so reviewers
  can see gated features.
- Subscription metadata: privacy policy URL + terms of use (EULA) links are
  required for auto-renewable subscriptions in App Store Connect.

---

## 7. Payment webhooks

### 7a. Stripe

1. Stripe Dashboard -> **Developers -> Webhooks** -> Add endpoint:
   `https://api.yourdomain.com/api/webhooks/stripe`
2. Subscribe to events: `checkout.session.completed`, `invoice.paid`,
   `customer.subscription.deleted`.
3. Copy the **Signing secret** (`whsec_...`) into backend `.env`
   (`STRIPE_WEBHOOK_SECRET`) and restart. The endpoint verifies the
   `stripe-signature` HMAC over the raw body (implementation in
   `src/routes/webhooks.routes.js`) - raw-body parsing is pre-mounted in `server.js`.
4. Renewals: `invoice.paid` re-verifies the subscription and extends the user's
   premium expiry to the store's new period end.
5. Local testing: `stripe listen --forward-to localhost:4000/api/webhooks/stripe`
   (gives a temporary `whsec_` for dev).

### 7b. Paynow / EcoCash

1. Paynow merchant portal -> **Integration settings**:
   - Integration ID + Integration Key -> backend `.env`
   - **Result URL**: `https://api.yourdomain.com/api/webhooks/paynow`
   - **Return URL**: `https://app.yourdomain.com/subscription-result` (browser redirect after payment)
2. Flow implemented by the backend:
   - app -> `POST /api/subscriptions/paynow/initiate` -> backend posts urlencoded
     fields + SHA512 hash to `https://www.paynow.co.zw/interface/initiatetransaction`
   - shopper pays via EcoCash/OneMoney/card on Paynow's hosted page
   - Paynow hits the result URL -> backend **re-polls the authoritative poll URL
     server-to-server** (hash-verified) instead of trusting callback fields
   - app polls `GET /api/subscriptions/paynow/status/:reference` every 4s and
     unlocks the tier when status = paid
3. EcoCash requires no extra config - it is a Paynow payment method.
   For EcoCash-only integration (bypassing Paynow) you would need a direct
   EcoCash merchant API contract; this build standardizes on Paynow, which
   supports EcoCash, OneMoney, InnBucks and cards out of the box.

### 7c. Reconciliation

- Every webhook and initiation is logged to `payment_events` (payload JSONB) -
  query it to reconcile discrepancies.
- Admin Portal -> **Subscriptions** shows recent payments, tier distribution
  and CSV exports (`/api/admin/export/payments.csv`).
- A payment that paid but never granted (e.g. webhook lost) can be granted
  manually: Admin -> Users -> Change tier -> premium + days.

---

## 8. Post-deploy checklist

- [ ] `curl https://api.yourdomain.com/api/health` -> `{"ok":true}`
- [ ] `curl https://api.yourdomain.com/api/health/db` -> `database: connected`
- [ ] `npm run db:init` completed with real password hashes (logins work)
- [ ] Register a fresh account in the PWA -> complete triage -> rhythm screen loads
- [ ] Scan/enter `HERB-2026-FREE` -> Herb Buyer unlocks, herb profiles open
- [ ] Buy a Stripe test-mode subscription (then switch to live keys) -> premium unlocks after webhook
- [ ] Paynow sandbox/first live transaction -> paid status poll works
- [ ] Play Billing + Apple IAP verified with service account / shared secret
- [ ] Audio: upload an MP3 in admin -> stream in app; premium download works offline (airplane mode)
- [ ] 6:30 PM reminder fires (device settings allow notifications)
- [ ] `pm2 status` (or container) healthy; certificates auto-renew (`certbot renew --dry-run`)
- [ ] Backups: `pg_dump` nightly cron + uploads volume snapshot

### Common production issues

| Symptom | Cause & fix |
| --- | --- |
| 401 loops after deploy | `JWT_SECRET` rotated -> users sign in again; expected once |
| Webhook 400 "signature" | wrong `whsec_` (test vs live) or a proxy altering the raw body |
| Paynow "hash mismatch" | Integration Key mismatch between .env and merchant portal |
| Play API 401 from backend | service account not invited in Play Console (financial data permission) |
| Apple 21002 from backend | wrong shared secret or receipt from wrong bundle id |
| Audio 403 in browser | media token expired (2h) - reopen the app to re-sign; expected |
| Store build can't reach API | `EXPO_PUBLIC_API_URL` must be the **public HTTPS** URL in the EAS profile |
