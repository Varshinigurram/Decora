# Décora — Staging Deployment Readiness Report

**Date:** 2027-01-01  
**Target Environment:** Staging (Vercel + Render + MongoDB Atlas)  
**Production Deployment Status:** **NOT DEPLOYED** (Production remains untouched as required)

---

## 1. Initial Readiness Audit Findings

Inspection of the repository (`client/`, `server/`, `.github/workflows/ci.yml`, `.gitignore`) confirmed the following baseline and staging blockers:

| Area | Finding | Resolution Applied |
| --- | --- | --- |
| **Node.js Runtime** | `v22.22.3` locally; `.github/workflows/ci.yml` runs Node `22`. | Standardized on Node `22` across CI and `render.yaml`. |
| **Cross-Site Cookies** | `server/src/utils/cookieConfig.js` hardcoded `sameSite: 'lax'`, which blocks cookie auth across `vercel.app` ↔ `onrender.com`. | Added `COOKIE_SAMESITE` (`none` in HTTPS staging, `lax` locally) and `COOKIE_SECURE` in `env.js` + `cookieConfig.js`. |
| **Reverse Proxy Headers** | `server/src/app.js` lacked `trust proxy`, risking `express-rate-limit` / IP errors behind Render's load balancer. | Added `app.set('trust proxy', 1)` in `server/src/app.js`. |
| **Server Bind Host** | `server/src/server.js` omitted explicit `0.0.0.0` bind host. | Bound explicitly to `'0.0.0.0'` on `env.PORT`. |
| **Multi-Origin CORS & CSRF** | `corsOptions` and `csrfMiddleware.js` supported only a single string `CLIENT_URL`. | Added comma-separated `CLIENT_URLS` parsing in `env.js`, `app.js`, and `csrfMiddleware.js`. |
| **Vercel SPA Routing** | No `client/vercel.json` existed; refreshing React Router routes on Vercel would 404. | Created `client/vercel.json` with `/(.*) -> /index.html` rewrite and security headers. |
| **CI Staging Trigger** | `.github/workflows/ci.yml` triggered only on `main`. | Added `staging` branch to `push` and `pull_request` triggers. |
| **Git Branch State** | Local `staging` branch already exists (`remotes/origin/main` exists; `origin/staging` not yet pushed). | Preserved `main` and `staging` without overwriting uncommitted work. |

---

## 2. Files Created & Modified

### Created
- `render.yaml` — Render Web Service Blueprint (`rootDir: server`, `npm ci`, `npm start`, `/api/v1/health`, `staging` branch, `sync: false` for all secrets).
- `client/vercel.json` — Vercel Vite build config, SPA rewrite rule, and HTTP security headers.
- `client/.env.example` — Documents public `VITE_API_BASE_URL` variable.
- `docs/STAGING_DEPLOYMENT_GUIDE.md` — End-to-end staging setup, env checklist, cookie/CORS guide, verification steps, and rollback instructions.
- `docs/DEPLOYMENT_READINESS_REPORT.md` — This readiness report.

### Modified
- `server/src/config/env.js` — Added `CLIENT_URLS`, `COOKIE_SAMESITE`, and `COOKIE_SECURE`.
- `server/src/utils/cookieConfig.js` — Applied `env.COOKIE_SAMESITE` and `env.COOKIE_SECURE` consistently across set/clear cookie helpers.
- `server/src/app.js` — Added `app.set('trust proxy', 1)` and `env.CLIENT_URLS` CORS origin matching.
- `server/src/middleware/csrfMiddleware.js` — Updated Origin/Referer checks to use `env.CLIENT_URLS`.
- `server/src/server.js` — Bound Express listener explicitly to `0.0.0.0`.
- `server/.env.example` — Documented `COOKIE_SAMESITE` and `COOKIE_SECURE`.
- `client/src/services/api.js` — Added production console warning if `VITE_API_BASE_URL` is unconfigured.
- `.github/workflows/ci.yml` — Enabled CI checks on `staging` pushes and Pull Requests.
- `README.md` — Added staging architecture summary and links to staging documentation.

---

## 3. Automated Checks Executed (Local)

- **Config Syntax Validation (`python` `yaml.safe_load` / `json.load`):** `.github/workflows/ci.yml`, `render.yaml`, and `client/vercel.json` all parsed cleanly (`ALL CONFIGS VALID`).
- **Backend Test Suite (`npm --prefix server test`):** **142 / 142** tests passed across 7 suites against isolated `decora_test` (`0` failed, `0` skipped).
- **Frontend Production Build (`npm --prefix client run build`):** Passed (`1726` modules transformed, built in `28.61s`).
- **Linting:** Not applicable (`client/package.json` and `server/package.json` have no `lint` script).

---

## 4. Platform Deployment Status & Confirmed URLs

- **Deployment Status:** **Prepared in repository; pending manual platform provisioning & push to `origin/staging`.**
- **Confirmed Deployed Staging URLs:** None yet (external Vercel, Render, and MongoDB Atlas account dashboards are not accessible from this environment).
- **Deployed Browser Verification Evidence:** Not applicable until Render + Vercel staging URLs are live; local automated tests and Vite production build are verified passing.

---

## 5. Remaining Manual Steps

1. Review and commit/push the `staging` branch to GitHub (`git push -u origin staging`).
2. Create the isolated MongoDB Atlas `decora_staging` database, restricted staging user, and run `node scripts/seedProducts.js` + `node scripts/seedAdmin.js` against `decora_staging`.
3. Create the Render Web Service from `render.yaml` (`staging` branch, `server/` root) and set `MONGODB_URI`, `CLIENT_URL`, `JWT_ACCESS_SECRET`, and `JWT_REFRESH_SECRET` in Render's secret environment settings.
4. Create the Vercel project (`staging` branch, `client/` root) and set `VITE_API_BASE_URL` to the Render service URL + `/api/v1`.
5. Run the live staging verification checklist in `docs/STAGING_DEPLOYMENT_GUIDE.md` (Section 9).

---

## 6. Known Limitations

- **Ephemeral Render Disk:** Consultation/offer uploads default to `server/storage`; unless a Render persistent disk is mounted at `STORAGE_ROOT_DIR`, uploaded images will not persist across Render redeploys/restarts.
- **Cross-Site Cookie Restrictions:** Cross-domain `vercel.app` ↔ `onrender.com` cookies rely on `SameSite=None; Secure`, which browsers with strict third-party cookie blocking enabled may reject; custom subdomains under one registrable domain (`app.<domain>` + `api.<domain>`) are recommended for production.

---

## 7. Production Confirmation

- **Production was NOT deployed.** All configurations (`render.yaml`, `client/vercel.json`, `ci.yml`, and `docs/STAGING_DEPLOYMENT_GUIDE.md`) target the `staging` branch and isolated `decora_staging` database only.
