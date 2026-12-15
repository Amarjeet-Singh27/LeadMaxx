import "dotenv/config";
import { PrismaClient, type Lead } from "@prisma/client";
import { z } from "zod";
export const db = new PrismaClient();
export const channels = [
  "Meta Ads",
  "Google Ads",
  "LinkedIn Ads",
  "Website forms",
  "Offline events",
] as const;
export const scopes = [
  "leads:read",
  "scores:read",
  "attribution:read",
  "insights:read",
  "planner:execute",
  "budget:read",
  "crm:push",
  "sales:update",
  "skill:read",
] as const;
export const settings = z.object({
  weights: z
    .tuple([z.number(), z.number(), z.number(), z.number()])
    .refine(
      (a) =>
        a.every((n) => n >= 0) &&
        Math.abs(a.reduce((s, n) => s + n) - 100) < 0.001,
    ),
  evidence: z.string().optional(),
  threshold: z.number().int().min(0).max(100),
  bias: z.record(z.string(), z.number().min(0.8).max(1.2)).default({}),
});
export type Settings = z.infer<typeof settings>;
export const defaults: Settings = {
  weights: [30, 25, 25, 20],
  threshold: 65,
  bias: {},
};
export const industries = [
  "Manufacturing",
  "Cement",
  "Healthcare",
  "Financial services",
  "Retail",
  "Technology",
];
export const include = {
  touches: {
    include: { campaign: true },
    orderBy: [{ at: "asc" as const }, { campaignId: "asc" as const }],
  },
  deals: true,
  owner: { select: { name: true } },
};
export const leadsFor = (org: string) =>
  db.lead.findMany({ where: { org }, orderBy: { id: "asc" }, include });
export type Row = Awaited<ReturnType<typeof leadsFor>>[number];
export interface EnrichmentProvider {
  resolve(
    lead: Pick<Lead, "industry" | "size" | "title" | "email" | "profile">,
    touchCount: number,
  ): object;
}
export const directory: EnrichmentProvider = {
  resolve: (l, touchCount) => ({
    industry: l.industry || null,
    size: l.size,
    title: l.title || null,
    domain: l.email.split("@")[1],
    touchCount,
    source: l.profile,
  }),
};
export function score(
  l: Pick<Lead, "title" | "size" | "industry">,
  sources: string[],
  config = defaults,
  version = "initial",
) {
  const factors = [
    (industries.includes(l.industry) ? 0.5 : 0) +
      (l.size && l.size >= 200 ? 0.5 : 0),
    /\b(director|chief|vp|cto|ceo)\b/i.test(l.title)
      ? 1
      : /manager/i.test(l.title)
        ? 0.6
        : 0,
    Math.min(1, sources.length * 0.5),
    Math.max(
      0,
      ...sources.map(
        (s) =>
          [0.35, 0.7, 1, 0.6, 0.85][
            channels.indexOf(s as (typeof channels)[number])
          ] || 0,
      ),
    ),
  ];
  const points = factors.map((f, i) => +(f * config.weights[i]).toFixed(2));
  const total = Math.round(points.reduce((a, b) => a + b));
  const names = [
    "Target sector & 200+ staff",
    "Decision authority",
    "Repeat engagement",
    "Source intent",
  ];
  return {
    score: total,
    good: total >= config.threshold,
    reasons: {
      points,
      factors,
      positive: names.filter((_, i) => factors[i] >= 0.6),
      negative: names
        .filter((_, i) => factors[i] < 0.6)
        .map((n) => n + " weak or unknown"),
      version,
      scored: new Date().toISOString(),
    },
  };
}
export const current = async (org: string) => {
  const v = await db.version.findFirst({
    where: { org },
    orderBy: { at: "desc" },
  });
  return { config: v ? settings.parse(v.settings) : defaults, version: v?.id };
};

export const day = (d: Date) => d.toISOString().slice(0, 10);
export const event = (
  org: string,
  actorId: string | null,
  type: string,
  data: object,
) => db.event.create({ data: { org, actorId, type, data } });
