# Verification record · 15 December 2026
On Apple Silicon with Node 24.22.3, npm 11.6.2, Vitest 4.1.12, system Chrome and local embedded PostgreSQL, the final combined run passed **24 source tests across eight suites and five Playwright journeys**. Strict TypeScript, ESLint (zero warnings), Prisma deploy and seed, Vite production build and Node static checks passed. The frontend chunk is about 917 kB before compression. Vite also reports dependency directives and annotations. Docker and hosted CI remain untested.

Run from the root with Node and npm on PATH, dependencies installed, Prisma generated, .env initialized and local Postgres running. The isolated API uses 4410 and the browser uses 5517. The normal demo can keep running.
```sh
npm run check
npm run lint
npm run build
npm run auditqa
node scripts/static-check.mjs
npm audit --omit=dev
npm audit
```
To refresh the evidence files, use `WRITE_EVIDENCE=1 npm run auditqa`. This replaces the QA screenshots, MCP report and baseline learned guidance. The standard run leaves those files untouched. The API and browser runs each create a unique qa_ schema on the local database, with their own credentials, seed, simulation mode and skill output. These schemas are retained for reproducibility and consume disk. Review and remove only disposable QA schemas when no longer required. Never point testing at a customer's database. Chrome is used locally and Playwright Chromium in CI.

The initial rerun found Vitest collecting dist copies of older suites. Source inclusion is now explicit. Other failures caught a missing icon and shared deal IDs between learning and file-import fixtures. Both were corrected before the final run. Browser tests observe console errors, uncaught page errors, failed requests and HTTP status errors in the three role journeys. One deliberate 422 tests unsupported input. Navigation cancellations are excluded. See [audit matrix](final-assessment-audit.md) and [MCP results](mcp-verification.md).
