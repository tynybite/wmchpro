FROM node:20-alpine AS base
WORKDIR /app

# Copy root workspace files
COPY package.json package-lock.json turbo.json tsconfig.base.json ./

# Copy relevant package.jsons
COPY apps/portal/package.json apps/portal/
COPY packages/ui/package.json packages/ui/
COPY packages/types/package.json packages/types/
COPY packages/data/package.json packages/data/

# Install all dependencies
RUN npm ci

# Copy source code
COPY packages/types/ packages/types/
COPY packages/data/ packages/data/
COPY packages/ui/ packages/ui/
COPY apps/portal/ apps/portal/

# Build
RUN npm run build:portal

# Production stage
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

COPY --from=base /app/apps/portal/.next/standalone/ ./
COPY --from=base /app/apps/portal/.next/static/ ./apps/portal/.next/static/
COPY --from=base /app/apps/portal/public/ ./apps/portal/public/ 2>/dev/null || true

EXPOSE 3001
ENV PORT=3001
ENV HOSTNAME=0.0.0.0

CMD ["node", "apps/portal/server.js"]
