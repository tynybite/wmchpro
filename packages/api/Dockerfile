# -------------------------------------------------
# 1️⃣  PRUNE — extract only the API workspace graph
# -------------------------------------------------
FROM node:20-alpine AS pruner
WORKDIR /app

RUN apk add --no-cache libc6-compat
COPY . .
RUN npx turbo@2 prune @wmchpro/api --docker


# -------------------------------------------------
# 2️⃣  BUILD — install deps & compile
# -------------------------------------------------
FROM node:20-alpine AS builder
WORKDIR /app

RUN apk add --no-cache openssl libc6-compat

# Install dependencies from pruned lockfile
COPY --from=pruner /app/out/json/ .
RUN npm ci

# Copy pruned source
COPY --from=pruner /app/out/full/ .

# Generate Prisma client
RUN npx prisma generate --schema=packages/api/prisma/schema.prisma

# Build the full dependency graph (types → api) via turbo
RUN npx turbo build --filter=@wmchpro/api

# Rewrite workspace "main" fields from src → dist for production
RUN sed -i 's|"./src/index.ts"|"./dist/index.js"|g' packages/types/package.json

# Prune devDependencies so we can copy a lean node_modules
RUN npm prune --omit=dev


# -------------------------------------------------
# 3️⃣  RUNTIME — minimal production image
# -------------------------------------------------
FROM node:20-alpine AS runner
WORKDIR /app

RUN apk add --no-cache openssl

ENV NODE_ENV=production

# Root workspace manifest (npm needs it for workspace resolution)
COPY --from=builder /app/package.json ./

# Production node_modules
COPY --from=builder /app/node_modules ./node_modules

# API package
COPY --from=builder /app/packages/api/package.json packages/api/
COPY --from=builder /app/packages/api/dist/ packages/api/dist/
COPY --from=builder /app/packages/api/prisma/ packages/api/prisma/
COPY --from=builder /app/packages/api/resources/ packages/api/resources/

# Workspace dependencies (compiled)
COPY --from=builder /app/packages/types/package.json packages/types/
COPY --from=builder /app/packages/types/dist/ packages/types/dist/

# Uploads volume
RUN mkdir -p /app/uploads/applications
VOLUME ["/app/uploads"]

EXPOSE 3000

CMD ["node", "packages/api/dist/index.js"]