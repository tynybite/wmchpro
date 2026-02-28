# -------------------------------------------------
# 1️⃣ PRUNE STAGE
# -------------------------------------------------
FROM node:20 AS pruner
WORKDIR /app

COPY . .
RUN npx turbo prune --scope=@wmchpro/api --docker


# -------------------------------------------------
# 2️⃣ INSTALL + BUILD
# -------------------------------------------------
FROM node:20-slim AS builder
WORKDIR /app

# Install Prisma system dependency
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

# Copy minimal dependency manifests
COPY --from=pruner /app/out/json/ .
RUN npm ci

# Copy pruned source
COPY --from=pruner /app/out/full/ .

# Ensure prisma folder exists
COPY --from=pruner /app/packages/api/prisma ./packages/api/prisma

# Generate Prisma client explicitly
RUN npx prisma generate --schema=packages/api/prisma/schema.prisma

# Build API
RUN npm run build --workspace=@wmchpro/api


# -------------------------------------------------
# 3️⃣ PRODUCTION RUNTIME
# -------------------------------------------------
FROM node:20-slim
WORKDIR /app

ENV NODE_ENV=production

# Install Prisma runtime dependency
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

# Copy production node_modules
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./

# Copy compiled output only
COPY --from=builder /app/packages/api/dist ./packages/api/dist
COPY --from=builder /app/packages/api/prisma ./packages/api/prisma
COPY --from=builder /app/packages/api/resources ./packages/api/resources

# Uploads directory
RUN mkdir -p /app/uploads
VOLUME ["/app/uploads"]

EXPOSE 3000

CMD ["node", "packages/api/dist/index.js"]