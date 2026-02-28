# -------------------------------------------------
# 1️⃣  PRUNE STAGE (Extract minimal monorepo subset)
# -------------------------------------------------
FROM node:20 AS pruner
WORKDIR /app

COPY . .
RUN npx turbo prune --scope=@wmchpro/api --docker


# -------------------------------------------------
# 2️⃣  INSTALL + BUILD STAGE
# -------------------------------------------------
FROM node:20-slim AS builder
WORKDIR /app

# Install system deps required by Prisma
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

# Copy pruned dependency manifests
COPY --from=pruner /app/out/json/ .
RUN npm ci

# Copy full pruned source
COPY --from=pruner /app/out/full/ .

# Generate Prisma client
RUN npx prisma generate

# Build API (tsc + tsc-alias)
RUN npm run build --workspace=@wmchpro/api


# -------------------------------------------------
# 3️⃣  PRODUCTION RUNTIME
# -------------------------------------------------
FROM node:20-slim
WORKDIR /app

ENV NODE_ENV=production

# Install minimal system deps for Prisma runtime
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

# Copy only what runtime needs
COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/api/dist ./packages/api/dist
COPY --from=builder /app/packages/api/prisma ./packages/api/prisma
COPY --from=builder /app/packages/api/resources ./packages/api/resources

# Persistent uploads directory
RUN mkdir -p /app/uploads
VOLUME ["/app/uploads"]

EXPOSE 3000

CMD ["node", "packages/api/dist/index.js"]