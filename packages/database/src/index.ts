import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
if (!process.env.DATABASE_URL) {
  dotenv.config({ path: path.resolve(__dirname, "../../../.env") });
}

export * from "../generated/prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export function createPrismaClient(connectionString?: string): PrismaClient {
  let url =
    connectionString ??
    process.env.DATABASE_URL ??
    process.env.POSTGRES_PRISMA_URL ??
    process.env.POSTGRES_URL ??
    "postgresql://tramea:tramea_local_dev@localhost:5432/tramea?schema=public";

  const isSupabaseOrSslRequire =
    url.includes("supabase.com") || url.includes("supabase.co");

  if (isSupabaseOrSslRequire) {
    try {
      const parsed = new URL(url);
      if (parsed.searchParams.has("sslmode") && !parsed.searchParams.has("uselibpqcompat")) {
        parsed.searchParams.set("uselibpqcompat", "true");
        url = parsed.toString();
      }
    } catch {
      // Keep original URL if non-standard string
    }
  }

  const adapter = new PrismaPg(
    isSupabaseOrSslRequire
      ? {
          connectionString: url,
          ssl: { rejectUnauthorized: false },
          max: 5,
          idleTimeoutMillis: 10_000,
          connectionTimeoutMillis: 10_000,
        }
      : {
          connectionString: url,
          max: 10,
          idleTimeoutMillis: 30_000,
        }
  );
  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

export function getDb(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createPrismaClient();
  }
  return globalForPrisma.prisma;
}

export const db = getDb();
