# Dependency review · 15 December 2026
The registry reported five moderate production entries before and after the audit. They trace to a single [glob advisory](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g). The full tree also had three development entries before the update (six moderate and two high in total). npm audit after the Vitest update reports five moderate, zero high and zero critical findings in the full tree.

|Package|Installed|Flagged range from npm|Relationship|
|---|---|---|---|
|exceljs|4.4.0|>=0.3.1|Workbook adapter depends on archiver|
|archiver|5.3.2|0.20.0–7.0.1|Includes archiver-utils and zip-stream|
|zip-stream|4.1.1|0.8.0–6.0.1|Includes archiver-utils|
|archiver-utils|2.1.0 and 3.0.4|all reported|Depends on glob|
|glob|7.2.3|<=14.0.5|Absolute ignore rules may fail when root or working directory contains braces|

The application uses ExcelJS workbook buffers and generated rows, and never supplies a user filesystem root, glob patterns or ignore lists. The archive directory-selection condition was not found in the application's import/export path. This reduces exposure. The flagged dependency remains installed. Keep user-provided strings out of filesystem selection, run the service without root privileges, preserve size limits and the sample allowlist, and review advisories before release. A patched glob beyond 14.0.5 is outside the 7.x API range. The registry suggested downgrading ExcelJS to 0.3.0. No compatible replacement in the existing chain was verified. Avoid forcing either major change. Recheck upstream archiver-utils support and rerun workbook round-trip tests before replacement.

Development findings involved [Vitest and its mocker](https://github.com/advisories/GHSA-82fw-gwwq-j7x9), [manual mocks](https://github.com/advisories/GHSA-qxg6-89mg-rqv8) and [worker options](https://github.com/advisories/GHSA-5gmw-xhrv-c9v3). Vitest 4.1.12 declares Vite 7 and Node 24 support. Installation, full audit and the source suites confirmed compatibility. Do not expose development or test listeners publicly.
