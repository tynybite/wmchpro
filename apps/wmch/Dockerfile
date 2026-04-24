FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json turbo.json tsconfig.base.json ./
COPY apps/wmch/package.json apps/wmch/
COPY packages/ui/package.json packages/ui/
COPY packages/types/package.json packages/types/
COPY packages/data/package.json packages/data/

RUN npm ci

COPY packages/types/ packages/types/
COPY packages/data/ packages/data/
COPY packages/ui/ packages/ui/
COPY apps/wmch/ apps/wmch/

RUN npm run build:wmch

# 🔥 prune dev deps AFTER build
RUN npm prune --omit=dev

# -----------------------------

FROM node:20-alpine AS runner
WORKDIR /app

COPY --from=builder /app/apps/wmch/dist/ ./dist/
COPY --from=builder /app/node_modules/ ./node_modules/
COPY --from=builder /app/package.json ./

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=4321

EXPOSE 4321
CMD ["node", "dist/server/entry.mjs"]