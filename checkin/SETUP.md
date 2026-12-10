# PT Check-In: one-time setup (about 10 minutes, on a computer)

The dashboard's **📍 PT Check-In** tab sends each check-in to a Google Sheet that only you can see.
A small script inside that Sheet decides whether the check-in counts. It checks:

- the day and time are inside the PT window (default Mon/Wed/Fri, 0645 to 0815)
- the phone is within 200 m of any of the PT sites (Phil Simms Stadium, Eagle Center, Button Auditorium)
- the phone's GPS is accurate enough (default 100 m or better)
- the daily code is right (a new 4-digit code each day, shown on your cadre link)
- the phone hasn't already checked in a different cadet today

Every attempt, accepted or rejected, lands on the **Check-ins** tab. The **Summary** tab counts PT days per cadet.

## Steps

1. **Make the Sheet.** Go to <https://sheets.new> while signed in to your Google account. Name it `PT Attendance`.
2. **Open the script editor.** In the Sheet: **Extensions → Apps Script**.
3. **Paste the code.** Delete everything in the editor. Open
   [checkin/Code.gs](https://github.com/accraw3-lang/MSU-ROTC-Dashboard/blob/main/checkin/Code.gs), click the **Copy raw file** button, paste it into the editor, and click **💾 Save**.
4. **Run setup once.** In the function dropdown at the top, pick **setup**, then click **▶ Run**.
   Google asks for permission: **Review permissions → pick your account → Advanced → Go to (unsafe) → Allow**.
   (It says "unsafe" only because you wrote the script yourself and Google hasn't reviewed it.)
5. **Pin the PT sites.** Back in the Sheet, open the **PT Sites** tab. The three sites are already listed with a 200 m radius.
   For each one, open Google Maps, press and hold the center of that site, and copy the two numbers that pop up
   (like `38.18, -83.43`). Paste them into that site's **Latitude** cell. Pasting both numbers into that one cell works.
   Add a row for any new PT location. A cadet can check in at whichever site is closest.
6. **Publish it.** In the script editor: **Deploy → New deployment → ⚙️ → Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Click **Deploy** and copy the **Web app URL** (ends in `/exec`).
7. **Send that URL to Claude.** Claude adds it to `data/settings.json` and the check-in tab goes live.
8. **Bookmark your cadre link.** It is the Web app URL plus `?key=` plus the **Cadre key** from the Settings tab, e.g.
   `https://script.google.com/macros/s/XXXX/exec?key=abc123...`
   It shows today's code in big numbers and who has checked in. Give it to the PSG, who announces the code at formation.
   To cut off an old link, change the Cadre key.

## Day to day

- Switch check-in off for a holiday or weather call: Settings tab → **Check-in on** → `NO`.
- Change the window or days: edit the Settings tab. Change a site or its radius: edit the PT Sites tab. No code changes needed.
- Prefer a fixed code word for the week? Type it in **Daily code**. Leave it blank for no code.
- From a computer, the Sheet also has a **PT Check-In → Show today's code** menu.

## If the script changes later

Paste the new code, Save, then **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**.
This keeps the same URL, so the dashboard doesn't need to change.

## Limits to know

- Phone GPS can be faked with special apps. The daily code and the one-phone-one-cadet rule make that much harder, not impossible.
- Indoors, GPS is often off by 20 to 50 m. If cadets get "too far" or "GPS too weak" near the site, raise that site's radius on the PT Sites tab, or the max GPS error on Settings, a little.
- The check-in tab lists names from `data/cadets.json`, so the roster there needs to be current.
