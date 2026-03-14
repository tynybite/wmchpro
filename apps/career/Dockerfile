FROM node:20-alpine AS base
WORKDIR /app

# Copy root workspace files
COPY package.json package-lock.json turbo.json tsconfig.base.json ./

# Copy relevant package.jsons
COPY apps/career/package.json apps/career/
COPY packages/ui/package.json packages/ui/
COPY packages/types/package.json packages/types/
COPY packages/data/package.json packages/data/

# Install all dependencies
RUN npm ci

# Copy source code
COPY packages/types/ packages/types/
COPY packages/data/ packages/data/
COPY packages/ui/ packages/ui/
COPY apps/career/ apps/career/

# Build
RUN npm run build:career

# Production stage
FROM node:20-alpine AS runner
WORKDIR /app

COPY --from=base /app/apps/career/dist/ ./dist/
COPY --from=base /app/node_modules/ ./node_modules/
COPY --from=base /app/package.json ./

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=4325
EXPOSE 4325

CMD ["node", "dist/server/entry.mjs"]
