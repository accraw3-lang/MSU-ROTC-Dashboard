# ⭐ MSU Army ROTC Dashboard

One-stop page for announcements, the events calendar, weekly PT and lab plans, the weekly battle rhythm, AFT scores and named-workout records.

**Live:** https://accraw3-lang.github.io/msu-rotc-dashboard/  ·  QR code: [`assets/qr.png`](assets/qr.png)

## Updating the site
Open a Claude chat with GitHub connected, point it at this repo, and ask in plain English ("post an announcement…", "add next week's PT plan…"). Claude edits the files in [`/data`](data) and the page updates in about a minute. Full guide, file map and example requests: **[CLAUDE.md](CLAUDE.md)**.

You can also edit a file in `/data` directly on github.com (pencil icon) — just keep the JSON format intact.

## Structure
```
index.html          page layout (rarely changes)
assets/             style.css, app.js, qr.png
data/               ALL content (JSON) – edit these
.github/workflows/  checks that data files are valid JSON on every push
```
