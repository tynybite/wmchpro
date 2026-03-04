import "dotenv/config";
import { PrismaClient } from "../../prisma/generated/prisma/client.js";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

// SECURITY: Fail-closed — refuse to boot without DATABASE_URL
const connectionUrl = process.env.DATABASE_URL;
if (!connectionUrl) {
  throw new Error("FATAL: DATABASE_URL is not set. Server will not start.");
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const adapter = new PrismaMariaDb(connectionUrl);

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    log:
      process.env.NODE_ENV === "development"
        ? ["warn", "error"]
        : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}

