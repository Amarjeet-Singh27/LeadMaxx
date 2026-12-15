# LeadMaxx release runbook
No infrastructure was purchased, DNS changed, containers run or site published. Both Compose definitions were parsed locally. The deployment target is an isolated evaluation instance on one Linux VM with Docker Compose v2, Node 24, a DNS hostname and persistent disk. This minimizes service count and has a single point of failure. Take encrypted backups outside the VM and rehearse a restore. Do not use personal credentials or real client records.

## Local container rehearsal
From a clean checkout run node scripts/init.mjs once, then docker compose config --quiet and docker compose up --build. Stop native services first if they use 4100, 4101 or 5173. Check docker compose ps, the dashboard on 5173 and both /health endpoints. Verify a campaign survives docker compose down followed by docker compose up -d. Do not pass -v. The local stack is loopback only and generates credentials at first setup.

## Private Astar evaluator credentials
Before deployment, generate separate credentials offline with `node scripts/deployment-env.mjs --evaluator`. The file .env.evaluator is owner-readable only, excluded from Git, Docker and the submission archive. The script refuses to overwrite it. Index 0 is mira@astar.test, 1–4 are Dev, Anya, Kabir and Tara, 5–7 are Atlas AI, Nova AI and Echo AI, 8 is cro@astar.test and 9 is ops@astar.test.

To use a pre-generated set for a new authorized instance, provision the private file separately through a secure channel on the host. Substitute `node scripts/deployment-env.mjs "$DOMAIN" --use-evaluator` for the generator below. This creates .env.deploy with those ten values and fresh infrastructure secrets. Without that flag the generator makes a new independent set. Avoid sharing either file in the source archive.

## Authorized staging
1. Obtain approval for the host, spending, DNS and access controls. Point a hostname at the machine. Allow inbound 80 and 443 for Caddy and restrict management access. Transfer only source files, Dockerfiles, lockfile, docs, samples and configuration templates. Exclude .local, node_modules, .env files, builds and logs. Never copy the local database.
2. In the project root on the host set DOMAIN to the authorized DNS name. The generator creates a new private .env.deploy and will not overwrite an existing file. Keep it in a password manager. Each seed identity has its own random value. Credentials 0–4 correspond to the five reps in seed order, 5–7 to agent keys, 8 to cro@astar.test and 9 to ops@astar.test. The default release uses simulation and the deterministic interpreter.
```sh
node scripts/deployment-env.mjs "$DOMAIN"
docker compose --env-file .env.deploy -f compose.release.yml config --quiet
docker compose --env-file .env.deploy -f compose.release.yml up -d --build
docker compose --env-file .env.deploy -f compose.release.yml ps -a
curl -fsS "https://$DOMAIN/health"
curl -s -o /dev/null -w '%{http_code}\n' "https://$DOMAIN/api/v1/leads"
curl -s -X POST -o /dev/null -w '%{http_code}\n' "https://$DOMAIN/mcp"
```
3. Expect prepare to exit 0 after Prisma migrations and first-run synthetic seeding. The database uses a named volume. Only Caddy publishes ports. It routes /api/* and /health to the backend, /mcp to the bridge and other requests to the SPA. CORS and MCP origin are the HTTPS hostname. Keep the API behind exactly one trusted proxy. The two unauthenticated probes must return 401. Check TLS, all health checks and sign-in. Use the demo procedure against the HTTPS origin with the deployment keys. Never use the local example keys. Verify persistence through a controlled restart and check backups.
4. Before public sharing, resolve remaining acceptance items, test with the authorized remote client, and restrict access to evaluators. Model history persists in PostgreSQL. The markdown export inside a container is ephemeral. Copy it before redeploying if needed. Recreating the env file does not rotate existing database identities. Revoke agents and provision new credentials deliberately. For rollback, restore a compatible image and a tested backup if migrations require it. Do not delete volumes.

## Safe workspace rename
Stop Vite, API, MCP and embedded Postgres first. Verify no process is using the cluster. Back up the project and database. From the parent directory check that LeadMaxx does not exist, then run `mv E-CommerceAgnetic_Ai LeadMaxx`. Reopen the renamed folder in the editor and run sh scripts/local.sh. Check the three services. Preserve the Compose project name if reusing a previous local volume. The active workspace was left in place.
