# Identity and permissions
|Operation|CRO|Ops|Rep|Agent|
|---|---|---|---|---|
|Leads|all|all|assigned|leads:read|
|Status / assign|both|both|own status|no|
|Import, export, campaign rules|yes|yes|no|no|
|Attribution and insights|yes|yes|no|separate read scopes|
|Prompt studio|yes|no|no|no|
|Forecast / budget|yes|no|no|planner:execute / budget:read|
|Team|all|no|own|sales:update only|
|HubSpot|all|no|no|crm:push|
|Credentials, audit, learning|yes|no|no|skill:read only|

Human login uses bcrypt and a sessionStorage JWT. Keys are 32 random bytes shown once and stored as SHA-256 digests. Demo keys are predictable only for local assessment. Agent tokens have a distinct secret, audience and 15-minute lifetime. Each call rechecks expiry, revocation, current credential fingerprint and scope. Sign-out clears the browser session. A copied bearer token remains valid until expiry or a credential change. Issue a new key before revoking the old identity. Rate limits are process-local. HTTPS, a trusted origin, a private database and secret rotation are required outside development. Logs contain actor IDs and routes, never authorization headers. Treat audit and import data as confidential.
