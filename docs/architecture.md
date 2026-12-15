# Runtime and trust boundaries
![Architecture](architecture.svg)

The React client calls Express through a same-origin proxy. The MCP process has no database credentials and forwards each caller's short-lived agent JWT. Both transports use the same permission checks and calculations. A separate request-scoped MCP transport avoids sharing sessions. PostgreSQL is authoritative for identities, deal outcomes and model history.

Imports parse into strings, validate row schemas and run the same serializable write path for preview and confirmation. Preview intentionally rolls back. Confirmation rechecks current records so concurrent changes can affect counts. Only valid rows persist. Sync history records row identities, conflicts and merge decisions.

The report layer loads the organization's data for in-process aggregation. Prompts can select only approved operations. The UI uses explicit response types for report and contact views. An optional provider receives the question and an aggregate fact for rephrasing. Disable it for sensitive use. HubSpot is a separate outbound adapter. Its token belongs to one explicitly named organization.
