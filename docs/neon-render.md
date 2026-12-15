# LeadMaxx API on Neon and Render

Use Neon Connect with the **production** branch, database **neondb** and role **neondb_owner**. Copy the pooled URL with pooling enabled and the direct URL with pooling disabled. Keep TLS enabled. Confirm the branch in the console, since the endpoint hostname alone does not establish the branch name.

Use the private project-root file `.env.neon` for provisioning. Leave the local `.env` alone. Put the pooled string in DATABASE_URL and the direct string in DIRECT_URL. Keep the ten SEED_CREDENTIAL_0 through SEED_CREDENTIAL_9 values in a password manager. Indices 0–4 belong to Mira, Dev, Anya, Kabir and Tara, 5–7 to Atlas, Nova and Echo, 8 to CRO and 9 to Ops. Agent keys expire after 30 days. The seed skips an existing organization and cannot rotate existing credentials.

Prisma 6 reads DATABASE_URL only. Inspect the target, public tables and _prisma_migrations first. For a clean database or matching migration history, use the direct connection as DATABASE_URL for the migration process only. Use the pooled URL for the app. Never run the local QA scripts against Neon.

## Render web service

Use the root render.yaml Blueprint after publishing the configuration, or configure a web service manually from the LeadMaxx main branch with Docker runtime, repository root context, backend/Dockerfile, free instance, automatic deploys off and health path /health. Run migrations separately before rollout. The service uses Render's PORT. Set NODE_ENV to production, BIND_HOST to 0.0.0.0, CRM_MODE to simulation and FRONTEND_URL to the exact HTTPS frontend origin without a trailing slash. Store the pooled DATABASE_URL as a secret and generate independent random JWT_SECRET and AGENT_TOKEN_SECRET values of at least 32 characters. Keep DIRECT_URL and all seed credentials off the web service. Do not upload the entire private file.

Check GET /health, POST /api/v1/login and authenticated GET /api/v1/leads and /api/v1/campaigns. A login creates an audit event. Keep tokens and response bodies private. The frontend and MCP server are separate services.
