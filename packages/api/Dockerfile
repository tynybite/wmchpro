# ---------------- PRUNE ----------------
FROM node:20-alpine AS pruner
WORKDIR /app

RUN apk add --no-cache libc6-compat
COPY . .
RUN npx turbo@2 prune @wmchpro/api --docker


# ---------------- BUILD ----------------
FROM node:20-alpine AS builder
WORKDIR /app

RUN apk add --no-cache openssl libc6-compat

COPY --from=pruner /app/out/json/ .
RUN npm ci --legacy-peer-deps

COPY --from=pruner /app/out/full/ .

# turbo prune doesn't include root configs or non-source dirs — copy explicitly
COPY --from=pruner /app/tsconfig.base.json ./
COPY --from=pruner /app/packages/api/resources/ ./packages/api/resources/

RUN npx prisma generate --schema=packages/api/prisma/schema.prisma
RUN npx turbo build --filter=@wmchpro/api

# Remove dev deps for lean runtime
RUN npm prune --omit=dev


# ---------------- RUNTIME ----------------
FROM node:20-alpine AS runner
WORKDIR /app

RUN apk add --no-cache openssl libc6-compat

ENV NODE_ENV=production

COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules

COPY --from=builder /app/packages/api/package.json packages/api/
COPY --from=builder /app/packages/api/dist packages/api/dist
COPY --from=builder /app/packages/api/prisma packages/api/prisma
COPY --from=builder /app/packages/api/resources packages/api/resources
COPY --from=builder /app/packages/api/src/lib/generated-prisma packages/api/src/lib/generated-prisma

COPY --from=builder /app/packages/types/package.json packages/types/
COPY --from=builder /app/packages/types/dist packages/types/dist

RUN mkdir -p /app/uploads/applications
VOLUME ["/app/uploads"]

EXPOSE 3000
CMD ["node", "packages/api/dist/src/index.js"]