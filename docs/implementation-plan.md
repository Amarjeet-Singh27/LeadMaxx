# LeadMaxx delivery plan
The workspace was empty. The pasted specification governs provisionally pending the PDF. Use this directory as the monorepo root.
1. Establish npm workspaces, strict TypeScript and PostgreSQL. Model tenant → actors, campaigns, leads and events. Use composite tenant identities, integer INR, immutable source fingerprints and UTC dates. Migrate and seed deterministically. Validate counts and chronology.
2. Protect /api/v1 with separate JWT audiences, hashed credentials and database permission checks. Use JSON except multipart previews and file downloads. Restrict reps by owner. Validate imports again on commit. Test replay and denial.
3. Build Vite SPA with session login, permission-aware navigation, query cache, lead details and source operations. Build and exercise with Playwright.
4. Aggregate eligible touches in one service shared by overview, reports and constrained prompts. Prove conservation with fixtures. Add recovery cohorts, configurable scoring, saturation and integer budget allocation. Check boundary conditions.
5. Add CRM adapter, activity, scoped agent routes and stateless MCP bridge. Exercise with SDK client. Version outcome adjustments and export reusable guidance.
6. Verify migrations, seed, type checks, lint, tests, build and browser journeys. Record failures and external dependencies explicitly.
7. Package Compose, CI, source fixtures, architecture, runbooks and recording plan. No external release.
