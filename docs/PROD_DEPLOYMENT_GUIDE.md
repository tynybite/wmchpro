# 🚀 Production Deployment Guide — wmchpro

> **Stack:** Turborepo monorepo · Coolify on Hostinger VPS · GitHub Actions CI/CD  
> **Apps:** `packages/api` · `apps/portal` · `apps/landing`  
> **Branch strategy:** Single `main` branch — dev deploys automatically, prod deploys manually on demand.

---

## How It Works

```
push to main ──────────────────────────────→ dev  (auto, existing behavior)

GitHub Actions UI → Run workflow ──────────→ prod (manual, with approval gate)
```

| Action                         | Environment | Trigger              |
| ------------------------------ | ----------- | -------------------- |
| Push to `main`                 | `dev`       | Automatic (existing) |
| Click "Run workflow" in GitHub | `prod`      | Manual + approval    |

You stay on `main`. No extra branches needed.

---

## Step 1 — Create Production Apps in Coolify

You need **separate Coolify services** for production — do NOT reuse your dev apps.

### In Coolify Dashboard

1. Open Coolify (`http://<vps-ip>:8000`)
2. For each app (API, Portal, Landing), click **New Resource → Application**
3. Connect the same GitHub repo, same `main` branch
4. Set **production domains**:

| App     | Dev Domain (existing) | Prod Domain    |
| ------- | --------------------- | -------------- |
| API     | `api-dev.wadeh.in`    | `api.wadeh.in` |
| Portal  | `portal-dev.wadeh.in` | `app.wadeh.in` |
| Landing | `dev.wadeh.in`        | `wadeh.in`     |

5. Use the **exact same Build & Start commands** as your dev apps
6. Set production environment variables (Step 2)
7. Copy the **Deploy Webhook URL** for each — you'll need these in Step 3

> Update DNS records in Hostinger's domain panel to point prod domains to your VPS IP.

---

## Step 2 — Production Environment Variables

Set these directly in each Coolify production app's **Environment Variables** tab.  
**Do NOT copy your dev `.env` — especially secrets and API keys.**

```env
# API
DATABASE_URL="mysql://wmchpro_prod:<strong-password>@localhost:3306/wmchpro_prod"
JWT_SECRET="<generate-new-one>"
JWT_REFRESH_SECRET="<generate-new-one>"
PORT=3000

# SMTP
SMTP_HOST="smtp.hostinger.com"
SMTP_PORT=465
SMTP_USER="noreply@wadeh.in"
SMTP_PASS="<your-smtp-password>"

# Razorpay — MUST use LIVE keys for prod
RAZORPAY_KEY_ID=rzp_live_XXXXXXXXXXXXX
RAZORPAY_KEY_SECRET=<live-secret>
PUBLIC_RAZORPAY_KEY_ID=rzp_live_XXXXXXXXXXXXX

# Fast2SMS
FAST2SMS_API_KEY="<production-api-key>"
FAST2SMS_SENDER_ID="WMCHPR"

# URLs — production domains
NEXT_PUBLIC_API_URL="https://api.wadeh.in"
PUBLIC_API_URL="https://api.wadeh.in"
PUBLIC_PORTAL_URL="https://app.wadeh.in"
NEXT_PUBLIC_LANDING_URL="https://wadeh.in"
LANDING_URL="https://wadeh.in"
PORTAL_URL="https://app.wadeh.in"
CORS_ORIGINS="https://app.wadeh.in,https://wadeh.in"
```

**Generate strong JWT secrets:**

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Run twice — one for `JWT_SECRET`, one for `JWT_REFRESH_SECRET`.

---

## Step 3 — Setup GitHub Environment & Secrets

### 3A. Create a `prod` GitHub Environment

1. Go to your GitHub repo → **Settings → Environments → New environment**
2. Name it `prod`
3. Add **Environment protection rules**:
   - ✅ **Required reviewers** — add yourself
   - ✅ **Deployment branches** — restrict to `main` branch

This creates an **approval gate**: every prod deploy will pause and wait for you to click Approve.

### 3B. Add Secrets to the `prod` Environment

| Secret Name               | Value                                                |
| ------------------------- | ---------------------------------------------------- |
| `COOLIFY_TOKEN`           | Your Coolify API token (same as dev)                 |
| `COOLIFY_WEBHOOK_API`     | Webhook URL of the **production** API app in Coolify |
| `COOLIFY_WEBHOOK_PORTAL`  | Webhook URL of the **production** Portal app         |
| `COOLIFY_WEBHOOK_LANDING` | Webhook URL of the **production** Landing app        |

> **Where to find:** Coolify → Your prod app → Settings → Webhooks → Deploy Webhook

---

## Step 4 — Add the Workflow Files

Three new workflow files have been created:

```
.github/workflows/
├── deploy-api.yml          ← existing, dev (untouched)
├── deploy-portal.yml       ← existing, dev (untouched)
├── deploy-landing.yml      ← existing, dev (untouched)
├── deploy-api-prod.yml     ← NEW, prod
├── deploy-portal-prod.yml  ← NEW, prod
└── deploy-landing-prod.yml ← NEW, prod
```

Commit and push them to `main`:

```bash
git add .github/workflows/deploy-*-prod.yml
git commit -m "ci: add production deployment workflows"
git push origin main
```

---

## Step 5 — Setup Production Database

> ⚠️ Never share a database between dev and prod.

```bash
# SSH into your VPS
ssh root@<vps-ip>

# Enter MySQL
mysql -u root -p

CREATE DATABASE wmchpro_prod CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'wmchpro_prod'@'localhost' IDENTIFIED BY '<strong-password>';
GRANT ALL PRIVILEGES ON wmchpro_prod.* TO 'wmchpro_prod'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

Then run Prisma migrations on the production DB:

```bash
# In your Coolify shell or via SSH in the deployed container
DATABASE_URL="mysql://wmchpro_prod:<password>@localhost:3306/wmchpro_prod" npx prisma migrate deploy
```

---

## Step 6 — How to Deploy to Production

Once everything above is set up, your new workflow:

### Deploying (replaces your current manual process)

1. Make sure `main` is stable (already tested on dev environment)
2. Go to **GitHub → Actions tab**
3. Select `Deploy API — Production` (or Portal, or Landing)
4. Click **"Run workflow"** → fill in reason → click **Run**
5. Pre-flight checks (TypeScript + lint) run automatically
6. **Approval gate appears** — click **Review deployments → Approve**
7. Coolify deploys the prod app ✅

> Deploy all 3 apps if you've changed shared packages. Deploy only the affected app otherwise.

### Pre-deploy checklist (run locally first)

```bash
npm run typecheck    # No TypeScript errors
npm run lint         # No lint issues
npm run build        # Production build succeeds locally

# Confirm no test Razorpay keys in prod code
grep -r "rzp_test_" apps/ packages/
# ↑ Should return nothing if using live keys
```

---

## Step 7 — Post-Deploy Verification

**First 5 minutes (critical):**

```bash
curl https://api.wadeh.in/health      # API is up
```

- Open `wadeh.in` → landing page loads
- Open `app.wadeh.in` → login works
- Check Coolify logs for all 3 prod apps — look for errors

**Within 15 minutes:**

- Test email sending (trigger a password reset)
- Test a payment with Razorpay live keys
- Check for any 500 errors in API logs

---

## Step 8 — Rollback

If something goes wrong:

### Option A — Coolify (fastest, ~30 seconds)

1. Coolify → affected prod app → **Deployments** tab
2. Find the last working deployment → click **Redeploy**

### Option B — Git revert

```bash
git revert HEAD
git push origin main       # Triggers dev auto-deploy
# Then manually trigger prod workflow for the reverted commit
```

> **Rule:** Rollback first, debug later. Never leave users on a broken build.

---

## Quick Reference

| Task                | What to do                                                                 |
| ------------------- | -------------------------------------------------------------------------- |
| Deploy to **dev**   | Push to `main` (auto, existing)                                            |
| Deploy to **prod**  | GitHub Actions → Run workflow → Approve                                    |
| Rollback prod       | Coolify → Deployments → Redeploy previous                                  |
| Check prod health   | `curl https://api.wadeh.in/health`                                         |
| View prod logs      | Coolify → prod app → Logs                                                  |
| Generate JWT secret | `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| Run DB migrations   | `npx prisma migrate deploy` on VPS                                         |

---

## Pre-Go-Live Checklist

### GitHub

- [ ] `prod` environment created with required reviewers
- [ ] `COOLIFY_TOKEN` secret added to `prod` env
- [ ] `COOLIFY_WEBHOOK_API` added to `prod` env
- [ ] `COOLIFY_WEBHOOK_PORTAL` added to `prod` env
- [ ] `COOLIFY_WEBHOOK_LANDING` added to `prod` env
- [ ] 3 new workflow files committed to `main`

### Coolify

- [ ] 3 new production applications created (API, Portal, Landing)
- [ ] Production domains configured (`api.wadeh.in`, `app.wadeh.in`, `wadeh.in`)
- [ ] All production env vars set (especially Razorpay **live** keys)
- [ ] SSL/HTTPS enabled for all 3 prod domains

### Database

- [ ] `wmchpro_prod` database created with dedicated user
- [ ] Prisma migrations deployed to prod DB
