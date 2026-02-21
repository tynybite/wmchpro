# 🎼 Orchestration Report: WMCH-Pro Codebase Audit

### Task

Full codebase report, issues, vulnerability, security concerns, what's bad, what can we make good, and what to optimize in `wmchpro`.

### Mode

[EXECUTION]

### Agents Invoked (MINIMUM 3)

| #   | Agent                 | Focus Area                                 | Status |
| --- | --------------------- | ------------------------------------------ | ------ |
| 1   | `project-planner`     | Orchestration setup and dependency mapping | ✅     |
| 2   | `security-auditor`    | automated `security_scan` & npm audit      | ✅     |
| 3   | `backend-specialist`  | code review of APIs, DB, auth logic        | ✅     |
| 4   | `frontend-specialist` | SEO verification and structure check       | ✅     |

### Verification Scripts Executed

- [x] `security_scan.py` → Found 17 npm vulnerabilities & missing headers
- [x] `npm audit` → Confirmed High severity dependency issues
- [x] `npm run lint` → Failed (ESLint not configured initialized for `portal`)
- [x] `npm run typecheck` → Ran across workspace

---

## 🔍 Key Findings

### 1. **[security-auditor]**: Dependency & Configuration Vulnerabilities

**Priority: HIGH**

- **NPM Audit:** 17 High-severity vulnerabilities detected in the dependency tree (e.g., `minimatch` ReDoS, `nodemailer` DoS). This is a critical supply-chain risk (A03:2021/A03:2025).
- **Security Headers:** Missing basic HTTP security headers (CSP, HSTS, X-Frame-Options) across the application.

### 2. **[backend-specialist]**: Architectural Flaw in Authentication

**Priority: HIGH**

- **In-Memory State:** `packages/api/src/routes/auth.ts` uses JavaScript memory `Map` structures for critical security features:
  - Account lockout tracking (`loginAttempts`)
  - Cross-origin auth code exchanges (`authCodeStore`)
  - Password reset tokens (`resetTokenStore`)
- **Impact:** If the Node process restarts, _all lockouts and reset tokens are wiped_. If the app is scaled to multiple instances, requests hitting different instances will bypass rate-limiting and token verification completely.
- **Solution:** Migrate these stores to Redis or a persistent PostgreSQL database table.

### 3. **[backend-specialist]**: Prisma Security is Solid

**Priority: LOW (Good Practice observed)**

- Use of Prisma ORM (`lib/db.ts`) safely mitigates A05:2021 (Injection). Queries are inherently parameterized.
- Edge-compatible JWT verification (`jose`) is correctly implemented in Next.js middleware.

### 4. **[frontend-specialist/seo-specialist]**: Good SEO Foundation, but Missing Linting

**Priority: MEDIUM**

- **SEO (Good):** `apps/landing/src/pages/index.astro` correctly generates `EducationalOrganization` JSON-LD Schema. This is great for Google's E-E-A-T framework.
- **Code Quality (Bad):** `next lint` inside the portal application throws an initialization prompt, preventing automated CI/CD lint checks from failing builds.

---

## 🛠️ What to Optimize / What to Make Good

### Immediate Actions (Hotfixes)

1. **Run:** `npm audit fix` inside the root directory to resolve the 17 High Severity vulnerabilities. If it requires force, audit the breaking changes carefully (e.g. `nodemailer`).
2. **Move In-Memory Auth States to DB:** Refactor `packages/api/src/routes/auth.ts`. Create Prisma models for `RateLimit`, `AuthCode`, and `PasswordResetToken` instead of using `new Map()`.
3. **Configure ESLint:** In `apps/portal`, initialize the strict Next.js ESLint configuration to enforce code quality automatically.

### Mid-Term Optimizations

4. **Security Headers:** In `apps/portal/next.config.ts` and `packages/api`, inject secure headers (Strict-Transport-Security, X-Content-Type-Options).
5. **Rate-Limiting Middleware:** Apply global rate-limiting to all `/api/*` routes rather than just tracking failed login attempts, utilizing a datastore like Redis to prevent DoS attacks.

### Summary

The overarching architecture (Turborepo + Next.js + Astro + Prisma) is solid and uses modern best practices securely. However, the system suffers from outdated dependencies leading to high-severity CVEs, and a critical architectural flaw in how rate-limiting/auth-tokens are temporarily stored in memory rather than a robust caching layer / database. Fix these two major issues, and the codebase will be significantly safer and production-ready.
