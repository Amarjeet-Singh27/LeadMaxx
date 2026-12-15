import { test, expect } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { db, channels } from "../src/core.js";
import { app } from "../src/app.js";
const api = request(app),
  base = "/api/v1/";
test("independent two-lead financial ledger through HTTP", async () => {
  const org = "Finance fixture",
    at = new Date("2025-01-01"),
    password = process.env.DEMO_PASSWORD!,
    email = "audit@finance.test";
  await db.org.create({ data: { id: org } });
  await db.actor.create({
    data: {
      org,
      email,
      hash: await bcrypt.hash(password, 10),
      role: "CRO",
      name: "QA",
    },
  });
  const token =
    "Bearer " +
    (
      await api
        .post(base + "login")
        .send({ email, password })
        .expect(200)
    ).body.token;
  for (const [i, channel] of channels.slice(0, 2).entries()) {
    const campaignId = "finance" + i;
    await db.campaign.create({
      data: {
        org,
        id: campaignId,
        name: channel,
        channel,
        kind: "BTL",
        stage: "BOFU",
      },
    });
    await db.spend.create({ data: { org, at, amount: 100, campaignId } });
    const leadId = "qa" + i;
    await db.lead.create({
      data: {
        org,
        id: leadId,
        name: leadId,
        company: "QA",
        email: leadId + "@qa.test",
        title: "",
        profile: "QA",
        industry: "Retail",
        good: i === 0,
        at,
      },
    });
    await db.touch.create({ data: { org, leadId, campaignId, at } });
    await db.deal.create({
      data: {
        org,
        leadId,
        amount: i ? 750 : 1001,
        state: i ? "Open" : "Won",
        at: new Date("2025-01-05"),
        closed: i ? null : new Date("2025-02-01"),
      },
    });
  }
  await db.touch.create({
    data: {
      org,
      leadId: "qa0",
      campaignId: "finance1",
      at: new Date("2025-01-03"),
    },
  });
  for (const [model, meta, google] of [
    ["first", 1001, 0],
    ["last", 0, 1001],
    ["linear", 501, 500],
  ] as const) {
    const r = (
      await api
        .get(base + "attribution")
        .set("Authorization", token)
        .query({ model })
        .expect(200)
    ).body;
    expect(r.total).toMatchObject({
      spend: 200,
      leads: 2,
      good: 1,
      cpl: 100,
      costPerGood: 200,
      conversionPct: 50,
      revenue: 1001,
      pipeline: 750,
      roi: 400.5,
      roas: 5.01,
    });
    expect(r.channels.map((c: { revenue: number }) => c.revenue)).toEqual([
      google,
      meta,
    ]);
    expect(r.cohorts[0]).toMatchObject({
      remaining: 0,
      paybackDays: 31,
      recovered: 1001,
    });
  }
  const january = (
    await api
      .get(base + "attribution?to=2025-01-31")
      .set("Authorization", token)
  ).body;
  expect(january.total.revenue).toBe(0);
  expect(january.cohorts[0].remaining).toBe(200);
  const post = (p: string, d: object) =>
    api
      .post(base + p)
      .set("Authorization", token)
      .send(d);
  const plan = (amount: number) =>
    post("planner", { channel: "Meta Ads", months: 3, amount });
  const expected = (await plan(300).expect(200)).body.rows[1];
  expect(expected).toMatchObject({
    leads: 2.08,
    good: 2.08,
    deals: 1.04,
    revenue: 1042,
    roi: 247.33,
    paybackDays: 57,
  });
  expect((await plan(600)).body.rows[1].revenue).toBe(1651);
  for (const amount of [0, -1, 1.5, 1000000001]) await plan(amount).expect(400);
  for (const amount of [1, 1000000000])
    expect(
      (await plan(amount).expect(200)).body.rows[1].revenue,
    ).toBeGreaterThan(0);
  const budget = (
    await post("budget", {
      budget: 1000,
      minPercent: 50,
      maxPercent: 50,
    }).expect(200)
  ).body;
  expect(budget.rows.map((r: { amount: number }) => r.amount)).toEqual([
    500, 500,
  ]);
  await post("budget", { budget: 1001, minPercent: 50, maxPercent: 50 }).expect(
    422,
  );
  await post("budget", { budget: 0 }).expect(400);
});
test("chronology and database constraints for the seeded ledger", async () => {
  const org = "Astar Technologies";
  const rows = await db.lead.findMany({
    where: { org, id: { startsWith: "l" } },
    include: { touches: true, deals: true },
  });
  expect(rows).toHaveLength(1000);
  expect(rows.flatMap((l) => l.touches)).toHaveLength(1334);
  expect(
    rows.every(
      (l) =>
        l.touches.every((t) => t.at >= l.at) &&
        l.deals.every((d) => d.at >= l.at && (!d.closed || d.closed >= d.at)),
    ),
  ).toBe(true);
  await expect(
    db.touch.create({
      data: { org, leadId: "missing", campaignId: "c0", at: new Date() },
    }),
  ).rejects.toMatchObject({ code: "P2003" });
  await expect(
    db.touch.create({ data: rows[0].touches[0] }),
  ).rejects.toMatchObject({ code: "P2002" });
});
test("seed campaign spend precedes touches and all three views conserve the SQL ledger", async () => {
  const org = "Astar Technologies";
  const spend = await db.spend.findMany({ where: { org } });
  const booked = new Set(
    spend.map((s) => s.campaignId + "-" + s.at.toISOString().slice(0, 7)),
  );
  const leads = await db.lead.findMany({
    where: { org, id: { startsWith: "l" } },
    include: { touches: true },
  });
  expect(
    leads.every((l) =>
      l.touches.every((t) =>
        booked.has(t.campaignId + "-" + t.at.toISOString().slice(0, 7)),
      ),
    ),
  ).toBe(true);
  const revenue = (
    await db.deal.aggregate({
      where: { org, state: "Won" },
      _sum: { amount: true },
    })
  )._sum.amount;
  const pipeline =
    (
      await db.deal.aggregate({
        where: { org, state: "Open" },
        _sum: { amount: true },
      })
    )._sum.amount || 0;
  const token =
    "Bearer " +
    (
      await api
        .post(base + "login")
        .send({ email: "cro@astar.test", password: process.env.DEMO_PASSWORD })
    ).body.token;
  for (const model of ["first", "last", "linear"]) {
    const { body } = await api
      .get(base + "attribution")
      .set("Authorization", token)
      .query({ model })
      .expect(200);
    expect(body.total).toMatchObject({
      revenue,
      pipeline,
      spend: spend.reduce((sum, s) => sum + s.amount, 0),
    });
    for (const key of [
      "channels",
      "campaigns",
      "months",
      "stages",
      "industries",
    ])
      expect(
        body[key].reduce(
          (sum: number, row: { revenue: number }) => sum + row.revenue,
          0,
        ),
      ).toBe(revenue);
  }
});
