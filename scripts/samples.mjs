import Excel from "exceljs";
import fs from "node:fs";
for (const [i, name] of [
  "meta-campaigns.csv",
  "google-campaigns.csv",
  "linkedin-campaigns.csv",
  "website-leads.csv",
  "offline-events.xlsx",
  "offline-spend.xlsx",
  "sample-leads.xlsx",
  "duplicate-leads.csv",
  "invalid-leads.csv",
  "deal-outcomes.csv",
].entries()) {
  const file = "sample-data/" + name;
  const rows = [
    [
      "name",
      "email",
      "company",
      "phone",
      "industry",
      "title",
      "size",
      "campaign",
      "date",
    ],
    ...Array.from({ length: 4 }, (_, j) => [
      "Ira Sen",
      "ira" + i + j + "@solis.example",
      "Solis Labs " + j,
      String(8000000000 + i * 10 + j),
      "Technology",
      "Director",
      350,
      "Cloud migration · " +
        [
          "Meta Ads",
          "Google Ads",
          "LinkedIn Ads",
          "Website forms",
          "Offline events",
        ][i % 5],
      "2025-06-1" + j,
    ]),
  ];
  if (i < 5)
    rows[0][0] = ["full_name", "name", "name", "visitor", "attendee"][i];
  if (i === 1) rows[0][1] = "email_address";
  if (i === 2) rows[0][1] = "workEmail";
  if (i === 5)
    rows.splice(
      0,
      5,
      ["campaign", "date", "amount"],
      ["Cloud summit · Offline events", "2025-06-12", 75000],
    );
  if (i === 7)
    rows.push(
      [...rows[1]],
      [...rows[1].slice(0, 7), "Custom ERP · Google Ads", "2025-06-20"],
    );
  if (i === 8) rows[1][1] = "missing";
  if (i === 9)
    rows.splice(
      0,
      5,
      ["deal", "state", "date"],
      ["d0", "Won", "2026-01-30"],
      ["d4", "Lost", "2026-02-12"],
    );
  rows.forEach((row, index) =>
    row.push(index === 0 ? "organization" : "Astar Technologies"),
  );
  if (file.endsWith(".csv"))
    fs.writeFileSync(file, rows.map((r) => r.join(",")).join("\n"));
  else {
    const b = new Excel.Workbook();
    b.creator = "Astar Technologies";
    b.company = "Astar Technologies";
    b.addWorksheet("Import").addRows(rows);
    await b.xlsx.writeFile(file);
  }
}
