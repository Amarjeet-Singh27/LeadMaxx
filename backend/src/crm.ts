import { env, Failure } from "./auth.js";
import { db, event } from "./core.js";
import { z } from "zod";
import { setTimeout as pause } from "node:timers/promises";
async function hub(path: string, body?: object) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch("https://api.hubapi.com/crm/v3/objects/" + path, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + env.HUBSPOT_ACCESS_TOKEN,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12000),
    });
    if (r.ok) {
      const data = await r.json();
      if (body && (!data.results?.[0]?.id || data.numErrors))
        throw new Failure(502, "Incomplete HubSpot response");
      return data;
    }
    if (r.status !== 429 && r.status < 500)
      throw new Failure(502, "HubSpot rejected request (" + r.status + ")");
    if (i < 2) {
      const retrySeconds = Number(r.headers.get("retry-after"));
      if (retrySeconds > 30)
        throw new Failure(503, "CRM rate limited. Retry later.");
      await pause(
        Math.max(
          1000 * 2 ** i,
          Number.isFinite(retrySeconds) ? retrySeconds * 1000 : 0,
        ),
      );
    }
  }
  throw new Failure(502, "HubSpot temporarily unavailable");
}
export async function sync(
  org: string,
  actor: string,
  action: string,
  id?: string,
) {
  const mode = env.CRM_MODE,
    sim = mode === "simulation";
  if (!sim && org !== process.env.HUBSPOT_ORG)
    throw new Failure(403, "No account mapped");
  try {
    let result: object;
    if (action === "verify") {
      if (!sim) await hub("contacts?limit=1");
      result = {
        status: sim ? "Local simulation only" : "HubSpot contact read verified",
      };
    } else if (action === "push") {
      const lead = await db.lead.findFirst({
        where: { org, id: z.string().min(1).parse(id), good: true },
      });
      if (!lead) throw new Failure(422, "Select a qualified lead");
      const external =
        sim && lead.crm?.startsWith(mode + ":")
          ? lead.crm
          : mode +
            ":" +
            (sim
              ? lead.id
              : z
                  .string()
                  .min(1)
                  .parse(
                    (
                      await hub("contacts/batch/upsert", {
                        inputs: [
                          {
                            idProperty: "email",
                            id: lead.email,
                            properties: {
                              email: lead.email,
                              firstname: lead.name,
                              company: lead.company,
                              leadmaxx_score: String(lead.score),
                              leadmaxx_reasons: JSON.stringify(lead.reasons),
                            },
                          },
                        ],
                      })
                    ).results[0].id,
                  ));
      await db.lead.update({ where: { id: lead.id }, data: { crm: external } });
      result = {
        external,
        status:
          external === lead.crm
            ? sim
              ? "Already linked"
              : "Refreshed"
            : "Linked",
      };
    } else {
      let updated = 0;
      if (sim) {
        const deals = await db.deal.findMany({
          where: {
            org,
            state: "Open",
            lead: { crm: { startsWith: "simulation:" } },
          },
        });
        for (const d of deals)
          if (+d.at < Date.now() - 86400000) {
            await db.deal.update({
              where: { id: d.id },
              data: {
                state: d.amount % 3000 ? "Won" : "Lost",
                closed: new Date(+d.at + 86400000),
              },
            });
            updated++;
          }
      } else {
        let after = "";
        do {
          const page = await hub(
            "deals?limit=100&associations=contacts&properties=amount,closedate,createdate,hs_is_closed,hs_is_closed_won,deal_currency_code" +
              after,
          );
          for (const d of page.results) {
            const p = d.properties;
            if (
              p.hs_is_closed !== "true" ||
              !p.closedate ||
              !p.createdate ||
              !p.amount ||
              (p.deal_currency_code && p.deal_currency_code !== "INR")
            )
              continue;
            const ids = (d.associations?.contacts?.results || []).map(
              (x: { id: string }) => "live:" + x.id,
            );
            const l = await db.lead.findFirst({
              where: { org, crm: { in: ids } },
              orderBy: { id: "asc" },
            });
            if (!l) continue;
            const data = {
              state: p.hs_is_closed_won === "true" ? "Won" : "Lost",
              at: new Date(p.createdate),
              closed: new Date(p.closedate),
              amount: z
                .number()
                .int()
                .positive()
                .max(2147483647)
                .parse(Math.round(Number(p.amount))),
            };
            if (data.closed < data.at || data.at < l.at) continue;
            await db.deal.upsert({
              where: { org_external: { org, external: String(d.id) } },
              create: { ...data, org, external: String(d.id), leadId: l.id },
              update: data,
            });
            updated++;
          }
          after = page.paging?.next
            ? "&after=" + encodeURIComponent(page.paging.next.after)
            : "";
        } while (after);
      }
      result = { updated };
    }
    await event(org, actor, "CRM " + action, { mode, ...result });
    return { mode, ...result };
  } catch (e) {
    await event(org, actor, "CRM error", { mode, action });
    throw e;
  }
}
