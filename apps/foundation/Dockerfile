FROM node:20-alpine AS base
WORKDIR /app

# Copy root workspace files
COPY package.json package-lock.json turbo.json tsconfig.base.json ./

# Copy relevant package.jsons
COPY apps/foundation/package.json apps/foundation/
COPY packages/ui/package.json packages/ui/
COPY packages/types/package.json packages/types/
COPY packages/data/package.json packages/data/

# Install all dependencies
RUN npm ci

# Copy source code
COPY packages/types/ packages/types/
COPY packages/data/ packages/data/
COPY packages/ui/ packages/ui/
COPY apps/foundation/ apps/foundation/

# Build
RUN npm run build:foundation

# Production stage
FROM node:20-alpine AS runner
WORKDIR /app

COPY --from=base /app/apps/foundation/dist/ ./dist/
COPY --from=base /app/node_modules/ ./node_modules/
COPY --from=base /app/package.json ./

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=4323
EXPOSE 4323

CMD ["node", "dist/server/entry.mjs"]
