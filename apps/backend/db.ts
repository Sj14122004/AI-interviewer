import { PrismaClient } from "./generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

// Each copy of the server keeps a small pool of open connections and reuses
// them. On Neon, DATABASE_URL is the pooled address, which shares connections
// between copies as well, so many copies don't run out of connections.
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
  max: Number(process.env.DB_POOL_MAX) || 10,
  // Closes connections nobody has used for 30 seconds.
  idleTimeoutMillis: 30_000,
  // Fails fast instead of hanging when the database can't be reached.
  connectionTimeoutMillis: 10_000,
  // Stops one slow query from holding a connection for ever.
  statement_timeout: Number(process.env.DB_STATEMENT_TIMEOUT_MS) || 30_000,
});

export const prisma = new PrismaClient({
  adapter,
});
