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

# Prune devDependencies in base so runner doesn't need npm ci
RUN npm prune --omit=dev

# Production stage
FROM node:20-alpine AS runner
WORKDIR /app

RUN apk add --no-cache openssl

# Copy everything needed: built output + pruned prod node_modules
COPY --from=base /app/package.json /app/turbo.json ./
COPY --from=base /app/node_modules/ node_modules/
COPY --from=base /app/packages/api/package.json packages/api/
COPY --from=base /app/packages/api/dist/ packages/api/dist/
COPY --from=base /app/packages/api/prisma/ packages/api/prisma/
COPY --from=base /app/packages/api/src/data/ packages/api/src/data/
COPY --from=base /app/packages/types/package.json packages/types/
COPY --from=base /app/packages/types/dist/ packages/types/dist/
COPY --from=base /app/packages/data/package.json packages/data/
COPY --from=base /app/packages/data/dist/ packages/data/dist/

# Create uploads directory at the path the app resolves to (process.cwd() = /app)
RUN mkdir -p /app/uploads/applications

# Declare as volume so container orchestration knows this path needs persistent storage
VOLUME ["/app/uploads"]

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

CMD ["node", "packages/api/dist/index.js"]
