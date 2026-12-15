# Fictional Astar imports
The organization column labels the fictional source. The authenticated account determines tenant ownership on import. Choose Connections & imports. Preview, review the row summary and confirm valid rows. Files are capped at 2 MB and 500 data rows. Use the first worksheet, plain values and ISO dates. Exact replays are ignored. Regenerate with node scripts/samples.mjs.

|File|Kind and purpose|
|---|---|
|meta-campaigns.csv|leads, Meta full_name header|
|google-campaigns.csv|leads, email_address mapping|
|linkedin-campaigns.csv|leads, workEmail mapping|
|website-leads.csv|leads, visitor mapping|
|offline-events.xlsx|leads, attendee mapping|
|sample-leads.xlsx|leads, canonical template|
|offline-spend.xlsx|spend, campaign name, date and whole rupees|
|duplicate-leads.csv|leads, exact replay and new campaign touch for one identity|
|invalid-leads.csv|leads, one malformed email and three valid rows|
|deal-outcomes.csv|outcomes, closes seeded open d0 and d4 if still open|

Name, email, company, existing campaign name and date are mandatory for leads. Supply optional phone, industry, size and title where known. Spend is a daily total. Resolve competing totals before uploading. Outcomes use deal, state and date. Source buttons read the first five files directly.
