// Local seed upgrade only. Run before seeding an existing installation.
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import assert from "node:assert/strict";

const target = "Astar Technologies",
  password = process.env.DEMO_PASSWORD;
if (
  !password ||
  !password.includes("Astar") ||
  process.env.NODE_ENV === "production" ||
  !["localhost", "127.0.0.1", "[::1]"].includes(
    new URL(process.env.DATABASE_URL).hostname,
  )
)
  throw Error("Use the local Astar demo configuration only");
const db = new PrismaClient();
const digest = (s) => createHash("sha256").update(s).digest("hex");
async function snapshot(tx, org) {
  const result = {};
  for (const table of ["lead", "campaign", "deal", "touch", "spend", "event"]) {
    const rows = await tx[table].findMany({ where: { org } });
    const body = rows
      .map((row) => JSON.stringify({ ...row, org: undefined }))
      .sort();
    result[table] = { count: rows.length, hash: digest(JSON.stringify(body)) };
  }
  return result;
}
try {
  await db.$transaction(
    async (tx) => {
      const owner = await tx.actor.findUniqueOrThrow({ where: { id: "rep8" } });
      const org = owner.org;
      if (org === target) {
        console.log("Astar already migrated. No writes.");
        return;
      }
      const mira = await tx.actor.findUniqueOrThrow({ where: { id: "rep0" } });
      const domain = mira.email?.split("@")[1];
      assert.equal(owner.role, "CRO");
      assert.equal(mira.org, org);
      const brand = org.split(" ")[0];
      assert.equal(org, brand + " Technologies");
      assert.equal(domain, brand.toLowerCase() + ".test");
      assert.equal(mira.email, "mira@" + domain);
      assert.equal(
        await tx.org.count({ where: { id: target } }),
        0,
        "Destination tenant exists",
      );
      const before = await snapshot(tx, org);
      const actors = await tx.actor.findMany({ where: { org } });
      const versions = await tx.version.findMany({ where: { org } });
      const oldPassword = password.replace("Astar", brand);
      // The schema uses ON UPDATE CASCADE for tenant and composite relations.
      await tx.org.update({ where: { id: org }, data: { id: target } });
      for (const actor of actors) {
        const match = /^rep([0-9])$/.exec(actor.id);
        if (!match) continue;
        const index = Number(match[1]);
        if (index >= 5 && index <= 7) {
          assert.equal(actor.role, "Agent");
          assert.equal(
            actor.hash,
            digest(oldPassword + "-" + index),
            "Custom agent credential detected",
          );
          await tx.actor.update({
            where: { id: actor.id },
            data: { hash: digest(password + "-" + index) },
          });
        } else if (actor.email?.endsWith("@" + domain)) {
          const email = actor.email.split("@")[0] + "@astar.test";
          const demo = await bcrypt.compare(oldPassword, actor.hash);
          await tx.actor.update({
            where: { id: actor.id },
            data: {
              email,
              ...(demo ? { hash: await bcrypt.hash(password, 10) } : {}),
            },
          });
        }
      }
      if (!owner.email?.endsWith("@" + domain)) {
        await tx.actor.create({
          data: {
            org: target,
            email: "cro@astar.test",
            role: "CRO",
            name: "CRO",
            hash: await bcrypt.hash(password, 10),
            scopes: [],
          },
        });
        const saved = await tx.actor.findUniqueOrThrow({
          where: { id: owner.id },
        });
        assert.equal(saved.hash, owner.hash);
        assert.equal(saved.email, owner.email);
      }
      for (const v of versions) {
        const report = v.report
          .replaceAll(brand, "Astar")
          .replaceAll(domain, "astar.test");
        if (report !== v.report)
          await tx.version.update({ where: { id: v.id }, data: { report } });
      }
      assert.deepEqual(await snapshot(tx, target), before);
      assert.equal(
        await tx.version.count({ where: { org: target } }),
        versions.length,
      );
      assert.equal(
        await tx.actor.count({
          where: {
            org: target,
            email: {
              in: ["cro@astar.test", "ops@astar.test", "mira@astar.test"],
            },
          },
        }),
        3,
      );
      console.log(
        "Verified before commit",
        Object.fromEntries(
          Object.entries(before).map(([name, v]) => [name, v.count]),
        ),
      );
    },
    { isolationLevel: "Serializable", timeout: 60000 },
  );
  console.log("Local organization update complete");
} finally {
  await db.$disconnect();
}
