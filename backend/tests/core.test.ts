import { test, expect } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { db, score } from "../src/core.js";
const api = request(app);
export async function login(name: string) {
  const r = await api
    .post("/api/v1/login")
    .send({ email: name + "@astar.test", password: process.env.DEMO_PASSWORD })
    .expect(200);
  return "Bearer " + r.body.token;
}
test("access control and tenant filtering", async () => {
  const rep = await login("mira");
  await api.get("/api/v1/leads").expect(401);
  await api.get("/api/v1/export").set("Authorization", rep).expect(403);
  const l = await db.lead.findFirstOrThrow({ where: { ownerId: "rep1" } });
  await api
    .get("/api/v1/leads/" + l.id)
    .set("Authorization", rep)
    .expect(404);
  expect(await db.lead.count({ where: { org: "other", id: l.id } })).toBe(0);
});
test("source previews, Excel, invalid CSV, replay", async () => {
  const token = await login("ops");
  const load = (file: string, commit = false) =>
    api
      .post("/api/v1/imports")
      .set("Authorization", token)
      .field("kind", "leads")
      .field("commit", String(commit))
      .attach("file", "sample-data/" + file)
      .expect(200);
  for (const f of [
    "meta-campaigns.csv",
    "google-campaigns.csv",
    "linkedin-campaigns.csv",
    "website-leads.csv",
    "offline-events.xlsx",
    "sample-leads.xlsx",
  ])
    expect((await load(f)).body.invalid).toBe(0);
  expect((await load("invalid-leads.csv")).body.invalid).toBe(1);
  await load("duplicate-leads.csv", true);
  expect(
    (await load("duplicate-leads.csv")).body.results.every(
      (r: { status: string }) => r.status === "Replay",
    ),
  ).toBe(true);
});
test("unknown fields carry no fit or authority", () =>
  expect(score({ industry: "", title: "", size: null }, []).score).toBe(0));
test("all seven studio intents execute with role enforcement", async () => {
  const cro = await login("cro");
  const prompts = [
    "Show cost per good lead by industry for last quarter",
    "Compare Google Ads and LinkedIn Ads revenue",
    "Show monthly marketing spend versus revenue",
    "Which campaign generated the highest ROI?",
    "Show BOFU leads from the manufacturing industry",
    "Compare first-touch and last-touch attribution",
    "What happens if I invest ₹10 lakh more in LinkedIn Ads?",
  ];
  for (const prompt of prompts) {
    const r = await api
      .post("/api/v1/studio")
      .set("Authorization", cro)
      .send({ prompt })
      .expect(200);
    expect(r.body.rows.length).toBeGreaterThan(0);
  }
  await api
    .post("/api/v1/studio")
    .set("Authorization", await login("ops"))
    .send({ prompt: prompts[0] })
    .expect(403);
}, 20000);
test("spend and outcome preview, export and simulation history", async () => {
  const cro = await login("cro");
  for (const [kind, file] of [
    ["spend", "offline-spend.xlsx"],
    ["outcomes", "deal-outcomes.csv"],
  ]) {
    const r = await api
      .post("/api/v1/imports")
      .set("Authorization", cro)
      .field("kind", kind)
      .field("commit", "false")
      .attach("file", "sample-data/" + file)
      .expect(200);
    expect(r.body.invalid).toBe(0);
  }
  await api
    .get("/api/v1/export")
    .set("Authorization", cro)
    .expect("Content-Type", /spreadsheet/)
    .expect(200);
  const r = await api
    .post("/api/v1/crm/verify")
    .set("Authorization", cro)
    .send({})
    .expect(200);
  expect(r.body.mode).toBe("simulation");
});
