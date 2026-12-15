# LeadMaxx final assessment audit
15 December 2026 · Local technical review

**Original PDF comparison — BLOCKED.** No LeadMaxx Assessment Brief.pdf was found by filename search of the workspace, accessible home files, Downloads, Documents, Desktop, attachments or Spotlight. Only the pasted specification and this audit request were available. The rows below are the available requirements, not quotations or a certification of the missing rubric. Reconcile every row with the actual PDF before signing off.

PASS means the stated behavior was independently exercised. PARTIAL marks remaining functionality or incomplete verification. SIMULATED identifies local stand-ins. BLOCKED requires an unavailable resource. FAIL marks a missing deliverable. API paths below have the prefix /api/v1 unless noted. Backend files are in backend/src and views in frontend/src. Test references are backend/tests/*.test.ts unless qualified. Browser means frontend/tests/audit.spec.ts or workflow.spec.ts. The [test record](testing.md) describes isolated runs.

|Requirement|Implementation|API and page|Evidence and actual result|Status|Gap or required action|
|---|---|---|---|---|---|
|Original assessment and submission rules|docs/assessment-checklist.md|All|Search found no PDF|BLOCKED|Obtain PDF and reconcile|
|Existing architecture and reproducible data|backend/prisma/schema.prisma, migrations/001_init/migration.sql, seed.ts|Overview|Fresh deploy and seed produced 1,000 leads, 200 deals. finance-api checked 1,334 touches and chronology|PASS|Keep demo separate|
|Keys, indexes, tenancy, money|backend/prisma/schema.prisma, analytics.ts|Attribution|Inspected generated SQL. finance-api forced FK and unique violations, compared stored integer INR with API|PASS|No fractional rupees supported|
|Sign-in, logout and authorized pages|auth.ts, main.tsx|POST login, all roles|Browser signed in and out as CRO, Ops and Rep. access verified stale JWT rejection after password change|PASS|Sign in again after update|
|Human role boundaries|app.ts, reports.ts, actions.ts|leads, export, team, studio, agents, attribution|audit, core and access rejected missing credentials, wrong role, other rep lead, tenant mismatch, invalid password and expired token|PASS|No formal penetration-test certification|
|Five source types|app.ts, imports.ts, sample-data, leads.tsx|POST imports, GET history, Connections & imports|audit committed all five sample sources and confirmed replay. Browser ran sample sync|SIMULATED|Local files, no ad account integration|
|Lead identities, deduplication and ownership|imports.ts, app.ts, leads.tsx|leads, leads/{id}, owners|audit verified duplicate file count stability and two distinct touches. Browser searched, filtered, sorted, paginated, assigned and edited status|PASS|Conflicts require review|
|CSV, Excel and spend|imports.ts, app.ts, leads.tsx|imports, export, samples/{name}|core and audit exercised previews, valid/invalid rows, missing headers, invalid types, empty/oversize, repeated spend (+₹75,000 once), formula escaping and export. Browser downloaded files|PASS|Further archive hardening before public uploads|
|Funnel and channel tags|app.ts, analytics.ts, leads.tsx|campaigns, Campaigns|Browser saved and listed QA roadshow, overview rendered stages|PARTIAL|Retag historical campaigns manually in acceptance|
|Spend, leads, CPL, quality, revenue, conversion, ROAS, ROI|analytics.ts, report.tsx|attribution, Executive overview|finance-api validated every value below via HTTP; browser rendered chart, dates and model changes|PASS|CAC requires customer identity|
|First, last, linear and breakdowns|analytics.ts|attribution, Executive overview|analytics and finance-api checked exact remainder, weights and revenue sums across channels, stages, campaigns, months and industries|PASS|Industry spend is apportioned|
|Ranked financial insights|analytics.ts, report.tsx|attribution, agent/insights, Insights|Browser rendered insights, MCP and REST results matched. Observed gaps and conversion rules inspected|PARTIAL|No longitudinal efficiency or opportunity model|
|Prompt studio|reports.ts, report.tsx|POST studio|core, audit and browser ran seven templates, changed industry, two channels and dates, rejected malformed, ambiguous, privileged and injection requests|PASS|Bounded offline vocabulary|
|External LLM|reports.ts|POST studio|No key present. No provider call made|BLOCKED|Supply LLM_API_KEY, LLM_BASE_URL, LLM_MODEL and check grounding|
|Lead score|core.ts, learning.ts, leads.tsx|leads/{id}, learning, Lead details|audit and core checked missing evidence, threshold equality, maximum, factors, model version and local profile. Browser opened history and reasons|PASS|Weights are statistical rules|
|Contact enrichment|core.ts directory, imports.ts|leads/{id}, Lead details|audit checked domain, touch count, industry and synthetic provenance|PARTIAL|Only uploaded/seeded fields and derivations, no third-party research|
|Revenue payback|analytics.ts, report.tsx|attribution, Spend payback|finance-api checked unrecovered January and recovery on day 31; Browser displayed heatmap|PASS|Revenue excludes margins|
|Investment forecast|planner.ts, report.tsx|planner, agent/what-if, Investment planner|finance-api tested ₹1, ₹300, ₹600, ₹1 billion, zero, negative, fractional and over-limit cases; analytics checked monotonicity and diminishing increments|PASS|Eventual revenue is an estimate|
|Budget|planner.ts, report.tsx|budget, agent/budget-recommendations, Budget allocation|Exact and infeasible constraints tested. learning verified allocation changes and restoration|PASS|Bounds shared across channels, cycle approximates recovery|
|CRM simulation|crm.ts, action.tsx|crm, crm/verify, crm/push, crm/pull|crm and browser linked, repeated, rejected unqualified, pulled won and lost, replayed with zero changes|SIMULATED|No external records|
|Live HubSpot|crm.ts|CRM integration|Missing token. Stubbed 429 then 401 exercised backoff and rejection only|BLOCKED|Follow crm-integration.md with authorized INR portal|
|Human and AI scoreboard|actions.ts, action.tsx|team, agent/daily-update, Sales team|Browser confirmed AI and rep-only views. MCP and REST recorded activity|PASS|Costs and historical meetings are seeded|
|Agent identity and authorization|auth.ts, actions.ts|agents, agents/auth/token, agent/*, Agents & MCP|access and audit checked hash storage, expired credential, invalid key, cross-tenant, denied writes, revocation and stale tokens. Browser registered and revoked|PASS|Rotate before release|
|Agent JSON and reference|app.ts, reports.ts, actions.ts, docs/openapi.json|agent/*, Agents & MCP|bridge and access exercised authenticated reads and writes. OpenAPI parsed|PARTIAL|Response schema examples are broad; explorer is documentation|
|MCP protocol and tools|mcp-server/src/app.ts, server.ts, mcp.json|POST /mcp|mcp-server/tests/bridge.test.ts connected using SDK, enumerated and called all 10 tools, compared REST, rejected expired credentials, missing scope, invalid amount and missing ID|PASS|Local HTTP only. See mcp-verification.md|
|Learning and rollback|learning.ts, core.ts, action.tsx, docs/skill.md|learning, agent/skill, Learning & settings|learning captured prior version, imported 50 controlled outcomes, changed weights and allocation, verified skill and history, rejected repeated evidence, restored scores and budget. Insufficient sample rejected|PASS|No trained model or predictive lift claim|
|Responsive UI, feedback and error handling|main.tsx, ui.tsx, report.tsx, action.tsx, leads.tsx, style.css|All 14 navigation routes plus login and detail|Five browser journeys covered loading, empty search, unsupported prompt, mobile rep, successful changes, console and network checks|PASS|No full accessibility or device certification|
|Dependencies, secrets and Git history|package-lock.json, .gitignore, .dockerignore, scripts/static-check.mjs|Build and runtime|Zero lint warnings. Built assets, local logs, docs and test artifacts scanned for configured secrets. Five moderate entries remain. No .git repository exists|PARTIAL|Git history BLOCKED. Review dependency-review.md|
|Docker, CI and persistent hosting|Dockerfiles, docker-compose.yml, compose.release.yml, deploy/Caddyfile, .github/workflows/ci.yml|/health and /mcp|Local service probes succeeded. Both Compose files parsed and wiring checked. No Docker executable|BLOCKED|Build, restart, test persistence, TLS, CI and remote MCP on staging|
|Documentation and samples|README.md, docs/, sample-data/, scripts/demo-mcp.mjs|Demo and runbooks|Eight screenshots, ten sample files, architecture, schema, authentication and scoring docs present. Demo client ran on 4101|PASS|Compare with original PDF|
|Public URLs|docs/deployment.md|Dashboard, API and MCP|No external deployment authorized|BLOCKED|Obtain authorization, DNS, host and secure credentials|
|Video|docs/demo-script.md|Recording|No recorded file|FAIL|Candidate records and reviews the five-minute demonstration|

## Independent financial ledger
The HTTP fixture uses two leads, one good, ₹100 per channel, one ₹1,001 won deal touched first by Meta then Google, and one ₹750 open Google opportunity. January 1 spend is recovered February 1. The browser seed and the QA fixture are separate datasets.

|Calculation|Expected|API result|
|---|---|---|
|Spend, distinct, qualified|₹200, 2, 1|₹200, 2, 1|
|CPL and cost per good lead|₹100 and ₹200|₹100 and ₹200|
|Conversion, revenue, pipeline|50%, ₹1,001, ₹750|50%, ₹1,001, ₹750|
|ROAS and revenue ROI|5.005 rounded to 5.01, 400.5%|5.01, 400.5%|
|First Meta / Google|1,001 / 0|1,001 / 0|
|Last Meta / Google|0 / 1,001|0 / 1,001|
|Linear Meta / Google|501 / 500|501 / 500|
|January remaining, eventual payback|₹200, 31 days|₹200, 31 days|
|Meta incremental ₹300 over three months|3 ln(2) leads, 1.04 wins, ₹1,042, 247.33% ROI, 57 days|2.08 leads, 1.04 wins, ₹1,042, 247.33%, 57 days|
|Double the added spend|501 × 3 ln(3) rounds to ₹1,651|₹1,651. Second ₹300 adds only ₹609|
|₹1,000 with 50% floor and cap|₹500 each|₹500 each. ₹1,001 rejected as infeasible|

The fresh overview screenshot shows 1,000 leads. Isolated integration tests also import files and controlled outcomes before some SDK calls. The running local instance retained 1,008 leads, ₹10,225,700 spend, ₹36,767,000 won, ₹21,026,000 pipeline and 259.55% ROI. These were read through the actual MCP client separately from the fixture.

## Change record
- Authentication and API fixes in backend/src/auth.ts, app.ts, actions.ts, reports.ts and mcp-server/src/app.ts bind sessions to current credentials, enforce consistent routing, prevent response caching and return safer errors. In backend/src/crm.ts the live CRM adapter uses email upsert on later pushes and respects bounded retry delays.
- imports.ts rejects missing columns and conflicting outcomes. analytics.ts excludes future touches in lead counts. core.ts fixes false positives such as Actor matching CTO. learning.ts fingerprints outcome evidence and prevents repeated transfers. backend/prisma/seed.ts links initial version and supports separate release credentials.
- frontend/src, public/leadmaxx.svg, index.html and vite.config.ts fix mismatched touch display, stale login hints, missing icon, generic typing, navigation labels, proxy port selection and mobile layout. The original visual design remains.
- Tests, package manifests, lockfile, Playwright/Vitest configuration and scripts isolate QA, restrict test discovery, exercise protocol semantics and capture evidence. No prior Git history was available for a commit diff.

## Submission gates
- [x] Local build, migration, isolated seed, lint, role journeys and real SDK calls.
- [x] Sample files, screenshots, release configuration, demo commands and sanitized evidence.
- [ ] Obtain original PDF and reconcile submission rules.
- [ ] Run Docker and remote staging acceptance, review upload dependencies and rotate credentials.
- [ ] Verify required live integrations with approved credentials.
- [ ] Record the demonstration, review for secrets and obtain authorization for publication.
