import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { test, expect } from "vitest";
import { app } from "../../backend/src/app.js";
import { bridge } from "../src/app.js";
import { db } from "../../backend/src/core.js";
import jwt from "jsonwebtoken";
import { env } from "../../backend/src/auth.js";
import { writeFile } from "node:fs/promises";
import { once } from "node:events";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
async function address(server: Server) {
  await once(server, "listening");
  return "http://127.0.0.1:" + (server.address() as AddressInfo).port;
}
test("authenticated SDK discovery, execution, denial, CRM simulation and updates", async () => {
  const api = app.listen(0, "127.0.0.1"),
    base = (await address(api)) + "/api/v1";
  const mcp = bridge(base).listen(0, "127.0.0.1"),
    url = new URL((await address(mcp)) + "/mcp");
  try {
    expect((await fetch(url, { method: "POST" })).status).toBe(401);
    const id = (
      await db.lead.findFirstOrThrow({
        where: {
          good: true,
          org: "Astar Technologies",
          id: { startsWith: "l" },
        },
        orderBy: { id: "asc" },
      })
    ).id;
    const expired = jwt.sign({ sub: "rep6" }, env.AGENT_TOKEN_SECRET, {
      expiresIn: -1,
      audience: "agent",
    });
    const rejected = new Client({ name: "expired", version: "1" });
    await expect(
      rejected.connect(
        new StreamableHTTPClientTransport(url, {
          requestInit: { headers: { Authorization: "Bearer " + expired } },
        }),
      ),
    ).rejects.toThrow();
    await rejected.close();
    for (const i of [5, 6]) {
      const r = await fetch(base + "/agents/auth/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: process.env.DEMO_PASSWORD + "-" + i }),
      });
      const headers = { Authorization: "Bearer " + (await r.json()).token };
      const client = new Client({ name: "test", version: "1" });
      await client.connect(
        new StreamableHTTPClientTransport(url, { requestInit: { headers } }),
      );
      expect((await client.listTools()).tools).toHaveLength(10);
      expect(
        (await client.callTool({ name: "get_lead_details", arguments: { id } }))
          .structuredContent,
      ).toMatchObject({ id });
      const result = await client.callTool({
        name: "push_to_crm",
        arguments: { id },
      });
      if (i === 5) expect(result.isError).toBe(true);
      else {
        const records: string[] = [];
        async function compare(
          name: string,
          path: string,
          args: Record<string, string | number>,
          post = false,
        ) {
          const result = await client.callTool({ name, arguments: args });
          expect(result.isError).toBeFalsy();
          const response = await fetch(base + "/agent/" + path, {
            headers: { ...headers, "Content-Type": "application/json" },
            method: post ? "POST" : "GET",
            body: post ? JSON.stringify(args) : undefined,
          });
          expect(response.ok).toBe(true);
          const clean = (obj: unknown) =>
            JSON.parse(
              JSON.stringify(obj, (k, v) =>
                k === "at" || (k === "id" && name === "submit_daily_update")
                  ? undefined
                  : v,
              ),
            );
          expect(clean(result.structuredContent)).toEqual(
            clean(await response.json()),
          );
          const data = result.structuredContent as Record<string, unknown>;
          const summary =
            name === "attribution_report"
              ? data.total
              : name === "get_leads"
                ? { total: data.total }
                : name === "get_lead_details"
                  ? { score: data.score }
                  : name === "what_if"
                    ? data.rows
                    : name === "get_budget_recommendations"
                      ? data.kpis
                      : name === "get_learned_skill"
                        ? { versionSaved: !!data.id }
                        : name === "push_to_crm"
                          ? { mode: data.mode, status: data.status }
                          : name === "submit_daily_update"
                            ? { type: data.type }
                            : { rows: (data.rows as unknown[]).length };
          records.push(
            "| " +
              name +
              " | \`" +
              JSON.stringify(args) +
              "\` | \`" +
              JSON.stringify(summary) +
              "\` |",
          );
        }
        await compare("get_leads", "leads?page=1", { page: 1 });
        await compare("get_lead_details", "leads/" + id, { id });
        await compare("get_lead_scores", "scores?page=1", { page: 1 });
        await compare("attribution_report", "attribution?model=linear", {
          model: "linear",
        });
        await compare("get_insights", "insights", {});
        await compare(
          "what_if",
          "what-if",
          { amount: 1000000, channel: "LinkedIn Ads", months: 3 },
          true,
        );
        await compare(
          "get_budget_recommendations",
          "budget-recommendations?budget=3000000",
          { budget: 3000000 },
        );
        await compare("push_to_crm", "crm/push", { id }, true);
        await compare(
          "submit_daily_update",
          "daily-update",
          { meetings: 1, note: "QA" },
          true,
        );
        await compare("get_learned_skill", "skill", {});
        expect(
          (
            await client.callTool({
              name: "what_if",
              arguments: { amount: -1, channel: "Meta Ads" },
            })
          ).isError,
        ).toBe(true);
        expect(
          (
            await client.callTool({
              name: "get_lead_details",
              arguments: { id: "missing" },
            })
          ).isError,
        ).toBe(true);
        if (process.env.WRITE_EVIDENCE === "1")
          await writeFile(
            "docs/mcp-verification.md",
            [
              "# Local MCP verification",
              "",
              new Date().toISOString() +
                " · Official TypeScript SDK client over Streamable HTTP on ephemeral loopback ports. Initialization, listTools (10), structured execution and comparison against authenticated REST succeeded. Event IDs and timestamps excluded from comparison. Demo organization only.",
              "",
              "Missing and expired credentials rejected. Read-only CRM push denied. Negative investment and missing lead returned tool errors. CRM ran in simulation. The push comparison follows the initial link, and the daily update comparison records two separate synthetic events.",
              "",
              "|Tool|Input|Sanitized output|",
              "|---|---|---|",
              ...records,
              "",
            ].join("\n"),
          );
        expect(result.structuredContent).toMatchObject({ mode: "simulation" });
        expect(
          (await client.callTool({ name: "push_to_crm", arguments: { id } }))
            .structuredContent,
        ).toMatchObject({ status: "Already linked" });
        expect(
          (
            await client.callTool({
              name: "submit_daily_update",
              arguments: { meetings: 1, note: "Demo" },
            })
          ).isError,
        ).toBeFalsy();
      }
      await client.close();
    }
  } finally {
    api.close();
    mcp.close();
  }
});
