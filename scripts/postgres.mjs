import "dotenv/config";
import PG from "embedded-postgres";
import fs from "node:fs";
const pg = new PG({
  databaseDir: process.cwd() + "/.local/pg",
  port: 55432,
  user: "lead",
  password: decodeURIComponent(new URL(process.env.DATABASE_URL).password),
  persistent: true,
  autoRehydrateSymlinks: true,
});
const fresh = !fs.existsSync(".local/pg/PG_VERSION");
if (fresh) await pg.initialise();
await pg.start();
if (fresh) await pg.createDatabase("lead");
console.log("Ready");
process.on("SIGINT", async () => {
  await pg.stop();
  process.exit();
});
process.on("SIGTERM", async () => {
  await pg.stop();
  process.exit();
});
