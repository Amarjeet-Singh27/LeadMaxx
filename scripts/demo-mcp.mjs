import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
const token = process.env.LEADMAXX_TOKEN;
if (!token) throw Error("Set LEADMAXX_TOKEN to a short-lived agent token");
const url = new URL(process.env.MCP_URL || "http://127.0.0.1:4101/mcp");
if (
  url.protocol !== "https:" &&
  !["localhost", "127.0.0.1"].includes(url.hostname)
)
  throw Error("Remote connections require HTTPS");
const client = new Client({ name: "leadmaxx-demo", version: "1.0.0" });
try {
  await client.connect(
    new StreamableHTTPClientTransport(url, {
      requestInit: { headers: { Authorization: "Bearer " + token } },
    }),
  );
  console.log((await client.listTools()).tools.map((t) => t.name));
  const read = async (name, args = {}) => {
    const r = await client.callTool({ name, arguments: args });
    if (r.isError) throw Error("Tool rejected " + name);
    return r.structuredContent;
  };
  const leads = await read("get_leads", { page: 1 });
  console.log("Lead count", leads.total);
  console.log(
    "Attribution",
    (await read("attribution_report", { model: "linear" })).total,
  );
  if (process.argv.includes("--plan"))
    console.log(
      (await read("what_if", { channel: "LinkedIn Ads", amount: 1000000 }))
        .rows,
    );
  if (process.argv.includes("--check-denial")) {
    const r = await client.callTool({
      name: "push_to_crm",
      arguments: { id: "nonexistent-demo-id" },
    });
    if (!r.isError || r.structuredContent?.error !== "Permission denied")
      throw Error("Use a read-only token for this check");
    console.log("Read-only write correctly denied");
  }
} finally {
  await client.close();
}
