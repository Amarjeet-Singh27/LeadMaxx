import express from "express";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
const filters = {
  model: z.enum(["linear", "first", "last"]).optional(),
  from: z.string().date().optional(),
  to: z.string().date().optional(),
};
const page = {
  page: z.number().int().positive().optional(),
  search: z.string().max(100).optional(),
};
export const tools = [
  ["get_leads", "Page through matching contacts", "leads", page],
  ["get_lead_details", "Read contact and touch history", "leads/", { id }],
  ["get_lead_scores", "Read score breakdowns", "scores", page],
  [
    "attribution_report",
    "Calculate attributed revenue in INR",
    "attribution",
    filters,
  ],
  ["get_insights", "Rank marketing shortfalls", "insights", filters],
  [
    "what_if",
    "Forecast incremental investment",
    "what-if",
    {
      channel: z.string(),
      amount: z.number().int().positive(),
      months: z.number().int().positive().optional(),
    },
    true,
  ],
  [
    "get_budget_recommendations",
    "Allocate a quarterly budget in INR",
    "budget-recommendations",
    { budget: z.number().int().positive() },
  ],
  [
    "push_to_crm",
    "Push a qualified lead to configured CRM",
    "crm/push",
    { id },
    true,
  ],
  [
    "submit_daily_update",
    "Record meetings and sales activity",
    "daily-update",
    { meetings: z.number().int().nonnegative(), note: z.string().max(240) },
    true,
  ],
  ["get_learned_skill", "Read latest scoring guidance", "skill", {}],
] as const;
export function bridge(base: string) {
  const app = express();
  app.use(express.json({ limit: "64kb" }));
  app.get("/health", (_, res) => res.json({ ok: true }));
  app.post("/mcp", async (req, res) => {
    if (req.headers.origin && req.headers.origin !== process.env.MCP_ORIGIN) {
      res.sendStatus(403);
      return;
    }
    const headers = {
      Authorization: req.headers.authorization || "",
      "Content-Type": "application/json",
    };
    if (!headers.Authorization.startsWith("Bearer ")) {
      res.sendStatus(401);
      return;
    }
    const root = base + "/agent/";
    const check = await fetch(root + "me", {
      headers,
      signal: AbortSignal.timeout(5000),
    });
    if (!check.ok) {
      res.sendStatus(check.status);
      return;
    }
    const server = new McpServer({
      name: "leadmaxx",
      title: "LeadMaxx · Astar Technologies",
      version: "1.0.0",
    });
    for (const [name, description, path, inputSchema, post] of tools) {
      server.registerTool(
        name,
        { description, inputSchema: inputSchema as z.ZodRawShape },
        async (args) => {
          const url =
            path === "leads/"
              ? path + args.id
              : path +
                (post
                  ? ""
                  : "?" + new URLSearchParams(args as Record<string, string>));
          const r = await fetch(root + url, {
            headers,
            method: post ? "POST" : "GET",
            body: post ? JSON.stringify(args) : undefined,
            signal: AbortSignal.timeout(45000),
          });
          const data = await r.json();
          return {
            isError: !r.ok,
            content: [{ type: "text" as const, text: JSON.stringify(data) }],
            structuredContent: data,
          };
        },
      );
    }
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    res.on("close", () => {
      void server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  });
  app.all("/mcp", (_, res) => res.sendStatus(405));
  const handle: express.ErrorRequestHandler = (err, _req, res, _next) => {
    if (!res.headersSent)
      res.status(err.status === 400 ? 400 : 502).json({
        error:
          err.status === 400 ? "Invalid request" : "MCP upstream unavailable",
      });
  };
  app.use(handle);
  return app;
}
