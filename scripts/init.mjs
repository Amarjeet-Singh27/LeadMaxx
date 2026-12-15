import fs from "node:fs";
import { randomBytes } from "node:crypto";

const secret = () => randomBytes(32).toString("hex");
const dbPassword = process.env.DB_PASSWORD || secret();
const values = {
  DB_PASSWORD: dbPassword,
  DATABASE_URL: "postgresql://lead:" + encodeURIComponent(dbPassword) + "@127.0.0.1:55432/lead",
  JWT_SECRET: secret(),
  AGENT_TOKEN_SECRET: secret(),
  DEMO_PASSWORD: "Astar-" + randomBytes(18).toString("hex"),
};
const template = fs.readFileSync(".env.example", "utf8");
fs.writeFileSync(
  ".env",
  template.replace(/^([A-Z_]+)=$/gm, (line, key) =>
    Object.hasOwn(values, key) ? key + "=" + values[key] : line,
  ),
  { flag: "wx", mode: 0o600 },
);
