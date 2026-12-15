import express, { Router, type ErrorRequestHandler } from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import multer from "multer";
import Excel from "exceljs";
import { z } from "zod";
import { readFile } from "node:fs/promises";
import { auth, guard, Failure, env } from "./auth.js";
import { db, channels, include, event, directory } from "./core.js";
import { clean, fileRows, ingest } from "./imports.js";
import { reports } from "./reports.js";
import { actions } from "./actions.js";
export const app = express();
app.enable("case sensitive routing");
app.disable("x-powered-by");
if (process.env.TRUST_PROXY === "1") app.set("trust proxy", 1);
const api = Router({ caseSensitive: true, strict: true }),
  admin = "CRO Ops",
  everyone = admin + " Rep";
app.use(
  helmet(),
  cors({ origin: env.FRONTEND_URL }),
  rateLimit({ limit: 300, windowMs: 60000 }),
  express.json({ limit: "32kb" }),
);
app.get("/health", async (_, res) => {
  await db.org.count();
  res.json({ ok: true });
});
app.use(
  "/api/v1",
  (_, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  },
  api,
);
api.use(auth);
api.get("/campaigns", guard(admin), async (_, res) =>
  res.json(
    await db.campaign.findMany({
      where: { org: res.locals.actor.org },
      orderBy: { name: "asc" },
    }),
  ),
);
api.post("/campaigns", guard(admin), async (req, res) => {
  const org = res.locals.actor.org;
  const data = z
    .object({
      name: z.string().trim().min(2).max(100),
      channel: z.enum(channels),
      stage: z.enum(["TOFU", "MOFU", "BOFU"]),
      kind: z.enum(["ATL", "BTL", "TTL"]),
    })
    .parse(req.body);
  const previous = await db.campaign.findUnique({
    where: { org_name: { org, name: data.name } },
  });
  if (previous && previous.channel !== data.channel)
    throw new Failure(
      409,
      "A campaign cannot change source. Retag it with the original channel.",
    );
  res.json(
    await db.campaign.upsert({
      where: { org_name: { org, name: data.name } },
      create: { org, ...data },
      update: { stage: data.stage, kind: data.kind },
    }),
  );
});
api.get("/owners", guard(admin), async (_, res) =>
  res.json(
    await db.actor.findMany({
      where: {
        org: res.locals.actor.org,
        role: { in: ["Rep", "Agent"] },
        revoked: false,
      },
      select: { id: true, name: true },
    }),
  ),
);
api.get(
  ["/leads", "/agent/leads", "/agent/scores", "/export"],
  (req, res, next) =>
    guard(
      req.path === "/export" ? admin : everyone,
      req.path === "/agent/scores" ? "scores:read" : "leads:read",
    )(req, res, next),
  async (req, res) => {
    const { org, id, role } = res.locals.actor;
    const q = z
      .object({
        search: z.string().max(100).default(""),
        page: z.coerce.number().int().min(1).max(100000).default(1),
        sort: z.enum(["score", "at", "name"]).default("score"),
        status: z.string().optional(),
        stage: z.string().optional(),
        channel: z.string().optional(),
        industry: z.string().optional(),
      })
      .parse(req.query);
    const where = {
      org,
      ownerId: role === "Rep" ? id : undefined,
      industry: q.industry,
      status: q.status,
      ...(q.channel || q.stage
        ? {
            touches: {
              some: { campaign: { channel: q.channel, stage: q.stage } },
            },
          }
        : {}),
      OR: ["email", "company", "name", "phone"].map((k) => ({
        [k]: { contains: q.search, mode: "insensitive" },
      })),
    };
    const exporting = req.path === "/export";
    const rows = await db.lead.findMany({
      where,
      include: { touches: include.touches, owner: include.owner },
      orderBy: [
        { [q.sort]: q.sort === "name" ? "asc" : "desc" },
        { id: "asc" },
      ],
      skip: exporting ? 0 : (q.page - 1) * 20,
      take: exporting ? undefined : 20,
    });
    if (exporting) {
      const book = new Excel.Workbook(),
        s = book.addWorksheet("Leads");
      s.addRow([
        "name",
        "email",
        "phone",
        "company",
        "industry",
        "title",
        "score",
        "status",
      ]);
      for (const l of rows)
        s.addRow(
          [
            l.name,
            l.email,
            l.phone || "",
            l.company,
            l.industry,
            l.title,
            String(l.score),
            l.status,
          ].map(clean),
        );
      res
        .attachment("leads.xlsx")
        .send(Buffer.from(await book.xlsx.writeBuffer()));
      return;
    }
    res.json({
      total: await db.lead.count({ where }),
      page: q.page,
      rows:
        req.path === "/agent/scores"
          ? rows.map(({ id, score, good, reasons }) => ({
              id,
              score,
              good,
              reasons,
            }))
          : rows,
    });
  },
);
api.get(
  ["/leads/:id", "/agent/leads/:id"],
  guard(everyone, "leads:read"),
  async (req, res) => {
    const a = res.locals.actor;
    const row = await db.lead.findFirst({
      where: {
        org: a.org,
        id: String(req.params.id),
        ownerId: a.role === "Rep" ? a.id : undefined,
      },
      include: { touches: include.touches, owner: include.owner },
    });
    if (!row) throw new Failure(404, "Lead unavailable");
    res.json({
      ...row,
      enrichment: directory.resolve(row, row.touches.length),
    });
  },
);
api.patch("/leads/:id", guard(everyone), async (req, res) => {
  const a = res.locals.actor;
  const data = z
    .object({
      ownerId: z.string().optional(),
      status: z
        .enum(["New", "Qualified", "Contacted", "Rejected", "Opportunity"])
        .optional(),
    })
    .strict()
    .parse(req.body);
  if (
    data.ownerId !== undefined &&
    (a.role === "Rep" ||
      !(await db.actor.count({
        where: {
          org: a.org,
          id: data.ownerId,
          role: { in: ["Rep", "Agent"] },
          revoked: false,
        },
      })))
  )
    throw new Failure(403, "Assignment denied");
  const result = await db.lead.updateMany({
    where: {
      org: a.org,
      id: String(req.params.id),
      ownerId: a.role === "Rep" ? a.id : undefined,
    },
    data,
  });
  if (!result.count) throw new Failure(404, "Unavailable");
  res.json(result);
});
const files = [
  "meta-campaigns.csv",
  "google-campaigns.csv",
  "linkedin-campaigns.csv",
  "website-leads.csv",
  "offline-events.xlsx",
  "offline-spend.xlsx",
  "sample-leads.xlsx",
  "duplicate-leads.csv",
  "invalid-leads.csv",
  "deal-outcomes.csv",
];
api.get("/samples/:name", guard(admin), (req, res) => {
  const name = String(req.params.name);
  if (!files.includes(name)) throw new Failure(404, "Unknown template");
  res.download(process.cwd() + "/sample-data/" + name);
});
api.post(
  "/imports",
  guard(admin),
  multer({ limits: { fileSize: 2000000, files: 1, fields: 5 } }).single("file"),
  async (req, res) => {
    const { org, id } = res.locals.actor;
    const { kind, source, commit } = z
      .object({
        kind: z.enum(["leads", "spend", "outcomes"]),
        source: z.enum(channels).optional(),
        commit: z.enum(["true", "false"]),
      })
      .parse(req.body);
    const name = source
      ? files[channels.indexOf(source)]
      : req.file?.originalname;
    if (!name) throw new Failure(400, "Choose a file");
    try {
      const rows = await fileRows(
        name,
        source ? await readFile("sample-data/" + name) : req.file!.buffer,
      );
      res.json(await ingest(org, id, rows, kind, commit === "true", source));
    } catch {
      await event(org, id, "Import error", { source: source || "Upload" });
      throw new Failure(
        422,
        "Check file format, headers and limits (500 rows)",
      );
    }
  },
);
api.get("/history", guard(admin), async (_, res) =>
  res.json(
    await db.event.findMany({
      where: { org: res.locals.actor.org, type: { startsWith: "Import" } },
      orderBy: { at: "desc" },
      take: 100,
    }),
  ),
);
api.use(reports, actions);
app.use((_, res) => res.status(404).json({ error: "Unknown route" }));
const errors: ErrorRequestHandler = (e, _, res, _next) => {
  const status =
    e instanceof Failure
      ? e.status
      : e instanceof z.ZodError ||
          e instanceof multer.MulterError ||
          [400, 413, 415].includes(e.status)
        ? 400
        : e.code === "P2002"
          ? 409
          : 500;
  res.status(status).json({
    error:
      e instanceof Failure
        ? e.message
        : e instanceof z.ZodError
          ? e.issues.map((i) => i.path.join(".") + " " + i.message).join(", ")
          : status === 400
            ? "Invalid input"
            : "Operation failed",
  });
};
app.use(errors);
