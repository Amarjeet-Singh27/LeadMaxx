import { channels, type Settings } from "./core.js";
import { type analyze, round } from "./analytics.js";
import { z } from "zod";
import { Failure } from "./auth.js";
type Report = ReturnType<typeof analyze>;
type History = Report["total"];
const amount = z.coerce.number().int().positive().max(1000000000);
export const scenario = z.object({
  channel: z.enum(channels),
  amount,
  months: z.coerce.number().int().min(1).max(36).default(3),
  efficiency: z.coerce.number().min(0.25).max(2).default(1),
});
export function forecast(
  h: History,
  amount: number,
  months: number,
  e: number,
  periods = 12,
) {
  const capacity = (h.spend * months) / Math.max(1, periods);
  const fraction = capacity
    ? (capacity * Math.log1p(amount / capacity) * e) / h.spend
    : 0;
  const revenue = Math.round(h.revenue * fraction);
  return {
    amount,
    leads: round(h.leads * fraction),
    good: round(h.good * fraction),
    deals: round(h.wins * fraction),
    revenue,
    roi: amount ? round((revenue / amount - 1) * 100) : null,
    paybackDays:
      revenue && revenue >= amount
        ? Math.ceil((h.cycleDays || 0) + (months * 30 * amount) / revenue)
        : "Not recovered",
  };
}
export function plan(r: Report, d: z.infer<typeof scenario>) {
  const h = r.channels.find((x) => x.name === d.channel);
  if (!h?.spend || !h.leads) throw new Failure(422, "Insufficient history");
  return {
    explanation:
      d.channel + " · " + d.months + " months of spend, eventual outcomes",
    mode:
      "Historical CPL ₹" +
      h.cpl +
      ", conversion " +
      h.conversionPct +
      "%, average deal ₹" +
      h.averageDeal +
      ", cycle " +
      h.cycleDays +
      " days. Scenarios scale response ±20%.",
    rows: ["Conservative", "Expected", "Optimistic"].map((name, i) => ({
      name,
      ...forecast(
        h,
        d.amount,
        d.months,
        d.efficiency * (0.8 + i * 0.2),
        r.cohorts.length,
      ),
    })),
  };
}
export const allocation = z.object({
  budget: amount,
  minPercent: z.coerce.number().min(0).max(100).default(0),
  maxPercent: z.coerce.number().min(0).max(100).default(100),
});
export function allocate(
  r: Report,
  { budget, minPercent, maxPercent }: z.infer<typeof allocation>,
  config: Settings,
) {
  const h = r.channels.filter(
    (c) => c.spend && channels.some((n) => n === c.name),
  );
  const lo = Math.ceil((budget * minPercent) / 100),
    hi = Math.floor((budget * maxPercent) / 100);
  if (lo * h.length > budget || hi * h.length < budget)
    throw new Failure(422, "No feasible allocation with these bounds");
  const amounts = h.map(() => lo);
  const scale = 3 / Math.max(1, r.cohorts.length);
  const quality = h.map(
    (c) =>
      (((c.revenue / c.spend) *
        (c.leads / (c.leads + 30)) *
        (1 + c.good / (c.leads || 1))) /
        (1 + (c.cycleDays || 0) / 90)) *
      (config.bias[c.name] || 1),
  );
  let left = budget - h.length * lo;
  while (left > 0) {
    let best = -1,
      value = -1;
    h.forEach((c, i) => {
      const marginal = quality[i] / (1 + amounts[i] / (c.spend * scale));
      if (amounts[i] < hi && marginal > value) {
        best = i;
        value = marginal;
      }
    });
    const step = Math.min(left, hi - amounts[best], Math.ceil(budget / 10000));
    amounts[best] += step;
    left -= step;
  }
  const rows = h.map((c, i) => {
    const currentAllocation = Math.round(c.spend * scale);
    const baseline = forecast(c, currentAllocation, 3, 1, r.cohorts.length),
      after = forecast(c, amounts[i], 3, 1, r.cohorts.length);
    return {
      name: c.name,
      currentAllocation,
      ...after,
      revenueChange: after.revenue - baseline.revenue,
      leadChange: round(after.leads - baseline.leads),
      reason:
        "ROAS " +
        c.roas +
        "× · ₹" +
        (c.costPerGood ?? "—") +
        "/good lead · " +
        (c.cycleDays ?? "—") +
        " days · evidence " +
        c.leads +
        " leads",
    };
  });
  const revenue = rows.reduce((a, c) => a + c.revenue, 0);
  return {
    explanation: "Next quarter · marginal return allocation",
    kpis: { budget, revenue, "ROI %": round((revenue / budget - 1) * 100) },
    rows,
  };
}
