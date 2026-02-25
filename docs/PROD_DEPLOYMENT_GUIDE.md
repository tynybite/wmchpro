# 🚀 Production Deployment Guide — wmchpro

> **Stack:** Turborepo monorepo · Coolify on Hostinger VPS · GitHub Actions CI/CD  
> **Apps:** `packages/api` · `apps/portal` · `apps/landing`  
> **Current state:** `dev` environment is live. This guide adds a separate `prod` environment.

---

## Architecture Overview

```
GitHub (main branch) ──────────────────── triggers ──→ dev  environment (Coolify)
GitHub (prod  branch) ─── CI passes ──── triggers ──→ prod environment (Coolify)
```

| Branch | Environment | Purpose                           |
| ------ | ----------- | --------------------------------- |
| `main` | `dev`       | Staging / testing — current setup |
| `prod` | `prod`      | Live production traffic           |

---

## Step 1 — Create the `prod` Branch

```bash
# From your local machine
git checkout main
git pull origin main
git checkout -b prod
git push origin prod
```

> This is your **protected production branch**. Never force-push to it.

---

## Step 2 — Create Production Apps in Coolify

For each of the three apps, you need a **separate Coolify service** pointed at the `prod` branch.

### 2A. In Coolify Dashboard

1. Open your Coolify instance (e.g. `http://<vps-ip>:8000`)
2. For each app (API, Portal, Landing):
   - Click **New Resource → Application**
   - Connect the same GitHub repo
   - Set **Branch** to `prod`
   - Set a **production-appropriate domain** (see table below)
   - Configure **Build Command** and **Start Command** (same as dev)
   - Set **Environment Variables** from Step 3

### 2B. Recommended Domain Mapping

| App     | Dev Domain            | Prod Domain                         |
| ------- | --------------------- | ----------------------------------- |
| API     | `api-dev.wadeh.in`    | `api.wadeh.in`                      |
| Portal  | `portal-dev.wadeh.in` | `portal.wadeh.in` or `app.wadeh.in` |
| Landing | `dev.wadeh.in`        | `wadeh.in`                          |

> Update your DNS records accordingly in Hostinger's DNS zone manager.

### 2C. Copy Webhooks

After creating each production app in Coolify, copy its **Deploy Webhook URL** — you'll need these in Step 4.

---

## Step 3 — Configure Production Environment Variables

> ⚠️ **Never commit production secrets to Git.** Use GitHub Secrets exclusively.

### 3A. Create a `prod` GitHub Environment

1. Go to your GitHub repo → **Settings → Environments**
2. Click **New environment** → name it `prod`
3. Add **Environment Protection Rules**:
   - ✅ Required reviewers (add yourself or a teammate)
   - ✅ Restrict deployments to `prod` branch only

### 3B. Add GitHub Secrets to the `prod` Environment

| Secret Name               | Value                                 |
| ------------------------- | ------------------------------------- |
| `COOLIFY_TOKEN`           | Same Coolify API token as dev         |
| `COOLIFY_WEBHOOK_API`     | Webhook from Coolify prod API app     |
| `COOLIFY_WEBHOOK_PORTAL`  | Webhook from Coolify prod Portal app  |
| `COOLIFY_WEBHOOK_LANDING` | Webhook from Coolify prod Landing app |

### 3C. Production Environment Variables (set in Coolify, not GitHub)

Update these in each Coolify production app's **Environment Variables** tab:

```env
# API — Production
DATABASE_URL="mysql://root:<prod-password>@localhost:3306/wmchpro_prod"
JWT_SECRET="<strong-random-32-char-secret>"
JWT_REFRESH_SECRET="<strong-random-32-char-secret>"
PORT=3000

# SMTP
SMTP_HOST="smtp.hostinger.com"
SMTP_PORT=465
SMTP_USER="noreply@wadeh.in"
SMTP_PASS="<production-smtp-password>"

# Razorpay — SWITCH TO LIVE KEYS
RAZORPAY_KEY_ID=rzp_live_XXXXXXXXXXXXX
RAZORPAY_KEY_SECRET=<live-secret>
PUBLIC_RAZORPAY_KEY_ID=rzp_live_XXXXXXXXXXXXX

# Fast2SMS
FAST2SMS_API_KEY="<production-api-key>"
FAST2SMS_SENDER_ID="WMCHPR"

# URLs — point to production domains
NEXT_PUBLIC_API_URL="https://api.wadeh.in"
PUBLIC_API_URL="https://api.wadeh.in"
PUBLIC_PORTAL_URL="https://app.wadeh.in"
NEXT_PUBLIC_LANDING_URL="https://wadeh.in"
LANDING_URL="https://wadeh.in"
PORTAL_URL="https://app.wadeh.in"
CORS_ORIGINS="https://app.wadeh.in,https://wadeh.in"
```

> 🔑 **JWT Secrets:** Generate strong secrets:
>
> ```bash
> node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
> ```

---

## Step 4 — Add Production GitHub Actions Workflows

Three new workflow files have been created alongside this guide. They are located at:

- `.github/workflows/deploy-api-prod.yml`
- `.github/workflows/deploy-portal-prod.yml`
- `.github/workflows/deploy-landing-prod.yml`

### What's different from dev workflows

| Feature            | Dev (`main` branch) | Prod (`prod` branch)                  |
| ------------------ | ------------------- | ------------------------------------- |
| Trigger branch     | `main`              | `prod`                                |
| GitHub Environment | `dev`               | `prod` (with protection rules)        |
| Pre-flight checks  | ❌ None             | ✅ TypeScript + Build check           |
| Manual approval    | ❌ No               | ✅ Yes (via GitHub Environment rules) |
| Secrets used       | `dev` env secrets   | `prod` env secrets                    |

---

## Step 5 — Database: Separate Production Database

> ⚠️ **Critical:** Do NOT share the dev database with production.

### 5A. Create a new MySQL database on your VPS

```bash
# SSH into your VPS
ssh root@<your-vps-ip>

# Enter MySQL
mysql -u root -p

# Create prod DB and user
CREATE DATABASE wmchpro_prod CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'wmchpro_prod'@'localhost' IDENTIFIED BY '<strong-password>';
GRANT ALL PRIVILEGES ON wmchpro_prod.* TO 'wmchpro_prod'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

### 5B. Apply Migrations to Production DB

```bash
# On VPS, in your production API directory (managed by Coolify)
DATABASE_URL="mysql://wmchpro_prod:<password>@localhost:3306/wmchpro_prod" npx prisma migrate deploy
```

> Run migrations **before** deploying the first production build.

---

## Step 6 — First Production Deploy

### Pre-flight checklist (run locally before every prod deploy)

```bash
# 1. TypeScript check (all packages)
npm run typecheck

# 2. Lint
npm run lint

# 3. Production build test
npm run build

# 4. Confirm you're using live Razorpay keys (NOT test keys)
grep -r "rzp_test_" apps/ packages/  # Should return nothing!
```

### Trigger the deploy

```bash
# On your local machine
git checkout prod
git merge main          # or cherry-pick specific commits
git push origin prod    # ← This triggers the GitHub Actions prod workflows
```

> GitHub will pause at the **Environment Protection Gate** and ask for your approval before triggering Coolify.

---

## Step 7 — Post-Deploy Verification (Do This Every Time)

### Immediately after deploy (first 5 minutes)

```bash
# Health check API
curl https://api.wadeh.in/health

# Check Coolify logs for all 3 apps — look for errors

# Quick smoke test
# 1. Open wadeh.in → landing loads
# 2. Open app.wadeh.in → portal login works
# 3. Submit a test application (use test mode if needed)
```

### After 15 minutes

- Check application error logs in Coolify
- Verify email sending works (test password reset or OTP)
- Confirm Razorpay live payments work with a ₹1 test transaction

### After 1 hour

- Check server memory and CPU in Coolify metrics
- Review any 4xx/5xx rates in logs

---

## Step 8 — Rollback Plan

If something goes wrong after a prod deploy:

### Option A: Rollback in Coolify (Fastest)

1. Open Coolify → affected app
2. Go to **Deployments** tab
3. Find the last stable deployment
4. Click **Redeploy** on it

### Option B: Git rollback

```bash
git checkout prod
git revert HEAD         # Creates a revert commit
git push origin prod    # Triggers redeploy automatically
```

> **Rule:** Rollback FIRST, debug LATER. Never leave users on a broken build.

---

## Ongoing Workflow

```
Daily development
      │
      ▼
feature branches ──→ main (dev) ──→ tested & stable ──→ prod branch ──→ production
                                          ↑
                              Merge only when stable on dev
```

### Release process (recommended)

1. Develop on feature branches
2. PR → `main` (triggers dev deploy automatically)
3. Test on dev environment (`api-dev.wadeh.in`, `portal-dev.wadeh.in`)
4. When stable: `git checkout prod && git merge main && git push origin prod`
5. Approve the GitHub Environment gate
6. Monitor production for 15 minutes

---

## Quick Reference Card

| Task                | Command / Action                                                           |
| ------------------- | -------------------------------------------------------------------------- |
| Deploy to dev       | Push to `main`                                                             |
| Deploy to prod      | Push to `prod` → approve GitHub gate                                       |
| Rollback prod       | Redeploy previous in Coolify                                               |
| Check prod health   | `curl https://api.wadeh.in/health`                                         |
| View prod logs      | Coolify → App → Logs                                                       |
| Generate JWT secret | `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| Apply DB migrations | `npx prisma migrate deploy` on VPS                                         |

---

## Secrets Checklist

Before going live, confirm these are configured in the `prod` GitHub Environment:

- [ ] `COOLIFY_TOKEN`
- [ ] `COOLIFY_WEBHOOK_API` (production app webhook)
- [ ] `COOLIFY_WEBHOOK_PORTAL` (production app webhook)
- [ ] `COOLIFY_WEBHOOK_LANDING` (production app webhook)

And these are set in Coolify production apps' env vars:

- [ ] `DATABASE_URL` → points to `wmchpro_prod` database
- [ ] `JWT_SECRET` → strong random string (not the dev one!)
- [ ] `JWT_REFRESH_SECRET` → strong random string
- [ ] `RAZORPAY_KEY_ID` → `rzp_live_*` (NOT `rzp_test_*`)
- [ ] `RAZORPAY_KEY_SECRET` → live secret
- [ ] `CORS_ORIGINS` → production domains only
- [ ] All `NEXT_PUBLIC_*` / `PUBLIC_*` URLs → production domains
