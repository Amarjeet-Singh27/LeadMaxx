import Excel from "exceljs";
import Zip from "adm-zip";
import { parse } from "csv-parse/sync";
import { db, score, current, include } from "./core.js";
import { z } from "zod";
export const clean = (s: string) => (/^[\s]*[=+@-]/.test(s) ? "'" + s : s);
export async function fileRows(name: string, b: Buffer): Promise<string[][]> {
  if (name.endsWith(".csv") && !b.includes(0))
    return parse(b, {
      bom: true,
      skip_empty_lines: true,
      trim: true,
      max_record_size: 8192,
    });
  if (!name.endsWith(".xlsx")) throw Error();
  const entries = new Zip(b).getEntries();
  if (
    entries.length > 200 ||
    entries.reduce((s, e) => s + e.header.size, 0) > 8000000
  )
    throw Error();
  const x = new Excel.Workbook();
  await x.xlsx.load(b as never);
  const rows: string[][] = [];
  x.worksheets[0].eachRow((r) => {
    if (r.cellCount > 32 || rows.length > 500) throw Error();
    rows.push(
      Array.from({ length: r.cellCount }, (_, i) => {
        const c = r.getCell(i + 1);
        if (c.formula) throw Error();
        return c.value instanceof Date
          ? c.value.toISOString().slice(0, 10)
          : c.text.trim();
      }),
    );
  });
  return rows;
}
const aliases: Record<string, string> = {
  full_name: "name",
  email_address: "email",
  workEmail: "email",
  attendee: "name",
  visitor: "name",
  ad_campaign: "campaign",
  mobile: "phone",
};
const iso = z
  .string()
  .date()
  .transform((s) => new Date(s));
const required = z.string().trim().min(1).max(150);
const money = z.coerce.number().int().positive().max(1000000000);
const schemas = {
  leads: z.object({
    name: required,
    email: z
      .string()
      .email()
      .max(200)
      .transform((s) => s.toLowerCase()),
    company: required,
    phone: z
      .string()
      .regex(/^\+?[0-9() .-]+$/)
      .optional()
      .transform(
        (s) => s?.replace(/[^0-9]/g, "").replace(/^91(?=\d{10}$)/, "") || null,
      )
      .refine((s) => !s || /^\d{10,15}$/.test(s)),
    industry: z.string().default(""),
    title: z.string().default(""),
    size: z.coerce.number().int().positive().max(100000000).optional(),
    campaign: required,
    date: iso,
  }),
  spend: z.object({ campaign: required, date: iso, amount: money }),
  outcomes: z.object({
    deal: required,
    state: z.enum(["Won", "Lost"]),
    date: iso,
  }),
};
export async function ingest(
  org: string,
  actorId: string,
  raw: string[][],
  kind: keyof typeof schemas,
  commit: boolean,
  source?: string,
) {
  if (raw.length < 2 || raw.length > 501 || !Object.hasOwn(schemas, kind))
    throw Error();
  const headers = raw[0].map((h) =>
    Object.hasOwn(aliases, h) ? aliases[h] : h,
  );
  const mandatory = {
    leads: ["name", "company", "email", "campaign", "date"],
    spend: ["campaign", "date", "amount"],
    outcomes: ["deal", "state", "date"],
  };
  if (
    new Set(headers).size !== headers.length ||
    mandatory[kind].some((k) => !headers.includes(k))
  )
    throw Error();
  const { config, version } = await current(org);
  const campaigns = await db.campaign.findMany({
    where: { org, ...(source ? { channel: source } : {}) },
  });
  return db
    .$transaction(
      async (tx) => {
        const results = [];
        for (const [i, row] of raw.slice(1).entries()) {
          const item = Object.fromEntries(
            headers.map((h, j) => [h, row[j] || undefined]),
          );
          const parsed = schemas[kind].safeParse(item);
          const result = { row: i + 2, status: "Invalid", detail: "", id: "" };
          results.push(result);
          if (!parsed.success) {
            result.detail = parsed.error.issues
              .map((e) => e.path.join(".") + " " + e.message)
              .join(", ");
            continue;
          }
          const r = parsed.data,
            at = r.date;
          if ("deal" in r) {
            const deal = await tx.deal.findFirst({
              where: { org, id: r.deal },
            });
            if (
              !deal ||
              at < deal.at ||
              at > new Date() ||
              (deal.closed && (deal.state !== r.state || +deal.closed !== +at))
            ) {
              result.detail =
                "Unknown deal, invalid date or conflicting outcome";
              continue;
            }
            if (!deal.closed)
              await tx.deal.update({
                where: { id: deal.id },
                data: { closed: at, state: r.state },
              });
            result.status = deal.closed ? "Replay" : "Closed";
            continue;
          }
          const c = campaigns.find((c) => c.name === r.campaign);
          if (!c) {
            result.detail = "Unknown campaign for source";
            continue;
          }
          const campaignId = c.id;
          if ("amount" in r) {
            const old = await tx.spend.findUnique({
              where: { org_campaignId_at: { org, campaignId, at } },
            });
            if (old && old.amount !== r.amount) {
              result.detail = "Conflicting spend";
              continue;
            }
            if (!old)
              await tx.spend.create({
                data: { org, campaignId, at, amount: r.amount },
              });
            result.status = old ? "Replay" : "Spend";
            continue;
          }
          const { email, phone, name, company, industry, title, size } = r;
          const matches = await tx.lead.findMany({
            where: { org, OR: [{ email }, ...(phone ? [{ phone }] : [])] },
            include,
          });
          const l = matches[0];
          if (
            matches.length > 1 ||
            (l &&
              (l.email !== email || (phone && l.phone && phone !== l.phone)))
          ) {
            result.detail = "Identity conflict, review manually";
            continue;
          }
          if (
            l?.touches.some((t) => t.campaignId === campaignId && +t.at === +at)
          ) {
            result.status = "Replay";
            result.id = l.id;
            continue;
          }
          const data = {
            org,
            email,
            phone: l?.phone || phone,
            name: l?.name || name,
            company: l?.company || company,
            industry: l?.industry || industry,
            title: l?.title || title,
            size: l?.size || size || null,
            at: l && l.at < at ? l.at : at,
            profile: l?.profile || "Uploaded",
          };
          const rated = {
            ...data,
            ...score(
              data,
              [...(l?.touches.map((t) => t.campaign.channel) || []), c.channel],
              config,
              version,
            ),
          };
          const lead = l
            ? await tx.lead.update({ where: { id: l.id }, data: rated })
            : await tx.lead.create({ data: rated });
          await tx.touch.create({
            data: { org, leadId: lead.id, campaignId, at },
          });
          result.status = l ? "Merged" : "Created";
          result.id = lead.id;
        }
        const summary = {
          kind,
          source: source || "Upload",
          count: results.length,
          invalid: results.filter((r) => r.status === "Invalid").length,
          results,
        };
        if (!commit) throw new Preview(summary);
        await tx.event.create({
          data: { org, actorId, type: "Import", data: summary },
        });
        return summary;
      },
      { timeout: 30000, isolationLevel: "Serializable" },
    )
    .catch((e) => {
      if (e instanceof Preview) return e.summary;
      throw e;
    });
}
class Preview extends Error {
  constructor(public summary: object) {
    super();
  }
}
