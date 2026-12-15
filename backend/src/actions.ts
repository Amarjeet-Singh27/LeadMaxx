import { Router } from "express";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { guard, digest, env } from "./auth.js";
import { db, event, scopes } from "./core.js";
import { sync } from "./crm.js";
import { update } from "./learning.js";
export const actions = Router({ caseSensitive: true, strict: true });
const cro = guard("CRO");
actions.get("/audit", cro, async (_, res) =>
  res.json(
    await db.event.findMany({
      where: { org: res.locals.actor.org },
      orderBy: { at: "desc" },
      take: 200,
      select: { at: true, actorId: true, type: true },
    }),
  ),
);
actions.get("/agents", cro, async (_, res) =>
  res.json({
    scopes,
    rows: await db.actor.findMany({
      where: { org: res.locals.actor.org, role: "Agent" },
      select: {
        id: true,
        name: true,
        expires: true,
        scopes: true,
        revoked: true,
      },
    }),
  }),
);
actions.post("/agents", cro, async (req, res) => {
  const d = z
    .object({
      name: z.string().trim().min(2).max(50),
      scopes: z.array(z.enum(scopes)).min(1),
      days: z.number().int().min(1).max(365),
    })
    .parse(req.body);
  const key = randomBytes(32).toString("hex");
  await db.actor.create({
    data: {
      name: d.name,
      org: res.locals.actor.org,
      role: "Agent",
      scopes: d.scopes,
      expires: new Date(Date.now() + d.days * 86400000),
      hash: digest(key),
    },
  });
  res.status(201).json({ key });
});
actions.delete("/agents/:id", cro, async (req, res) =>
  res.json(
    await db.actor.updateMany({
      where: {
        org: res.locals.actor.org,
        id: String(req.params.id),
        role: "Agent",
      },
      data: { revoked: true },
    }),
  ),
);
actions.get("/agent/me", guard("", "identity"), (_, res) =>
  res.json({ name: res.locals.actor.name }),
);
actions.post(
  "/agent/daily-update",
  guard("", "sales:update"),
  async (req, res) => {
    const { org, id } = res.locals.actor;
    const data = z
      .object({
        meetings: z.number().int().min(0).max(500),
        note: z.string().max(240),
      })
      .parse(req.body);
    res.json(await event(org, id, "Daily update", data));
  },
);
actions.get("/team", guard("Rep CRO"), async (_, res) => {
  const { org, role, id } = res.locals.actor;
  const actors = await db.actor.findMany({
    where: {
      org,
      role: { in: ["Rep", "Agent"] },
      id: role === "Rep" ? id : undefined,
    },
    include: {
      leads: { include: { deals: true } },
      events: {
        where: { type: { in: ["Daily update", "Seed meetings"] } },
        orderBy: { at: "desc" },
      },
    },
  });
  res.json(
    actors.map((a) => {
      const deals = a.leads.flatMap((l) => l.deals),
        wins = deals.filter((d) => d.state === "Won");
      const meetings = a.events.reduce(
        (n, e) => n + (e.data as { meetings: number }).meetings,
        0,
      );
      return {
        name: a.name,
        role: a.role,
        assigned: a.leads.length,
        meetings,
        pipeline: deals
          .filter((d) => d.state === "Open")
          .reduce((n, d) => n + d.amount, 0),
        revenue: wins.reduce((n, d) => n + d.amount, 0),
        cost: a.cost,
        costPerMeeting: meetings ? Math.round(a.cost / meetings) : null,
        conversion: a.leads.length
          ? ((wins.length * 100) / a.leads.length).toFixed(1) + "%"
          : null,
        recent: a.events.slice(0, 3).map((e) => [e.at, e.type, e.data]),
      };
    }),
  );
});
actions.get("/crm", cro, async (_, res) => {
  const org = res.locals.actor.org;
  res.json({
    mode: env.CRM_MODE,
    leads: await db.lead.findMany({
      where: { org, good: true },
      select: { id: true, name: true, score: true, crm: true },
      orderBy: [{ score: "desc" }, { id: "asc" }],
    }),
    rows: await db.event.findMany({
      where: { org, type: { startsWith: "CRM" } },
      orderBy: { at: "desc" },
      take: 40,
    }),
  });
});
actions.post(
  ["/crm/:action", "/agent/crm/push"],
  guard("CRO", "crm:push"),
  async (req, res) => {
    const { org, id } = res.locals.actor;
    res.json(
      await sync(
        org,
        id,
        z.enum(["push", "verify", "pull"]).parse(req.params.action || "push"),
        req.body?.id,
      ),
    );
  },
);
actions.get("/learning", cro, async (_, res) =>
  res.json(
    await db.version.findMany({
      where: { org: res.locals.actor.org },
      orderBy: { at: "desc" },
    }),
  ),
);
actions.post("/learning", cro, async (req, res) =>
  res.json(
    await update(
      res.locals.actor.org,
      z
        .object({
          rollback: z.string().optional(),
          settings: z.unknown().optional(),
        })
        .strict()
        .parse(req.body),
    ),
  ),
);
actions.get("/agent/skill", guard("", "skill:read"), async (_, res) =>
  res.json(
    await db.version.findFirst({
      where: { org: res.locals.actor.org },
      orderBy: { at: "desc" },
    }),
  ),
);
