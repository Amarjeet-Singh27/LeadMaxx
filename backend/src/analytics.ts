import { db, day, leadsFor, type Row } from "./core.js";
import { z } from "zod";
export const filters = z
  .object({
    from: z.string().date().default("1900-01-01"),
    to: z.string().date().default("9999-12-31"),
    model: z.enum(["first", "last", "linear"]).default("linear"),
  })
  .refine((q) => q.from <= q.to, "Invalid date range");
export type Filter = z.infer<typeof filters>;
export const round = (v: number) => Math.round(v * 100) / 100;
const ratio = (a: number, b: number) => (b ? round(a / b) : null);
const month = (at: Date) => day(at).slice(0, 7);
export const source = (org: string) =>
  Promise.all([
    leadsFor(org),
    db.spend.findMany({ where: { org }, include: { campaign: true } }),
  ]);
type Data = Awaited<ReturnType<typeof source>>;
type Touch = Row["touches"][number];
export function split(
  touches: Touch[],
  amount: number,
  model: Filter["model"],
) {
  const a =
    model === "linear"
      ? touches
      : model === "first"
        ? touches.slice(0, 1)
        : touches.slice(-1);
  return Array.from({ length: a.length || 1 }, (_, i) => ({
    touch: a[i] as Touch | undefined,
    value: a.length
      ? Math.floor(amount / a.length) + Number(i < amount % a.length)
      : amount,
    weight: 1 / (a.length || 1),
  }));
}
function bucket(name: string) {
  return {
    name,
    spend: 0,
    revenue: 0,
    pipeline: 0,
    ids: new Set<string>(),
    qualified: new Set<string>(),
    wins: 0,
    days: 0,
    credits: [] as { at: Date; value: number }[],
  };
}
type Bucket = ReturnType<typeof bucket>;
function summarize(b: Bucket) {
  const { name, spend, revenue, pipeline, wins } = b,
    leads = b.ids.size,
    good = b.qualified.size;
  return {
    name,
    spend,
    leads,
    good,
    revenue,
    pipeline,
    roi: ratio((revenue - spend) * 100, spend),
    roas: ratio(revenue, spend),
    cpl: ratio(spend, leads),
    costPerGood: ratio(spend, good),
    conversionPct: ratio(wins * 100, leads),
    wins: round(wins),
    cycleDays: ratio(b.days, wins),
    averageDeal: ratio(revenue, wins),
  };
}
export function analyze([leads, spends]: Data, q: Filter) {
  const maps = Array.from({ length: 6 }, () => new Map<string, Bucket>());
  function get(i: number, name = "Unattributed") {
    const m = maps[i];
    if (!m.has(name)) m.set(name, bucket(name));
    return m.get(name)!;
  }
  const total = bucket("All");
  const groups = (at: Date, c?: Touch["campaign"]) => [
    total,
    get(0, c?.channel),
    get(1, c?.name),
    get(2, c?.stage),
    get(3, month(at)),
  ];
  const within = (d: Date) => day(d) >= q.from && day(d) <= q.to;
  const sectors = new Map<string, string[]>();
  for (const l of leads)
    for (const t of l.touches) {
      const key = t.campaignId + month(t.at);
      const a = sectors.get(key) || [];
      a.push(l.industry || "Unknown");
      sectors.set(key, a);
    }
  for (const s of spends)
    if (within(s.at)) {
      for (const b of [...groups(s.at, s.campaign), get(5, month(s.at))])
        b.spend += s.amount;
      const a = sectors.get(s.campaignId + month(s.at)) || ["Unallocated"];
      a.forEach(
        (n, i) =>
          (get(4, n).spend +=
            Math.floor(s.amount / a.length) + Number(i < s.amount % a.length)),
      );
    }
  for (const l of leads) {
    const visible = l.touches.filter((t) => day(t.at) <= q.to);
    if (within(l.at))
      for (const t of visible.length ? visible : [undefined]) {
        for (const b of [
          ...groups(l.at, t?.campaign),
          get(4, l.industry || "Unknown"),
        ]) {
          b.ids.add(l.id);
          if (l.good) b.qualified.add(l.id);
        }
      }
    for (const d of l.deals) {
      const at = d.closed || d.at;
      if (d.state === "Lost" || !within(at)) continue;
      for (const { touch, value, weight } of split(
        l.touches.filter((t) => t.at <= at),
        d.amount,
        q.model,
      )) {
        for (const b of [
          ...groups(at, touch?.campaign),
          get(4, l.industry || "Unknown"),
        ]) {
          if (d.state === "Open") b.pipeline += value;
          else {
            b.revenue += value;
            b.wins += weight;
            b.days += ((+at - +l.at) / 86400000) * weight;
          }
        }
        if (d.state === "Won" && touch && maps[5].has(month(touch.at)))
          get(5, month(touch.at)).credits.push({ at, value });
      }
    }
  }
  const list = (i: number) =>
    Array.from(maps[i].values()).sort((a, b) => a.name.localeCompare(b.name));
  const campaigns = list(1).map(summarize);
  const insights = campaigns
    .filter((c) => c.spend > c.revenue)
    .map((c) => ({
      title: c.name,
      severity: c.revenue ? "Medium" : "High",
      impact: c.spend - c.revenue,
      explanation:
        "Observed ₹" +
        c.spend +
        " spend and ₹" +
        c.revenue +
        " won. Gap excludes open pipeline of ₹" +
        c.pipeline +
        ".",
      action: c.pipeline
        ? "Check close dates before renewing."
        : "Review targeting before further spend.",
      at: new Date().toISOString(),
    }))
    .sort((a, b) => b.impact - a.impact);
  for (const c of list(0).map(summarize)) {
    if (
      c.leads >= 20 &&
      c.conversionPct != null &&
      c.conversionPct < (summarize(total).conversionPct || 0) * 0.8
    ) {
      insights.push({
        title: c.name + " · below-average conversion",
        severity: "Review",
        impact: c.spend,
        explanation:
          "Observed " +
          c.conversionPct +
          "% conversion across " +
          c.leads +
          " touched leads. Amount is spend under review, not a projected loss.",
        action: "Review source criteria with sales before scaling.",
        at: new Date().toISOString(),
      });
    }
  }
  insights.sort((a, b) => b.impact - a.impact);
  const cash = new Map<string, number>();
  const cohorts = list(5).map((b) => {
    let recovered = 0,
      payback: number | null = null;
    const timeline: Record<string, number> = {};
    for (const c of b.credits.sort((x, y) => +x.at - +y.at)) {
      recovered += c.value;
      timeline[month(c.at)] = recovered;
      cash.set(month(c.at), (cash.get(month(c.at)) || 0) + c.value);
      if (payback === null && recovered >= b.spend)
        payback = Math.floor((+c.at - Date.parse(b.name + "-01")) / 86400000);
    }
    return {
      timeline,
      month: b.name,
      spend: b.spend,
      recovered,
      ratio: ratio(recovered, b.spend),
      remaining: Math.max(0, b.spend - recovered),
      paybackDays: payback ?? "Not recovered",
    };
  });
  let running = 0;
  const recovery = [...cash]
    .sort()
    .map(([name, value]) => ({ name, recovered: (running += value) }));
  return {
    total: summarize(total),
    channels: list(0).map(summarize),
    campaigns,
    stages: list(2).reverse().map(summarize),
    months: list(3).map(summarize),
    industries: list(4).map(summarize),
    insights,
    cohorts,
    recovery,
  };
}
