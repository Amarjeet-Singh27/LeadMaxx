import {
  db,
  channels,
  industries,
  score,
  defaults,
  scopes,
} from "../src/core.js";
import { hashSync } from "bcryptjs";
import { createHash } from "node:crypto";
const org = "Astar Technologies";
if (process.env.NODE_ENV !== "production" && !process.env.DEMO_PASSWORD)
  throw Error("Set DEMO_PASSWORD for demo only");
let seed = 124;
const rand = (n: number) =>
  Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * n);
const list = <T>(n: number, f: (i: number) => T) =>
  Array.from({ length: n }, (_, i) => f(i));
const at = (month: number, d = 1) => new Date(Date.UTC(2025, month, d));
const names = [
  "Mira",
  "Dev",
  "Anya",
  "Kabir",
  "Tara",
  "Atlas AI",
  "Nova AI",
  "Echo AI",
  "CRO",
  "Marketing",
];
const credential = (i: number) => {
  const value = process.env["SEED_CREDENTIAL_" + i];
  if (process.env.NODE_ENV === "production" && (!value || value.length < 24))
    throw Error("Provision distinct deployment credentials first");
  return (
    value ||
    (i >= 5 && i <= 7
      ? process.env.DEMO_PASSWORD + "-" + i
      : process.env.DEMO_PASSWORD!)
  );
};
const actors = names.map((name, i) => ({
  org,
  id: "rep" + i,
  name,
  email:
    i >= 5 && i <= 7
      ? null
      : (i === 8 ? "cro" : i === 9 ? "ops" : name.toLowerCase()) +
        "@astar.test",
  role: i < 5 ? "Rep" : i < 8 ? "Agent" : i === 8 ? "CRO" : "Ops",
  cost: i < 5 ? 1200000 : i < 8 ? 320000 : 0,
  hash:
    i >= 5 && i <= 7
      ? createHash("sha256").update(credential(i)).digest("hex")
      : hashSync(credential(i), 10),
  scopes: i === 6 ? [...scopes] : scopes.filter((s) => s.endsWith("read")),
  expires: i >= 5 && i <= 7 ? new Date(Date.now() + 30 * 86400000) : null,
}));
const campaigns = list(30, (i) => ({
  org,
  id: "c" + i,
  name:
    [
      "Cloud migration",
      "Custom ERP",
      "Zero trust",
      "AI automation",
      "IT strategy",
      "Cloud summit",
    ][Math.floor(i / 5)] +
    " · " +
    channels[i % 5],
  channel: channels[i % 5],
  stage: ["TOFU", "MOFU", "BOFU"][i % 3],
  kind: ["ATL", "TTL", "BTL"][Math.floor(i / 5) % 3],
}));
const spend = campaigns.flatMap((c) =>
  list(12, (m) => ({
    org,
    campaignId: c.id,
    at: at(m),
    amount: 8000 + rand(420) * 100,
  })),
);
const touches: { org: string; leadId: string; campaignId: string; at: Date }[] =
  [];
const leads = list(1000, (i) => {
  const m = rand(12),
    d = 2 + rand(18),
    c = rand(30),
    id = "l" + i;
  const cs = i % 3 === 0 ? [c, (c + 1 + rand(29)) % 30] : [c];
  cs.forEach((k, j) =>
    touches.push({
      org,
      leadId: id,
      campaignId: "c" + k,
      at: at(m, d + j * 2),
    }),
  );
  const l = {
    org,
    id,
    name:
      ["Ari", "Reva", "Ira", "Sam", "Nila"][i % 5] +
      " " +
      ["Rao", "Sen", "Das", "Roy"][rand(4)],
    email: "contact" + i + "@firm" + (i % 370) + ".example",
    phone: String(9000000000 + i),
    company:
      ["Aster", "Pine", "Cobalt", "Summit"][i % 4] + " Systems " + (i % 370),
    industry: industries[(i % 370) % 6],
    title: ["CTO", "Director", "Analyst", "Manager", "Intern"][rand(5)],
    size: 20 + (i % 370) * 3,
    profile: "Synthetic directory",
    at: at(m, d),
    ownerId: "rep" + rand(8),
  };
  const rating = score(
    l,
    cs.map((k) => channels[k % 5]),
  );
  return {
    ...l,
    ...rating,
    status:
      i < 200
        ? "Opportunity"
        : rating.good
          ? "Qualified"
          : i % 2
            ? "Rejected"
            : "New",
  };
});
const deals = leads.slice(0, 200).map((l, i) => {
  const state =
    i % 4 === 0
      ? "Open"
      : l.good && rand(10) < 7
        ? "Won"
        : rand(10) < 2
          ? "Won"
          : "Lost";
  const t = +l.at + 4 * 86400000;
  return {
    org,
    id: "d" + i,
    leadId: l.id,
    state,
    amount: 100000 + rand(700) * 1000,
    at: new Date(t),
    closed: state === "Open" ? null : new Date(t + (10 + rand(65)) * 86400000),
  };
});
if (!(await db.org.findUnique({ where: { id: org } })))
  await db.$transaction([
    db.org.create({ data: { id: org } }),
    db.actor.createMany({ data: actors }),
    db.campaign.createMany({ data: campaigns }),
    db.spend.createMany({ data: spend }),
    db.lead.createMany({ data: leads }),
    db.touch.createMany({ data: touches }),
    db.deal.createMany({ data: deals }),
    db.version.create({
      data: { id: "initial", org, settings: defaults, report: "Baseline" },
    }),
    db.event.createMany({
      data: actors.slice(0, 8).map((a, i) => ({
        org,
        actorId: a.id,
        type: "Seed meetings",
        at: at(11, 31),
        data: { meetings: 30 + 3 * i },
      })),
    }),
  ]);
console.log(await db.lead.count(), await db.deal.count());
await db.$disconnect();
