# Five-minute recording plan
The original PDF remains unavailable. This plan follows the pasted assessment and audit priorities. No video exists. Use a fresh disposable demo instance, simulation mode, sample files and two agent tokens. Sign in with cro@astar.test for the Astar Technologies demo. The personalized CRO account is separate. Hide sign-in, keys and terminal history from capture.

## Terminal rehearsal
Use the root README shell setup if Node is absent. Exchange the read-only and sales keys separately before recording. For each key, read it silently in Bash and keep the resulting token in the respective variable. Tokens last 15 minutes. The two demo profiles are described in README. A release instance uses separate generated keys.
```bash
BASE=http://127.0.0.1:4100/api/v1
agent_token() {
  local key
  read -rs -p 'Agent key: ' key
  printf '%s' "$key" | node -pe 'JSON.stringify({key:require("fs").readFileSync(0,"utf8")})' |
    curl -fsS "$BASE/agents/auth/token" -H 'Content-Type: application/json' --data-binary @- |
    node -pe 'JSON.parse(require("fs").readFileSync(0,"utf8")).token'
}
READ_TOKEN=$(agent_token)
SALES_TOKEN=$(agent_token)
```
During the recording run the following commands in the same Bash session.
```bash
curl -fsS "$BASE/agent/leads?search=solis" -H "Authorization: Bearer $READ_TOKEN" |
  node -pe 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); JSON.stringify({total:d.total,first:d.rows[0]?.company})'
LEADMAXX_TOKEN="$READ_TOKEN" node scripts/demo-mcp.mjs --check-denial
LEADMAXX_TOKEN="$SALES_TOKEN" node scripts/demo-mcp.mjs --plan
unset READ_TOKEN SALES_TOKEN
```

|Time|Action and narration|
|---|---|
|0:00–0:30|Show CRO overview. Identify fictional Astar Technologies, INR spend, qualified leads, pipeline and won revenue.|
|0:30–1:15|Preview and confirm sample-leads.xlsx. Import duplicate-leads.csv. Explain merged versus replayed rows. Search Solis, open a detail and show score, attribution history and owner.|
|1:15–1:55|Compare first, last and linear revenue by channel. Point out unchanged overall revenue, a ranked gap and a payback month.|
|1:55–2:30|Run “Compare Google Ads and LinkedIn Ads revenue”. Explain the deterministic interpreter and show the data table.|
|2:30–3:05|Forecast ₹10 lakh of LinkedIn spend over three months. Show uncertainty, diminishing returns and constrained quarterly allocation.|
|3:05–3:30|Push a qualified lead twice in simulation. Show the same external ID and recent sync history.|
|3:30–4:30|Run the three terminal demonstrations above. Show JSON, actual SDK discovery, leads, attribution, rejected write and authorized forecast.|
|4:30–5:00|Run learning on fresh evidence. Show won/lost sample sizes, prior and new weights, budget multipliers, version history and Restore.|

If the demo already learned from unchanged data, explain the evidence guard. Import new authorized synthetic outcomes for still-open deals or rehearse on a fresh demo instance. Never reset the personalized database to prepare a recording.
