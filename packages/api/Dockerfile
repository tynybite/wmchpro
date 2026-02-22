FROM node:20-alpine AS base
WORKDIR /app

# Install openssl for Prisma
RUN apk add --no-cache openssl

# Copy root workspace files
COPY package.json package-lock.json turbo.json tsconfig.base.json ./

# Copy all package/app package.jsons for dependency resolution
COPY packages/api/package.json packages/api/
COPY packages/types/package.json packages/types/
COPY packages/types/tsconfig.json packages/types/tsconfig.json
COPY packages/data/package.json packages/data/
COPY packages/data/tsconfig.json packages/data/tsconfig.json

# Install all dependencies
RUN npm ci

# Copy source code
COPY packages/types/ packages/types/
COPY packages/data/ packages/data/
COPY packages/api/ packages/api/

# Build shared packages first, then API
RUN cd packages/types && npx tsc
RUN cd packages/data && npx tsc
RUN cd packages/api && npx prisma generate
RUN npm run build:api

# Rewrite package.json main fields to point to compiled dist/ output
RUN sed -i 's|"./src/index.ts"|"./dist/index.js"|g' packages/types/package.json
RUN sed -i 's|"./src/index.ts"|"./dist/index.js"|g; s|"./src/courses.ts"|"./dist/courses.js"|g; s|"./src/contact.ts"|"./dist/contact.js"|g; s|"./src/faqs.ts"|"./dist/faqs.js"|g; s|"./src/testimonials.ts"|"./dist/testimonials.js"|g; s|"./src/blogs.ts"|"./dist/blogs.js"|g; s|"./src/stipend.ts"|"./dist/stipend.js"|g' packages/data/package.json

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
COPY --from=base /app/packages/types/dist/ packages/types/dist/
COPY --from=base /app/packages/data/dist/ packages/data/dist/

# Copy Prisma client from root node_modules
COPY --from=base /app/node_modules/.prisma/ node_modules/.prisma/
COPY --from=base /app/node_modules/@prisma/client/ node_modules/@prisma/client/

# Create uploads directory
RUN mkdir -p packages/api/uploads

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

CMD ["node", "packages/api/dist/index.js"]
