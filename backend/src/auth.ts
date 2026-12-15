import { db, event } from "./core.js";
import type { Actor } from "@prisma/client";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { createHash } from "node:crypto";
import { z } from "zod";
import { Router, type RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
export const env = z
  .object({
    DATABASE_URL: z.string().url(),
    JWT_SECRET: z.string().min(32),
    AGENT_TOKEN_SECRET: z.string().min(32),
    JWT_EXPIRY: z
      .string()
      .regex(/^\d+[hm]$/)
      .default("1h"),
    PORT: z.coerce.number().default(4100),
    FRONTEND_URL: z.string().url(),
    CRM_MODE: z.enum(["simulation", "live"]),
    HUBSPOT_ACCESS_TOKEN: z.string().optional(),
    LLM_API_KEY: z.string().optional(),
    LLM_BASE_URL: z.string().url().optional(),
    LLM_MODEL: z.string().optional(),
  })
  .refine(
    (v) =>
      (!v.LLM_API_KEY || (v.LLM_BASE_URL && v.LLM_MODEL)) &&
      v.JWT_SECRET !== v.AGENT_TOKEN_SECRET &&
      (v.CRM_MODE !== "live" ||
        (v.HUBSPOT_ACCESS_TOKEN && process.env.HUBSPOT_ORG)),
  )
  .parse(process.env);
export const digest = (key: string) =>
  createHash("sha256").update(key).digest("hex");
export const auth = Router({ caseSensitive: true, strict: true });
export class Failure extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const valid = (a: Actor | null) =>
  a && !a.revoked && (!a.expires || a.expires > new Date());
const secret = (bot: boolean) =>
  bot ? env.AGENT_TOKEN_SECRET : env.JWT_SECRET;
auth.post(
  ["/login", "/agents/auth/token"],
  rateLimit({ limit: 25, windowMs: 60000 }),
  async (req, res) => {
    const bot = req.path === "/agents/auth/token";
    const a = await db.actor.findUnique({
      where: bot
        ? { hash: digest(z.string().min(8).parse(req.body?.key)) }
        : { email: z.string().email().parse(req.body?.email) },
    });
    if (
      !a ||
      !valid(a) ||
      bot !== (a.role === "Agent") ||
      (!bot &&
        !(await bcrypt.compare(z.string().parse(req.body?.password), a.hash)))
    )
      throw new Failure(401, "Invalid credentials");
    const token = jwt.sign(
      { sub: a.id, credential: digest(a.hash) },
      secret(bot),
      {
        audience: bot ? "agent" : "human",
        expiresIn: bot ? 900 : (env.JWT_EXPIRY as jwt.SignOptions["expiresIn"]),
      },
    );
    await event(a.org, a.id, "Login", {});
    res.json({
      token,
      role: a.role,
      name: a.name,
      org: a.org,
      scopes: bot ? a.scopes : [],
    });
  },
);
export const guard =
  (roles: string, scope?: string): RequestHandler =>
  async (req, res, next) => {
    const bot = req.path.startsWith("/agent/");
    let sub, credential;
    try {
      const claims = jwt.verify(
        req.headers.authorization?.match(/^Bearer (.+)$/)?.[1] || "",
        secret(bot),
        { algorithms: ["HS256"], audience: bot ? "agent" : "human" },
      );
      if (typeof claims === "string") throw Error();
      sub = claims.sub;
      credential = claims.credential;
    } catch {
      throw new Failure(401, "Sign in required");
    }
    const a = await db.actor.findUnique({
      where: { id: z.string().parse(sub) },
    });
    if (
      !a ||
      !valid(a) ||
      digest(a.hash) !== credential ||
      bot !== (a.role === "Agent")
    )
      throw new Failure(401, "Expired or revoked");
    const ok = bot
      ? scope === "identity" || (scope && a.scopes.includes(scope))
      : roles.split(" ").includes(a.role);
    if (bot || !ok || req.method !== "GET")
      await event(
        a.org,
        a.id,
        (ok ? "Requested " : "Denied ") +
          req.method +
          " " +
          (Array.isArray(req.route.path)
            ? req.route.path.find(
                (p: string) =>
                  p.startsWith("/agent/") === bot &&
                  (p.includes(":") || p === req.path),
              ) || "request"
            : req.route.path
          ).slice(0, 150),
        {},
      );
    if (!ok) throw new Failure(403, "Permission denied");
    res.locals.actor = a;
    next();
  };
