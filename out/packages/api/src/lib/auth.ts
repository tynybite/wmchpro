// ============================================================
// Auth library — Lucia has been REMOVED.
// Sessions are managed manually via Prisma + JWT tokens.
// This file is intentionally minimal — kept as a placeholder
// to avoid import errors during migration.
// ============================================================

// No Lucia dependency. Sessions are created/deleted directly
// in routes/auth.ts via db.session.create() and db.session.delete().
