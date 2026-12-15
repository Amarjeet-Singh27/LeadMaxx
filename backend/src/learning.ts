import {
  db,
  current,
  leadsFor,
  score,
  settings,
  type Settings,
  type Row,
  channels,
} from "./core.js";
import { digest, Failure } from "./auth.js";
import { writeFile } from "node:fs/promises";
export function learn(leads: Row[], before: Settings) {
  const outcomes = leads.flatMap((l) =>
    l.deals
      .filter((d) => d.closed && ["Won", "Lost"].includes(d.state))
      .map((d) => ({
        won: d.state === "Won",
        score: l.score,
        id: d.id,
        channel: l.touches.find((t) => t.at <= d.at)?.campaign.channel,
        f: score(
          l,
          l.touches.filter((t) => t.at <= d.at).map((t) => t.campaign.channel),
          before,
        ).reasons.factors,
      })),
  );
  const evidence = digest(
    JSON.stringify(
      outcomes
        .map(({ id, won, channel, f }) => ({ id, won, channel, f }))
        .sort((a, b) => a.id.localeCompare(b.id)),
    ),
  );
  if (before.evidence === evidence)
    throw new Failure(
      422,
      "No new outcome evidence. Import new outcomes before learning again.",
    );
  const wins = outcomes.filter((o) => o.won),
    losses = outcomes.filter((o) => !o.won);
  if (Math.min(wins.length, losses.length) < 15)
    throw new Failure(422, "Need 15 wins and 15 losses");
  const avg = (a: typeof outcomes, i: number) =>
    a.reduce((s, o) => s + (i < 0 ? o.score : o.f[i]), 0) / a.length;
  const gap = before.weights.map((_, i) => avg(wins, i) - avg(losses, i));
  const best = gap.indexOf(Math.max(...gap)),
    worst = gap.indexOf(Math.min(...gap));
  const weights = [...before.weights],
    bias = { ...before.bias };
  if (
    gap[best] - gap[worst] > 0.1 &&
    weights[worst] >= 7 &&
    weights[best] <= 43
  ) {
    weights[best] += 2;
    weights[worst] -= 2;
  }
  const findings = channels.map((c) => {
    const sample = outcomes.filter((o) => o.channel === c);
    if (sample.length >= 20)
      bias[c] = Math.max(
        0.9,
        Math.min(
          1.1,
          1 +
            sample.filter((o) => o.won).length / sample.length -
            wins.length / outcomes.length,
        ),
      );
    return c + " (n=" + sample.length + ") ×" + (bias[c] || 1).toFixed(2);
  });
  const config = settings.parse({ ...before, weights, bias, evidence });
  const summary = (a: typeof outcomes) =>
    a.length +
    " outcomes, prior score " +
    avg(a, -1).toFixed(1) +
    ", factors " +
    weights.map((_, i) => avg(a, i).toFixed(2)).join(", ");
  const report = [
    "# Astar scoring guidance · " + new Date().toISOString(),
    "Fit, authority, engagement and source intent at deal creation (0–1).",
    "Won · " + summary(wins),
    "Lost · " + summary(losses),
    "Won minus lost · " + gap.map((g) => g.toFixed(2)).join(", "),
    "Apply weights " +
      weights.join(", ") +
      " to the factors and qualify at " +
      config.threshold +
      ". Check missing data before outreach.",
    "Use first-source budget multipliers only as marginal ranking adjustments. " +
      findings.join(" / "),
    "Descriptive rule update on demo or imported outcomes. At least 15 observations per group and 20 per adjusted channel. No causal or out-of-sample claim. Review the version before acting.",
  ].join("\n\n");
  return { config, report };
}
export async function update(
  org: string,
  input: { rollback?: string; settings?: unknown },
) {
  const leads = await leadsFor(org),
    previous = await current(org);
  const old = input.rollback
    ? await db.version.findFirst({ where: { id: input.rollback, org } })
    : null;
  if (input.rollback && !old) throw new Failure(404, "Version unavailable");
  const { config, report } = old
    ? {
        config: settings.parse(old.settings),
        report: "Rollback to " + old.id + "\n" + old.report,
      }
    : input.settings
      ? {
          config: settings.parse(input.settings),
          report:
            "Manual scoring configuration · " +
            JSON.stringify(settings.parse(input.settings)),
        }
      : learn(leads, previous.config);
  const v = await db.$transaction(
    async (tx) => {
      const latest = await tx.version.findFirst({
        where: { org },
        orderBy: { at: "desc" },
      });
      if (latest?.id !== previous.version)
        throw new Failure(409, "Settings changed. Refresh and retry.");
      const version = await tx.version.create({
        data: { org, settings: config, report },
      });
      for (const l of leads)
        await tx.lead.update({
          where: { id: l.id },
          data: score(
            l,
            l.touches.map((t) => t.campaign.channel),
            config,
            version.id,
          ),
        });
      return version;
    },
    { timeout: 60000, isolationLevel: "Serializable" },
  );
  if (org === "Astar Technologies")
    await writeFile(process.env.SKILL_FILE || "docs/skill.md", report);
  return v;
}
