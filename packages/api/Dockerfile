FROM node:20-alpine AS base
WORKDIR /app

# Install openssl for Prisma
RUN apk add --no-cache openssl

# Copy root workspace files
COPY package.json package-lock.json turbo.json tsconfig.base.json ./

# Copy all package/app package.jsons for dependency resolution
COPY packages/api/package.json packages/api/
COPY packages/types/package.json packages/types/
COPY packages/data/package.json packages/data/

# Install all dependencies
RUN npm ci

# Copy source code
COPY packages/types/ packages/types/
COPY packages/data/ packages/data/
COPY packages/api/ packages/api/

# Generate Prisma client & build
RUN cd packages/api && npx prisma generate
RUN npm run build:api

# Production stage
FROM node:20-alpine AS runner
WORKDIR /app

RUN apk add --no-cache openssl

COPY --from=base /app/package.json /app/package-lock.json /app/turbo.json ./
COPY --from=base /app/packages/api/package.json packages/api/
COPY --from=base /app/packages/types/package.json packages/types/
COPY --from=base /app/packages/data/package.json packages/data/

RUN npm ci --omit=dev

# Copy built output
COPY --from=base /app/packages/api/dist/ packages/api/dist/
COPY --from=base /app/packages/api/prisma/ packages/api/prisma/
COPY --from=base /app/packages/types/ packages/types/
COPY --from=base /app/packages/data/ packages/data/

# Copy Prisma client from root node_modules (where prisma generate puts it)
COPY --from=base /app/node_modules/.prisma/ node_modules/.prisma/
COPY --from=base /app/node_modules/@prisma/client/ node_modules/@prisma/client/

# Create uploads directory
RUN mkdir -p packages/api/uploads

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

CMD ["node", "packages/api/dist/index.js"]
