import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
const domain = process.argv[2];
const evaluatorFile = ".env.evaluator";
const secret = () => randomBytes(32).toString("hex");
if (domain === "--evaluator") {
  writeFileSync(
    evaluatorFile,
    Array.from(
      { length: 10 },
      (_, i) => "SEED_CREDENTIAL_" + i + "=" + secret(),
    ).join("\n") + "\n",
    { mode: 0o600, flag: "wx" },
  );
  process.exit(0);
}
if (!domain || !/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(domain))
  throw Error("Supply one DNS hostname without a scheme or path");
const variables = {
  DOMAIN: domain,
  DB_PASSWORD: secret(),
  JWT_SECRET: secret(),
  AGENT_TOKEN_SECRET: secret(),
};
const reuse = process.argv[3] === "--use-evaluator";
const saved = reuse
  ? Object.fromEntries(
      readFileSync(evaluatorFile, "utf8")
        .trim()
        .split("\n")
        .map((line) => line.split("=")),
    )
  : {};
const credentials = new Set();
for (let i = 0; i < 10; i++) {
  const key = "SEED_CREDENTIAL_" + i;
  const value = reuse ? saved[key] : secret();
  if (!/^[a-f0-9]{64}$/.test(value) || credentials.has(value))
    throw Error("Invalid evaluator file");
  credentials.add(value);
  variables[key] = value;
}
writeFileSync(
  ".env.deploy",
  Object.entries(variables)
    .map(([k, v]) => k + "=" + v)
    .join("\n") + "\n",
  { mode: 0o600, flag: "wx" },
);
