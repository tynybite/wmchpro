# Multi-Site Docker Deployment Plan

## Context

The Wadeh holistic digital ecosystem consists of 5 standalone Astro apps within the `wmchpro` monorepo. They are all using Server-Side Rendering (SSR) via the `@astrojs/node` adapter. Currently, only the `wmch` app has a rudimentary `Dockerfile`.

To prepare for production deployment (e.g., via Coolify, Vercel, or a generic VPS), we need standardized Docker containers for all applications.

## 🔴 Current State

- `apps/wmch/Dockerfile` exists.
- `apps/foundation`, `apps/hospital`, `apps/career`, and `apps/medicine` do NOT have Dockerfiles.
- No central `docker-compose.yml` exists to orchestrate the entire frontend stack outside of the monitoring stack.

## 🛠️ Proposed Solution

We will orchestrate the creation of production-grade Dockerfiles for all 5 Astro apps, and then provide a unified `docker-compose.prod.yml` for multi-site deployments.

### 1. Standardize Dockerfiles

Each app needs an optimized, multi-stage `Dockerfile` that:

1. **Base**: Copies root workspace files (`package.json`, `package-lock.json`, `turbo.json`).
2. **Deps**: Copies relevant packages and runs `npm ci`.
3. **Build**: Runs the app's specific build script (e.g., `npm run build:foundation`).
4. **Runner**: Creates a slim production image consisting only of the built `/dist`, `package.json`, and `node_modules/`, executing `node dist/server/entry.mjs`.

**Affected Files:**

- `apps/wmch/Dockerfile` (Refactor if necessary to match the standard)
- `apps/foundation/Dockerfile` [NEW]
- `apps/hospital/Dockerfile` [NEW]
- `apps/career/Dockerfile` [NEW]
- `apps/medicine/Dockerfile` [NEW]

### 2. Multi-Container Orchestration

We will create a central `docker-compose.prod.yml` at the root.
This compose file will define mapping to ports and standard hostnames for all 5 sites:

- `wmch` -> Port 4321
- `foundation` -> Port 4323
- `hospital` -> Port 4324
- `career` -> Port 4325
- `medicine` -> Port 4326

This allows one-command deployment (`docker compose -f docker-compose.prod.yml up -d`) to test the entire suite of 5 domains locally or in a single VPS. It is also compatible with services like Coolify, which can read the compose file to provision containers and attach Traefik routers automatically.

## 🤖 Agents Required (Phase 2)

Upon approval, I will invoke the following specialized agents in parallel to handle implementation:

1. `devops-engineer`: To craft the optimized, multi-stage Dockerfiles and the root `docker-compose.prod.yml`.
2. `backend-specialist`: To verify that the Node.js SSR entrypoints (`node dist/server/entry.mjs`) map correctly to environment bindings and are functioning efficiently.
3. `test-engineer`: To execute the local builds and ensure the containers start properly, testing the integration.

---

## User Review Required

✅ Plan created: `docs/PLAN.md`

Do you approve this deployment plan? (Y/N)

- **Y**: I will initiate Phase 2 (Implementation) with the parallel agents.
- **N**: Let me know what changes to make (e.g., using `turbo prune`, specific Coolify Traefik labels, etc.).
