try { await import("dotenv/config"); } catch {}
import { defineConfig } from "prisma/config";

declare var process: { env: Record<string, string | undefined> };
// Prisma migrate uses the native engine which requires mysql:// protocol.
// Our runtime adapter uses mariadb:// — normalize here for migrations.
const rawUrl = process.env.DATABASE_URL ?? "";
const migrateUrl = rawUrl.replace(/^mariadb:\/\//, "mysql://");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: migrateUrl,
  },
});
