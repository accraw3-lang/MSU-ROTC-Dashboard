# MSU Army ROTC Dashboard: guide for Claude (and humans)

This repo is a static GitHub Pages site. **All content lives in `/data/*.json`.**
The layout (`index.html`, `assets/style.css`, `assets/app.js`) should almost never change.

Live site: https://accraw3-lang.github.io/MSU-ROTC-Dashboard/

## Golden rules for edits
1. To change what the site *says*, edit only the matching file in `/data`. Do not touch `index.html` or `assets/` unless the user explicitly asks for a layout or feature change.
2. Keep every data file valid JSON: double quotes, no trailing commas, no comments. Validate before committing (e.g. `node -e "JSON.parse(require('fs').readFileSync('data/FILE.json','utf8'))"`). A GitHub Action also checks this on every push.
3. Dates are always `YYYY-MM-DD`. Times are 24-hour strings like `"0630"`. `weekOf` is always the **Monday** of that week.
4. No PII beyond what the user provides. Never add phone numbers, emails, DoD IDs, or grades for cadets unless the PMS/cadre explicitly says to. Cadets are referenced by `id` (from `cadets.json`) everywhere else.
5. Commit straight to `main` with a short message describing the change (e.g. "Add PT plan for week of 2027-01-18"). The site updates in about 1 minute.
6. **Never put readiness data on this site** (contract status, medical, GPA, individual readiness). The site is public. Those live in the cadre's SharePoint tracker.
7. If a request is ambiguous (which week? which test?), ask before editing.

## Where everything lives

| Section on page | File | Shape |
|---|---|---|
| Header title, colors, contacts, links, QR URL, auto-refresh | `data/settings.json` | object |
| 📢 Announcements | `data/announcements.json` | list of `{date, title, body, priority: high/normal/low, pinned: true/false, expires: "YYYY-MM-DD" or ""}` |
| 📅 Calendar | `data/events.json` | list of `{date, endDate?, time?, title, location?, category?, details?}`. Use category `"no pt / no class"` for days off (shows a red tag). |
| 💪 PT plans | `data/pt-plans.json` | list of weeks `{weekOf, theme, days: [{day, time, location, focus, plan: [..]}], notes}` |
| 🎯 Lab plans | `data/lab-plans.json` | list of weeks `{weekOf, title, date, time, location, uniform, oic, objectives: [..], schedule: [{time, event}], bring: [..], notes}` |
| 🥁 Battle rhythm | `data/battle-rhythm.json` | `{effective, notes, days: [{day, items: [{time, event, who, location}]}]}` |
| 📚 TNG Resources (expandable; first link in top nav) | `data/resources.json` | list of groups `{group, items: [{pub, title, url}]}` |
| 🎖️ Cadet Leaders (expandable, under announcements) | `data/cadet-leaders.json` | list of `{role, name, email}` |
| 📈 Recruiting lead tracker | `data/leads.json` | `{statuses: [..], leads: [{name, source, owner, status, nextStep, nextDate?}]}`. **name = first name or initials only. Never add phone numbers, emails, addresses, or high school + full name.** |
| 📍 PT Check-In (expandable, top of page) | `data/settings.json` → `checkin.url` | The Google Apps Script web app URL (ends `/exec`). Empty = tab says "not switched on yet". Logic and attendance live in the PMS's private Google Sheet; code is `checkin/Code.gs`, setup is `checkin/SETUP.md`. Window and daily code are set on the Sheet's Settings tab, and PT locations with their radius (Phil Simms Stadium, Eagle Center, Button Auditorium; 200 m) on its PT Sites tab, **not** in this repo. Never put attendance on the site. |
| Roster (for dropdowns) | `data/cadets.json` | list of `{id, name, msLevel: "MS I".."MS IV" or "Cadre", platoon}`. ids are lowercase `lastname-firstname`. |
| 🏅 AFT scores | `data/aft-scores.json` | `{events: [...], note, tests: [{date, label, type, results: [{cadet, mdl:{raw,pts}, hrp:{..}, sdc:{..}, plk:{..}, 2mr:{..}}]}]}` |
| 🏋️ Named workouts | `data/workouts.json` | `{workouts: [{name, description, details: ["one line per step", "" = blank spacer, lines ending ":" show bold], scoreType, unit, lowerIsBetter, columns?: ["1st Portion","5K"], results: [{cadet, date, result, parts?: {"1st Portion": "mm:ss", ...}, incomplete?: true, notes}]}]}`. `incomplete: true` ranks below finishers. Cadre use msLevel "Cadre" in cadets.json and are shown but not ranked or averaged. |

### Notes on behavior
- Announcements past their `expires` date hide automatically. Pinned ones show first.
- Calendar "Coming up" shows the next 6 events, with the rest in an "All upcoming events" dropdown; past events stay in the month view.
- PT and Lab default to the current week (or the next posted week). Older weeks stay in the dropdown. Old weeks can be deleted at semester end to keep files small.
- AFT: enter the raw result **and** the points from the official AFT scoring table. The site adds up the total; it does not look up points itself. Points under 60 show in red.
- Workout leaderboards show each cadet's best result. Times like `42:15` or `1:21:40` sort correctly. `lowerIsBetter: true` for timed events.
- Adding a new cadet: add to `cadets.json` with a new unique `id` (`c06`, `c07`, ...). Removing a cadet who has scores: keep them in the roster or their scores will show the raw id.

## How to phrase update requests (examples)
- "Post an announcement: PT is cancelled tomorrow due to weather. High priority, expires Friday."
- "Add the Spring FTX to the calendar Feb 6-8 at Training Area X."
- "Here's next week's PT plan: Mon ruck 4 miles, Wed track intervals, Fri AFT prep."
- "Add the lab plan for the week of Jan 18: land nav class, OCPs, Armory, 1500-1700."
- "Change Wednesday lab in the battle rhythm to 1430."
- "Add Cadet Foxtrot, MS II, 2nd PLT to the roster."
- "Record the Jan 23 diagnostic AFT: Cadet Alpha MDL 310/94, HRP 50/90, ..."
- "Log Murph results from today: Alpha 40:10, Bravo 45:00."
- "Make 'Ruck March 12-Mile' a new named workout, timed, lower is better."
- "New lead: J.S., met at the career fair, CPT Butcher owns it, next step is a campus visit by Feb 1."
- "Mark lead J.S. as Applied."

## Layout or feature changes
Only when asked. Keep it a single phone-friendly page with no build step and no frameworks. Every renderer in `assets/app.js` must escape data with `esc()` and tolerate missing fields.

## Ownership & handoff
Owned by the current PMS's GitHub account. To hand off: Settings → General → Transfer ownership to the next PMS's account, then update `siteUrl` in `settings.json`, regenerate `assets/qr.png` for the new URL, and update the URL at the top of this file. Cadets can be given edit access via Settings → Collaborators.
