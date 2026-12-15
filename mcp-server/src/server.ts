import "dotenv/config";
import { bridge } from "./app.js";
import { z } from "zod";
bridge(z.string().url().parse(process.env.API_URL)).listen(
  z.coerce.number().int().min(1).max(65535).parse(process.env.MCP_PORT),
  process.env.BIND_HOST || "127.0.0.1",
);
