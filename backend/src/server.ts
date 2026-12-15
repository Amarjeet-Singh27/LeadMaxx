import { app } from "./app.js";
import { env } from "./auth.js";
app.listen(env.PORT, process.env.BIND_HOST || "127.0.0.1");
