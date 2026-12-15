# Local MCP verification

2026-12-15T12:31:04.445Z · Official TypeScript SDK client over Streamable HTTP on ephemeral loopback ports. Initialization, listTools (10), structured execution and comparison against authenticated REST succeeded. Event IDs and timestamps excluded from comparison. Demo organization only.

Missing and expired credentials rejected. Read-only CRM push denied. Negative investment and missing lead returned tool errors. CRM ran in simulation. The push comparison follows the initial link, and the daily update comparison records two separate synthetic events.

|Tool|Input|Sanitized output|
|---|---|---|
| get_leads | `{"page":1}` | `{"total":1024}` |
| get_lead_details | `{"id":"l10"}` | `{"score":65}` |
| get_lead_scores | `{"page":1}` | `{"rows":20}` |
| attribution_report | `{"model":"linear"}` | `{"name":"All","spend":10300700,"leads":1024,"good":731,"revenue":47117000,"pipeline":21026000,"roi":357.42,"roas":4.57,"cpl":10059.28,"costPerGood":14091.24,"conversionPct":10.06,"wins":103,"cycleDays":105.85,"averageDeal":457446.6}` |
| get_insights | `{}` | `{"rows":5}` |
| what_if | `{"amount":1000000,"channel":"LinkedIn Ads","months":3}` | `[{"name":"Conservative","amount":1000000,"leads":53.2,"good":41.94,"deals":3.65,"revenue":1671435,"roi":67.14,"paybackDays":168},{"name":"Expected","amount":1000000,"leads":66.5,"good":52.42,"deals":4.56,"revenue":2089293,"roi":108.93,"paybackDays":157},{"name":"Optimistic","amount":1000000,"leads":79.81,"good":62.91,"deals":5.48,"revenue":2507152,"roi":150.72,"paybackDays":150}]` |
| get_budget_recommendations | `{"budget":3000000}` | `{"budget":3000000,"revenue":9039813,"ROI %":201.33}` |
| push_to_crm | `{"id":"l10"}` | `{"mode":"simulation","status":"Already linked"}` |
| submit_daily_update | `{"meetings":1,"note":"QA"}` | `{"type":"Daily update"}` |
| get_learned_skill | `{}` | `{"versionSaved":true}` |
