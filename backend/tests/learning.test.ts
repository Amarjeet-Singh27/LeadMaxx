import { test, expect } from "vitest";
import { defaults, leadsFor } from "../src/core.js";
import { learn, update } from "../src/learning.js";
test("bounded statistical learning and persisted scores", async () => {
  const org = "Astar Technologies";
  expect(() => learn([], defaults)).toThrow();
  const v = await update(org, {});
  expect((await leadsFor(org))[0].reasons).toMatchObject({ version: v.id });
  expect(v.report).toContain("Won minus lost");
  if (process.env.WRITE_EVIDENCE === "1")
    await writeFile("docs/skill.md", v.report + "\n");
}, 60000);
import { db } from "../src/core.js";
import request from "supertest";
import { app } from "../src/app.js";
import { readFile, writeFile } from "node:fs/promises";
test("controlled outcomes change relative allocation and rollback restores prior scores and budget", async () => {
  const api = request(app),
    org = "Astar Technologies";
  const token =
    "Bearer " +
    (
      await api
        .post("/api/v1/login")
        .send({ email: "cro@astar.test", password: process.env.DEMO_PASSWORD })
    ).body.token;
  const post = (path: string, body: object) =>
    api
      .post("/api/v1/" + path)
      .set("Authorization", token)
      .send(body);
  const history = async () =>
    (await api.get("/api/v1/learning").set("Authorization", token)).body;
  const prior = (await history())[0];
  const controlled = await db.deal.findMany({
    where: { org, state: "Open" },
    orderBy: { id: "asc" },
  });
  await db.deal.createMany({
    data: controlled.map((d) => ({ ...d, id: "control-" + d.id })),
  });
  const csv = [
    "deal,state,date",
    ...controlled.map((d, i) =>
      ["control-" + d.id, i % 2 ? "Lost" : "Won", "2026-03-10"].join(","),
    ),
  ].join("\n");
  const imported = await api
    .post("/api/v1/imports")
    .set("Authorization", token)
    .field("kind", "outcomes")
    .field("commit", "true")
    .attach("file", Buffer.from(csv), "controlled.csv")
    .expect(200);
  expect(imported.body.invalid).toBe(0);
  expect(imported.body.count).toBeGreaterThan(0);
  const budget = async () =>
    (await post("budget", { budget: 3000000 })).body.rows.map(
      (c: { amount: number }) => c.amount,
    );
  const scores = () =>
    db.lead.findMany({
      where: { org },
      select: { id: true, score: true },
      orderBy: { id: "asc" },
    });
  const original = await scores(),
    before = await budget();
  const v = (await post("learning", {}).expect(200)).body;
  expect(v.settings.weights).not.toEqual(prior.settings.weights);
  expect(
    Math.max(
      ...v.settings.weights.map((w: number, i: number) =>
        Math.abs(w - prior.settings.weights[i]),
      ),
    ),
  ).toBe(2);
  expect((await history())[0].id).toBe(v.id);
  expect(await budget()).not.toEqual(before);
  expect(await readFile(process.env.SKILL_FILE!, "utf8")).toBe(v.report);
  await post("learning", {}).expect(422);
  await post("learning", { rollback: prior.id }).expect(200);
  expect((await history())[0].settings).toEqual(prior.settings);
  expect(await scores()).toEqual(original);
  expect(await budget()).toEqual(before);
}, 30000);
