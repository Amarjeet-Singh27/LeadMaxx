# JSON contracts
Astar Technologies is the fictional demo organization. Login returns `"org":"Astar Technologies"` for its users and agents.

Base URL http://localhost:4100/api/v1. Send JSON with Content-Type application/json. Human POST /login accepts email and password. Agent POST /agents/auth/token accepts key. Both return token, name, org, scopes and role. Use Authorization Bearer with the returned token. Subsequent paths below start with /agent/. Dates are ISO UTC. Errors use {"error":"message"} with 400 validation, 401 credentials, 403 permission, 404 missing, 409 conflict, 422 business rule, 429 limit or 5xx provider/server errors.

|Method and suffix|Scope|Arguments|
|---|---|---|
|GET leads|leads:read|page from 1, search, sort score/name/at, stage, channel, industry, status|
|GET leads/{id}|leads:read|lead ID|
|GET scores|scores:read|same page and search|
|GET attribution|attribution:read|from, to, model first/last/linear|
|GET insights|insights:read|same filters|
|POST what-if|planner:execute|channel, amount INR, months 1–36, efficiency .25–2|
|GET budget-recommendations|budget:read|budget INR, minPercent, maxPercent|
|POST crm/push|crm:push|id of qualified lead|
|POST daily-update|sales:update|meetings integer and note string|
|GET skill|skill:read|latest model and guidance|

Paged responses include total, page and rows (up to 20). Example empty response `{"total":0,"page":1,"rows":[]}`. Reports contain total, channels, campaigns, stages, industries, months, insights, cohorts and recovery. See [OpenAPI](openapi.json).

Example local Astar demo login
```sh
node --env-file=.env -pe 'JSON.stringify({email:"cro@astar.test",password:process.env.DEMO_PASSWORD})' | curl -fsS http://localhost:4100/api/v1/login -H 'Content-Type: application/json' --data-binary @- | node -pe 'const {org,role}=JSON.parse(require("fs").readFileSync(0,"utf8")); JSON.stringify({org,role})'
```

Human routes include GET leads, leads/{id}, export, campaigns, owners, history, attribution, team, crm, audit, agents and learning. PATCH leads/{id} accepts status and optional ownerId. POST imports uses multipart file, kind and commit true/false, or source instead of file. POST campaigns upserts tags by name. POST studio, planner, budget, learning and crm/{action} perform CRO workflows. POST agents returns a one-time key. DELETE agents/{id} revokes it.
