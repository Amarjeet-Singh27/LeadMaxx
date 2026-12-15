import { test, expect } from "vitest";
import { analyze, filters, split, type source } from "../src/analytics.js";
import { defaults } from "../src/core.js";
import { forecast, allocate } from "../src/planner.js";
import { interpret } from "../src/reports.js";
const at = new Date("2025-01-01");
const touches = ["Meta Ads", "Google Ads", "LinkedIn Ads"].map(
  (channel, i) => ({
    at,
    campaignId: String(i),
    campaign: { channel, name: channel, stage: "TOFU" },
  }),
);
const data = [
  [
    {
      id: "a",
      at,
      touches,
      good: true,
      industry: "Retail",
      deals: [
        { state: "Won", amount: 301, closed: new Date("2025-02-01"), at },
      ],
    },
  ],
  touches.map((t) => ({ ...t, amount: 50 })),
] as unknown as Awaited<ReturnType<typeof source>>;
const r = analyze(data, filters.parse({}));
test.each(["first", "last", "linear"])("conservation %s", (model) => {
  const q = filters.parse({ model }),
    a = analyze(data, q);
  expect(a.channels.reduce((s, c) => s + c.revenue, 0)).toBe(301);
  expect(a.total.leads).toBe(1);
  expect(a.cohorts[0].paybackDays).toBe(31);
  expect(
    split(data[0][0].touches, 301, q.model).reduce((s, c) => s + c.weight, 0),
  ).toBeCloseTo(1);
  expect(a.channels.find((c) => c.name === "Meta Ads")?.revenue).toBe(
    model === "first" ? 301 : model === "last" ? 0 : 101,
  );
});
test("saturation and bounded budget", () => {
  const f = (n: number) => forecast(r.total, n, 3, 1).leads;
  expect(f(100)).toBeGreaterThan(f(50));
  expect(f(100) - f(50)).toBeLessThan(f(50));
  const a = allocate(
    r,
    { budget: 10001, minPercent: 10, maxPercent: 50 },
    defaults,
  );
  expect(a.rows.reduce((s, c) => s + c.amount, 0)).toBe(10001);
  expect(a.rows.every((c) => c.amount <= 5000 && c.amount >= 1001)).toBe(true);
});
test("prompt", () => {
  expect(interpret("Invest ₹10 lakh in LinkedIn Ads")).toMatchObject({
    amount: 1000000,
    channel: "LinkedIn Ads",
  });
  expect(() => interpret("drop table")).toThrow();
});
