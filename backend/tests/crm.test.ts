import { test, expect, vi } from "vitest";
import { db } from "../src/core.js";
import { env } from "../src/auth.js";
import { sync } from "../src/crm.js";
test("simulation links qualified contacts once, closes both outcomes and replays safely", async () => {
  const org = "CRM QA",
    at = new Date("2025-02-01");
  await db.org.create({ data: { id: org } });
  const actor = await db.actor.create({
    data: {
      org,
      name: "CRM tester",
      role: "CRO",
      hash: "fixture-only-no-login",
      scopes: [],
    },
  });
  const run = (action: string, id?: string) => sync(org, actor.id, action, id);
  for (const [i, amount] of [3000, 4000, 5000].entries()) {
    const id = "sim" + i;
    await db.lead.create({
      data: {
        id,
        org,
        at,
        name: id,
        email: id + "@qa.test",
        company: "QA",
        industry: "Retail",
        profile: "Fixture",
        title: "Director",
        good: i < 2,
      },
    });
    await db.deal.create({
      data: { org, leadId: id, state: "Open", at, amount },
    });
    if (i === 2) {
      await expect(run("push", id)).rejects.toMatchObject({ status: 422 });
      continue;
    }
    expect(await run("push", id)).toMatchObject({
      external: "simulation:" + id,
      status: "Linked",
    });
    expect(await run("push", id)).toMatchObject({ status: "Already linked" });
  }
  expect(await run("pull")).toMatchObject({ updated: 2 });
  expect(await run("pull")).toMatchObject({ updated: 0 });
  const deals = await db.deal.findMany({
    where: { org },
    orderBy: { amount: "asc" },
  });
  expect(deals.map((d) => d.state)).toEqual(["Lost", "Won", "Open"]);
  expect(await db.event.count({ where: { org, type: "CRM error" } })).toBe(1);
});
test("offline transport failure handling only, never sends a live request", async () => {
  const org = "Astar Technologies";
  const stub = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
    .mockResolvedValueOnce(new Response(null, { status: 401 }));
  vi.stubGlobal("fetch", stub);
  vi.stubEnv("HUBSPOT_ORG", org);
  env.CRM_MODE = "live";
  try {
    await expect(sync(org, "rep8", "verify")).rejects.toMatchObject({
      status: 502,
    });
    expect(stub).toHaveBeenCalledTimes(2);
  } finally {
    env.CRM_MODE = "simulation";
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  }
});
