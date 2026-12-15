import { test, expect } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { db } from "../src/core.js";
import { randomUUID } from "node:crypto";
const api = request(app);
test("cross-tenant access, invalid keys, scoped write and immediate revocation", async () => {
  const org = randomUUID();
  const cro = (
    await api
      .post("/api/v1/login")
      .send({ email: "cro@astar.test", password: process.env.DEMO_PASSWORD })
      .expect(200)
  ).body.token;
  const reg = await api
    .post("/api/v1/agents")
    .set("Authorization", "Bearer " + cro)
    .send({ name: org, days: 2, scopes: ["leads:read"] })
    .expect(201);
  const actor = await db.actor.findFirstOrThrow({ where: { name: org } });
  expect(actor.hash).not.toBe(reg.body.key);
  await api
    .post("/api/v1/agents/auth/token")
    .send({ key: "bad-key-unknown" })
    .expect(401);
  const token =
    "Bearer " +
    (await api.post("/api/v1/agents/auth/token").send(reg.body).expect(200))
      .body.token;
  await db.org.create({ data: { id: org } });
  try {
    const row = await db.lead.create({
      data: {
        org,
        email: "test@tenant.example",
        name: "Private",
        title: "",
        industry: "",
        at: new Date(),
        company: "Test",
        profile: "Test",
      },
    });
    await api
      .get("/api/v1/agent/leads/" + row.id)
      .set("Authorization", token)
      .expect(404);
    await api
      .get("/api/v1/agent/insights")
      .set("Authorization", token)
      .expect(403);
    await api
      .post("/api/v1/agent/daily-update")
      .set("Authorization", token)
      .send({ meetings: 5, note: "test" })
      .expect(403);
    await api
      .delete("/api/v1/agents/" + actor.id)
      .set("Authorization", "Bearer " + cro)
      .expect(200);
    await api
      .get("/api/v1/agent/leads")
      .set("Authorization", token)
      .expect(401);
  } finally {
    await db.lead.deleteMany({ where: { org } });
    await db.org.delete({ where: { id: org } });
  }
});
test("password change invalidates previously issued sessions", async () => {
  const { hash } = await import("bcryptjs");
  const org = "Astar Technologies",
    email = "session@qa.test",
    password = randomUUID();
  const a = await db.actor.create({
    data: {
      org,
      role: "Rep",
      email,
      name: "Session test",
      hash: await hash(password, 10),
      scopes: [],
    },
  });
  const response = await api
    .post("/api/v1/login")
    .send({ email, password })
    .expect(200);
  const token = "Bearer " + response.body.token;
  await api.get("/api/v1/leads").set("Authorization", token).expect(200);
  await db.actor.update({
    where: { id: a.id },
    data: { hash: await hash(randomUUID(), 10) },
  });
  await api.get("/api/v1/leads").set("Authorization", token).expect(401);
});
