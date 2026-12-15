# LeadMaxx
[Final technical audit](docs/final-assessment-audit.md) · [MCP evidence](docs/mcp-verification.md) · [Screenshots](docs/screenshots/) · [Release runbook](docs/deployment.md)

A CRO workspace for tracing demand generation spend to pipeline and revenue at **Astar Technologies**, a fictional Indian B2B IT services business. All contacts, campaigns, meetings and deals are synthetic. No deployment or video exists. Public dashboard, API and MCP URLs are pending authorization.

## Start locally
From the repository root on this Mac run
```sh
sh scripts/local.sh
```
The helper uses local dependencies, bundled Node when needed, a persistent development Postgres cluster in .local/pg on port 55432, Prisma, Express, MCP and Vite. Use the default database URL for this helper. Wait for Vite, then visit http://localhost:5173. Stop with Ctrl+C.

For a clean checkout use Node 24 and npm 11. With Docker available run
```sh
node scripts/init.mjs
docker compose up --build
```
Skip init when .env exists. It creates local signing secrets and sets a demonstration password. Alternatively use your own empty PostgreSQL database. Edit DATABASE_URL before running these root commands.
```sh
npm ci
npm run generate
npm run db
npm run seed
npm run api
# separate terminals
npm run mcp
npm run dev
```
Seed skips an existing Astar organization. Baseline is 1,000 leads, 1,334 touches, 30 campaigns, 360 spend entries, 200 deals, five human sellers and three agents. Tests and imports change counts. See [sample data](sample-data/README.md).

## Local demo only
For the local Astar Technologies demo, use the generated `DEMO_PASSWORD` from your local `.env` with cro@astar.test, ops@astar.test or mira@astar.test. A separate personalized CRO account, if present, retains its own login. Seeding preserves existing accounts. Other sellers use their first names at astar.test. Agent keys are the initial demo password followed by -5 for analytics and -6 for sales operations. The Echo AI key uses the suffix -7. Keys expire 30 days after original seeding. The migration preserves expiry and revocation. Never use these identities on a public network.

The executive overview combines KPI cards, first/last/linear attribution, campaign and industry comparisons and financial insights. Open a lead for scoring and touch history. Sources supports confirmed CSV and Excel imports. The CRO can model spend, allocate budget, review team results, simulate CRM sync, manage agents and learn from outcomes.

Try these Prompt studio questions
- Show cost per good lead by industry for last quarter.
- Compare Google Ads and LinkedIn Ads revenue.
- Show monthly marketing spend versus revenue.
- Which campaign generated the highest ROI?
- Show BOFU leads from the manufacturing industry.
- Compare first-touch and last-touch attribution.
- What happens if I invest ₹10 lakh more in LinkedIn Ads?

Last quarter means the completed quarter before the latest spend quarter. The offline interpreter supports these templates. Only allowlisted operations run.

### Existing local data
To upgrade an earlier local demo, replace the old company name in your existing private DEMO_PASSWORD with Astar, retaining its other characters. Set DB_PASSWORD to the password component of your existing local DATABASE_URL for Compose. Before running the seed, execute `node scripts/rename-demo.mjs` from the root. This script checks seeded identities, migrates the organization and local demo credentials, verifies the business records in the transaction and preserves a customized CRO identity. Repeat runs on Astar do nothing. Fresh installations use the seed directly.

## Agent quick start
```sh
BASE=http://localhost:4100/api/v1
export LEADMAXX_TOKEN=$(node --env-file=.env -pe 'JSON.stringify({key:process.env.DEMO_PASSWORD+"-5"})' | curl -fsS "$BASE/agents/auth/token" -H 'Content-Type: application/json' --data-binary @- | node -pe 'JSON.parse(require("fs").readFileSync(0,"utf8")).token')
curl -fsS "$BASE/agent/leads?page=1" -H "Authorization: Bearer $LEADMAXX_TOKEN"
curl -fsS "$BASE/agent/insights" -H "Authorization: Bearer $LEADMAXX_TOKEN"
```
Use the matching client configuration in [mcp.json](mcp-server/mcp.json). Connect via Streamable HTTP to http://localhost:4101/mcp with the Authorization Bearer header. See [Inspector instructions](docs/mcp-setup.md) and [agent API](docs/api-reference.md).

## Configuration and architecture
React, TypeScript, Vite, Tailwind, a local shadcn-style button, Recharts, React Router, Query, React Hook Form and Zod call an Express 5 API. Prisma stores events and outcomes in PostgreSQL. ExcelJS and csv-parse handle tabular files. The official MCP SDK connects agents to shared routes. See [architecture](docs/architecture.md), [permissions](docs/auth-rbac.md) and [calculations](docs/attribution-scoring.md).

.env.example lists DATABASE_URL, JWT_SECRET and AGENT_TOKEN_SECRET (different, at least 32 characters), JWT_EXPIRY, API_URL, FRONTEND_URL, PORT, MCP_PORT, DEMO_PASSWORD, CRM_MODE, HUBSPOT_ORG and HUBSPOT_ACCESS_TOKEN. Set LLM_API_KEY, LLM_BASE_URL and LLM_MODEL together for provider mode. Otherwise keep optional keys empty. Marketing inputs are sample files only.

## Verification and release
Run npm run check, npm run lint, npm test, npm run build and npm run e2e with a local PostgreSQL database and free QA ports 4410 and 5517. Tests create their own schemas. npm run auditqa runs both suites. Use Chrome locally. See [testing](docs/testing.md), [limitations](docs/limitations.md), [deployment](docs/deployment.md), [assessment checklist](docs/assessment-checklist.md), [demo](docs/demo-script.md) and [CRM acceptance](docs/crm-integration.md). No external services are required for offline evaluation.

The local helper uses installed Node or the bundled runtime on the development Mac. For standalone npm and curl examples in this workspace use the following shell setup if Node is absent from PATH.

```sh
export PATH="$PWD/.local:$PWD/node_modules/.bin:$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:$PATH"
```
