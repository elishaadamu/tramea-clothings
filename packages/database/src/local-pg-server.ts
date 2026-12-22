import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../../..");
const dataDir = path.join(repoRoot, ".prisma-dev", "pgdata");
const migrationPath = path.resolve(__dirname, "../prisma/migrations/0001_init/migration.sql");
const port = Number(process.env.LOCAL_PG_PORT ?? "5432");
const host = "127.0.0.1";

async function main() {
  fs.mkdirSync(dataDir, { recursive: true });
  const pg = await PGlite.create({ dataDir });

  // Bootstrap schema automatically on first run so the user doesn't hit empty-table errors
  const tableCheck = await pg.query<{ exists: boolean }>(
    `SELECT EXISTS (
       SELECT FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name = 'Store'
     ) AS "exists"`
  );

  if (!tableCheck.rows[0]?.exists) {
    console.log("Initializing TRAMÉA PostgreSQL schema from 0001_init/migration.sql...");
    const ddl = fs.readFileSync(migrationPath, "utf8");
    await pg.exec(ddl);
    console.log("Schema initialized cleanly.");
  }

  const server = new PGLiteSocketServer({
    db: pg,
    port,
    host,
    maxConnections: 10,
  });

  await server.start();
  console.log("");
  console.log("==============================================================");
  console.log("  TRAMÉA Local PostgreSQL Server (PGlite WASM) is RUNNING!");
  console.log(`  Listening on: postgresql://tramea:tramea_local_dev@${host}:${port}/tramea?schema=public`);
  console.log(`  Data stored:  ${dataDir}`);
  console.log("  Keep this terminal open while running db:seed and dev.");
  console.log("  Press Ctrl+C to stop cleanly.");
  console.log("==============================================================");
  console.log("");

  const shutdown = async () => {
    console.log("\nShutting down local PostgreSQL server...");
    await server.stop();
    await pg.close();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
}

main().catch((err) => {
  console.error("Failed to start local PostgreSQL server:", err);
  process.exit(1);
});
