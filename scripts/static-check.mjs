import fs from "node:fs";
import assert from "node:assert/strict";
import yaml from "js-yaml";
for (const file of ["docker-compose.yml", "compose.release.yml"]) {
  const { services, volumes } = yaml.load(fs.readFileSync(file, "utf8"));
  for (const name of ["backend", "mcp", "frontend", "db"])
    assert.ok(services[name]?.healthcheck?.test);
  for (const [key, s] of Object.entries(services)) {
    for (const dep of Object.keys(s.depends_on || {})) assert.ok(services[dep]);
    if (s.build)
      assert.match(fs.readFileSync(s.build.dockerfile, "utf8"), /^FROM /);
    if (file === "compose.release.yml" && key !== "proxy") assert.ok(!s.ports);
  }
  assert.ok("data" in volumes);
  console.log(
    file,
    "parsed, services, published ports, healthchecks, builds and dependencies checked",
  );
}
const env = fs
  .readFileSync(".env", "utf8")
  .split("\n")
  .filter((l) =>
    /^(JWT_SECRET|AGENT_TOKEN_SECRET|LLM_API_KEY|HUBSPOT_ACCESS_TOKEN)=/.test(
      l,
    ),
  )
  .map((l) => l.slice(l.indexOf("=") + 1))
  .filter(Boolean);
for (const dir of ["frontend/dist", "docs", "test-results", ".local"]) {
  for (const entry of fs.readdirSync(dir, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (!entry.isFile() || (dir === ".local" && !entry.name.endsWith(".log")))
      continue;
    const text = fs.readFileSync(entry.parentPath + "/" + entry.name, "utf8");
    assert.ok(
      !env.some((x) => text.includes(x)),
      "Configured secret match in " + entry.name,
    );
  }
}
console.log(
  "No configured signing secrets or nonempty provider key values found in built frontend, docs, test artifacts or local logs",
);
