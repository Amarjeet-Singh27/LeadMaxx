import "dotenv/config";
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
const url = new URL(process.env.DATABASE_URL);
if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
  throw Error("Use a local PostgreSQL instance for tests");
const schema = "qa_" + randomBytes(6).toString("hex");
url.searchParams.set("schema", schema);
mkdirSync(".local", { recursive: true });
const env = {
  ...process.env,
  DATABASE_URL: url.href,
  SKILL_FILE: ".local/" + schema + ".md",
  DEMO_PASSWORD: randomBytes(18).toString("hex"),
  JWT_SECRET: randomBytes(32).toString("hex"),
  AGENT_TOKEN_SECRET: randomBytes(32).toString("hex"),
  CRM_MODE: "simulation",
  LLM_API_KEY: "",
  HUBSPOT_ACCESS_TOKEN: "",
  PORT: "4410",
  FRONTEND_URL: "http://localhost:5517",
  BIND_HOST: "127.0.0.1",
};
console.log("Isolated PostgreSQL schema", schema);
const mode = process.argv[2] || "all";
for (const script of [
  "db",
  "seed",
  ...(mode === "all" ? ["unit", "browser"] : [mode]),
]) {
  const result = spawnSync("npm", ["run", script], { env, stdio: "inherit" });
  if (result.status !== 0) process.exit(result.status || 1);
}
