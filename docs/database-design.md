# PostgreSQL model
```mermaid
erDiagram
 Org ||--o{ Actor : authenticates
 Org ||--o{ Lead : owns
 Org ||--o{ Version : configures
 Org ||--o{ Campaign : runs
 Org ||--o{ Event : records
 Actor o|--o{ Lead : assigned
 Actor o|--o{ Event : performs
 Lead ||--o{ Touch : receives
 Campaign ||--o{ Touch : generates
 Campaign ||--o{ Spend : costs
 Lead ||--o{ Deal : converts
```
Lead embeds contact, uploaded company attributes and current score. Actor differentiates users and agents by role. Event stores import summaries, CRM history, audit requests and meetings. Version is append-only. Restoring inserts a copy and recalculates all scores. See backend/prisma/schema.prisma and the initial SQL migration for foreign keys, indexes and uniqueness.

Spend is one whole-INR total per campaign and UTC day. Touch identity is organization, lead, campaign and instant. Email is trimmed and lowercased. Phones retain digits and strip 91 for 12-digit Indian numbers. A matching email fills missing fields unless phone disagrees. A matching phone with a different email is quarantined for review. Company alone never links people. No customer master exists, so CAC is unavailable. Controller ownership filters supplement composite foreign keys. No database row-level policy is configured.
