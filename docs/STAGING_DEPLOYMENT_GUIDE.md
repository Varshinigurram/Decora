# Décora — Staging Deployment Guide

This guide documents how to deploy and verify the **Décora** staging environment using **Vercel** (Frontend), **Render** (Backend), **MongoDB Atlas** (Staging Database), and **GitHub** (`staging` branch + GitHub Actions CI).

> **Important:** Staging must remain completely isolated from local development and any future production database, secrets, or deployment branches.

---

## 1. Staging Architecture

```text
Customer / Tester Browser
   │
   ▼  HTTPS (SPA + React Router)
Vercel (Frontend — client/)
   │  VITE_API_BASE_URL=https://<render-service>.onrender.com/api/v1
   │  Axios withCredentials: true
   ▼  HTTPS REST API (/api/v1/*)
Render Web Service (Backend — server/)
   │  trust proxy = 1 | SameSite=None; Secure; HttpOnly cookies
   ▼  TLS (mongodb+srv://)
MongoDB Atlas (Dedicated Staging Cluster / Database: decora_staging)
```

---

## 2. Staging Branch Workflow

- `main` remains the stable baseline branch and is **never** automatically deployed to staging.
- `staging` is the dedicated branch wired to Render and Vercel staging previews.
- **GitHub Actions CI (`.github/workflows/ci.yml`):**
  - Triggers on `push` to `main` or `staging`, and `pull_request` targeting `main` or `staging`.
  - Runs `backend-ci` (`npm ci` + `npm test` against disposable `mongo:7`) and `frontend-ci` (`npm ci` + `npm run build`).

---

## 3. MongoDB Atlas Staging Setup

1. Create a dedicated Atlas project/cluster (or dedicated staging database `decora_staging` on an isolated staging cluster — **never** a production cluster).
2. Create a dedicated staging database user (e.g., `decora_staging_user`) with `readWrite` permissions scoped strictly to `decora_staging`.
3. **Network Access:**
   - Prefer private networking/VPC peering if on a paid Render + Atlas tier.
   - On Render free/starter tiers where outbound IPs are dynamic, restrict access as tightly as supported by your Render region outbound IPs rather than leaving an unrestricted permanent `0.0.0.0/0` rule open indefinitely; disable or tighten rules when staging is idle.
4. Copy the SRV connection string (`mongodb+srv://<user>:<password>@<cluster>.mongodb.net/decora_staging?retryWrites=true&w=majority`) and store it **only** in Render's secret environment variables (`MONGODB_URI`). Never commit it to Git.
5. **Initial Catalog Seeding (Idempotent, Non-Destructive):**
   - Run from `server/` with `MONGODB_URI` pointing strictly to `decora_staging`:
     ```bash
     npm ci
     node scripts/seedProducts.js
     ```
   - Normal mode inserts only missing canonical products (all 16 products, preserving stable `productId` and `slug` values) and skips existing records without overwriting operational fields. Do **not** run destructive force-seeding against active staging data.

---

## 4. Render Backend Configuration (`server/`)

A reproducible Render Blueprint is provided in [`render.yaml`](../render.yaml):

| Setting | Value |
| --- | --- |
| **Root Directory** | `server` |
| **Runtime** | Node.js (Node 22) |
| **Branch** | `staging` |
| **Build Command** | `npm ci` |
| **Start Command** | `npm start` (`node src/server.js`, binds `0.0.0.0:$PORT`) |
| **Health Check Path** | `/api/v1/health` |
| **Readiness Probe** | `/api/v1/ready` |
| **Auto-Deploy** | Enabled on `staging` branch |

> **Storage Note:** Uploaded consultation/offer images use `STORAGE_ROOT_DIR` (defaulting to `server/storage`). On Render's ephemeral filesystem, attach a persistent disk (e.g., `/var/data/decora-storage`) and set `STORAGE_ROOT_DIR=/var/data/decora-storage` if uploads must survive restarts.

---

## 5. Vercel Frontend Configuration (`client/`)

SPA fallback and security headers are configured in [`client/vercel.json`](../client/vercel.json):

| Setting | Value |
| --- | --- |
| **Root Directory** | `client` |
| **Framework Preset** | `Vite` |
| **Install Command** | `npm ci` |
| **Build Command** | `npm run build` |
| **Output Directory** | `dist` |
| **Git Branch** | `staging` (Preview / Staging environment) |
| **SPA Rewrite** | `/(.*)` → `/index.html` (prevents 404 on browser refresh) |

---

## 6. Environment-Variable Checklist

### Backend (Render Environment Variables)
| Variable | Required | Staging Value / Guidance |
| --- | --- | --- |
| `NODE_ENV` | Yes | `production` (enables strict secret validation & production security checks) |
| `PORT` | Yes | `10000` (or Render-injected `PORT`) |
| `MONGODB_URI` | Yes (Secret) | Atlas staging SRV URI targeting `decora_staging` |
| `CLIENT_URL` | Yes | Exact Vercel staging origin, e.g. `https://<your-staging-app>.vercel.app` (no trailing slash; comma-separated if multiple origins are needed) |
| `JWT_ACCESS_SECRET` | Yes (Secret) | Strong 64-byte random hex/base64 secret unique to staging |
| `JWT_REFRESH_SECRET` | Yes (Secret) | Distinct strong 64-byte random secret unique to staging |
| `BCRYPT_SALT_ROUNDS` | Yes | `10` (minimum enforced when `NODE_ENV=production`) |
| `COOKIE_SAMESITE` | Yes (Cross-Site) | `none` (required when Vercel and Render use different domains) |
| `COOKIE_SECURE` | Yes (Cross-Site) | `true` (required by browsers whenever `COOKIE_SAMESITE=none`) |
| `STORAGE_ROOT_DIR` | Optional | Persistent disk mount path, e.g. `/var/data/decora-storage` |

**Generating strong secrets locally without printing them to logs/files:**
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```
Run locally and paste the output directly into Render's Environment UI. Never commit secrets.

### Frontend (Vercel Environment Variables)
| Variable | Required | Staging Value |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Yes | `https://<your-render-service>.onrender.com/api/v1` |

> **Security Rule:** Never place database URIs, JWT secrets, or admin passwords in `VITE_*` variables—they are embedded into the public client bundle.

---

## 7. Authentication, Cookies, CORS & CSRF

- **HTTP-Only Cookies:** Access (`accessToken`, path `/`, 15 min) and refresh (`refreshToken`, path `/api/v1/auth`, 7 days) tokens remain HTTP-only cookies—no `localStorage` tokens.
- **Cross-Site HTTPS (`vercel.app` ↔ `onrender.com`):** Because these are distinct registrable domains, staging requires `COOKIE_SAMESITE=none` and `COOKIE_SECURE=true` (configured in `server/src/utils/cookieConfig.js`), alongside `app.set('trust proxy', 1)` in `server/src/app.js`.
- **Same-Site Custom Domains (Optional Future Improvement):** Using `app.<domain>` (Vercel) and `api.<domain>` (Render) allows `COOKIE_SAMESITE=lax; COOKIE_SECURE=true`, avoiding third-party cookie restrictions in strict privacy browsers.
- **CORS & CSRF:** Both `corsOptions` (`server/src/app.js`) and `validateOrigin` (`server/src/middleware/csrfMiddleware.js`) enforce exact origin matching against `CLIENT_URL` with `credentials: true` (never wildcard `*`).

---

## 8. Deployment Steps

1. Push the `staging` branch to GitHub (`git push -u origin staging`).
2. Confirm GitHub Actions **CI** passes on `staging`.
3. Provision MongoDB Atlas staging database (`decora_staging`) and seed the 16 canonical products (`node scripts/seedProducts.js`).
4. Create/sync the Render Web Service from `render.yaml` (or manually with `rootDir: server`), enter all secret env vars, and deploy `staging`.
5. Verify Render health & readiness endpoints:
   - `GET https://<render-service>.onrender.com/api/v1/health` → `200 HEALTHY`
   - `GET https://<render-service>.onrender.com/api/v1/ready` → `200 READY`
6. Create the Vercel project with root directory `client`, set `VITE_API_BASE_URL` to the Render URL + `/api/v1`, and deploy `staging`.
7. Update `CLIENT_URL` in Render to the exact `https://<vercel-staging>.vercel.app` URL (no trailing slash) and trigger a Render restart if needed.

---

## 9. Verification Procedures

After deployment, verify:
- **Public discovery:** Homepage, Inspiration, Shop (`/catalog`), Product Detail (`/catalog/chair-komorebi`), Customizer (`/customizer/chair-komorebi` price updates), and browser refresh on deep routes (verifying `vercel.json` SPA rewrite).
- **Auth & Cookies:** Register a staging test customer, inspect DevTools Network `Set-Cookie` (`HttpOnly; Secure; SameSite=None`), reload page (`GET /api/v1/auth/me` stays authenticated), and test logout.
- **Persistence:** Add wishlist item + reload; create design board + reload; save room planner layout + restore; submit consultation; place COD order and check `/orders`.
- **Authorization:** Confirm unauthenticated requests to `/wishlist`, `/boards`, `/orders`, `/admin/*` return `401`, and normal customer requests to `/api/v1/admin/*` return `403`.

---

## 10. Troubleshooting

| Symptom | Likely Cause | Fix |
| --- | --- | --- |
| Login returns `200` but `/auth/me` returns `401` immediately | Cross-site cookie blocked (`SameSite=Lax` on different domains or `Secure` missing) | Set `COOKIE_SAMESITE=none` and `COOKIE_SECURE=true` in Render; ensure HTTPS on both URLs |
| `403 Cross-origin request blocked: untrusted origin` | `CLIENT_URL` mismatch or trailing slash | Set `CLIENT_URL` to exact `https://<app>.vercel.app` without trailing `/` |
| Browser refresh on `/catalog` or `/orders` returns `404` | Vercel SPA rewrite missing | Ensure `client/vercel.json` is committed and Root Directory in Vercel is `client` |
| `429` or `express-rate-limit` proxy warning | Reverse proxy headers | Verified fixed via `app.set('trust proxy', 1)` in `server/src/app.js` |

---

## 11. Safe Staging Administrator Provisioning

Never seed a default admin password in code or documentation. Provision the staging administrator directly against `decora_staging` using `server/scripts/seedAdmin.js`:

```bash
cd server
ADMIN_EMAIL="admin@decora.com" ADMIN_PASSWORD="<strong-staging-password>" node scripts/seedAdmin.js
```

To rotate an existing staging admin password later:
```bash
ADMIN_EMAIL="admin@decora.com" ADMIN_PASSWORD="<new-strong-password>" node scripts/seedAdmin.js --force
```

---

## 12. Rolling Back a Staging Deployment

- **Vercel:** Open Vercel Dashboard → **Deployments** → locate the previous working staging deployment → **Promote to Preview / Rollback** (or revert the commit on `staging`).
- **Render:** Open Render Dashboard → **Events / Deploys** → click **Rollback to this deploy** on the last healthy build, or `git revert <commit>` on `staging` and push.
