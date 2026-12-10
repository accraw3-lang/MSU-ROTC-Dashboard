/**
 * MSU Army ROTC: PT Check-In backend (Google Apps Script).
 *
 * Lives inside the PMS's private Google Sheet (Extensions > Apps Script).
 * The public dashboard sends each check-in here. THIS script, not the web
 * page, decides whether a check-in counts: it checks the PT day and time
 * window, the distance from the PT site, the GPS accuracy, the daily code,
 * and that the phone hasn't already checked in someone else today.
 * Every attempt is logged on the "Check-ins" tab, accepted or not.
 *
 * Settings live on the "Settings" tab and PT locations on the "PT Sites" tab,
 * so they can be changed from the Google Sheets phone app without touching
 * code. A check-in counts if the phone is inside ANY listed site's radius.
 * See checkin/SETUP.md.
 */

var SETTINGS_SHEET = "Settings";
var LOG_SHEET = "Check-ins";
var SUMMARY_SHEET = "Summary";
var SITES_SHEET = "PT Sites";
var SITE_HEADERS = ["Site", "Latitude", "Longitude", "Radius (m)"];
var DEFAULT_SITES = ["Phil Simms Stadium", "Eagle Center", "Button Auditorium"];
var LOG_HEADERS = ["Timestamp", "Date", "Cadet ID", "Cadet", "Status", "Reason", "Site",
  "Distance (m)", "GPS accuracy (m)", "Latitude", "Longitude", "Device"];

// [setting, default value, help text]
var SETTING_DEFAULTS = [
  ["Radius (meters)", "200", "Default distance from a PT site's center, used when a site on the PT Sites tab has no radius of its own. 200 m is about 2 football fields."],
  ["PT days", "Mon,Wed,Fri", "Days check-in is allowed, comma separated (Mon,Tue,Wed,Thu,Fri,Sat,Sun)."],
  ["Window opens", "0645", "24-hour time check-in opens."],
  ["Window closes", "0815", "24-hour time check-in closes."],
  ["Daily code", "AUTO", "AUTO = a new 4-digit code each day (open your cadre link to see it). Or type one word to use as the code. Leave blank for no code."],
  ["Max GPS error (meters)", "100", "Reject check-ins when the phone's location is fuzzier than this."],
  ["Check-in on", "YES", "Set to NO to switch check-in off (breaks, holidays, weather)."],
  ["Time zone", "America/New_York", "Leave as is for Morehead."],
  ["Cadre key", "", "Secret part of the cadre link. Filled in by setup. Change it to cut off an old link."]
];

// ---------- one-time setup ----------
function setup() {
  var ss = SpreadsheetApp.getActive();
  var st = ss.getSheetByName(SETTINGS_SHEET) || ss.insertSheet(SETTINGS_SHEET, 0);
  st.getRange("A:C").setNumberFormat("@"); // keep "0645" from turning into 645
  if (st.getLastRow() === 0) st.appendRow(["Setting", "Value", "What it means"]);
  var have = readSettings_(st);
  SETTING_DEFAULTS.forEach(function (row) {
    if (!(row[0] in have)) {
      var v = row[0] === "Cadre key" ? Utilities.getUuid().replace(/-/g, "").slice(0, 16) : row[1];
      st.appendRow([row[0], v, row[2]]);
    }
  });
  st.setFrozenRows(1);
  st.getRange("A1:C1").setFontWeight("bold");
  st.setColumnWidth(1, 190); st.setColumnWidth(2, 190); st.setColumnWidth(3, 520);

  var sites = ss.getSheetByName(SITES_SHEET) || ss.insertSheet(SITES_SHEET, 1);
  if (sites.getLastRow() === 0) {
    sites.getRange("A:D").setNumberFormat("@");
    sites.appendRow(SITE_HEADERS);
    DEFAULT_SITES.forEach(function (n) { sites.appendRow([n, "", "", "200"]); });
    sites.getRange(1, 1, 1, SITE_HEADERS.length).setFontWeight("bold");
    sites.setFrozenRows(1);
    sites.setColumnWidth(1, 200);
  }

  var log = ss.getSheetByName(LOG_SHEET) || ss.insertSheet(LOG_SHEET);
  if (log.getLastRow() === 0) {
    log.appendRow(LOG_HEADERS);
    log.getRange(1, 1, 1, LOG_HEADERS.length).setFontWeight("bold");
    log.setFrozenRows(1);
  }

  var sum = ss.getSheetByName(SUMMARY_SHEET) || ss.insertSheet(SUMMARY_SHEET);
  if (sum.getLastRow() === 0) {
    sum.getRange("A1").setValue("PT days present per cadet (updates by itself)").setFontWeight("bold");
    sum.getRange("A3").setFormula(
      "=IFERROR(QUERY('" + LOG_SHEET + "'!A:L,\"select D, count(B), max(B) where E = 'Present' group by D " +
      "order by count(B) desc label D 'Cadet', count(B) 'Days present', max(B) 'Last check-in'\",1),\"No check-ins yet\")");
  }
  var def = ss.getSheetByName("Sheet1");
  if (def && def.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(def);
  return "Setup done";
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu("PT Check-In")
    .addItem("Show today's code", "showCodeAlert")
    .addItem("Run setup again", "setup")
    .addToUi();
}

function showCodeAlert() {
  var s = getSettings_();
  var code = todaysCode_(s);
  SpreadsheetApp.getUi().alert(code ? "Today's PT check-in code: " + code : "No code is required (Daily code is blank).");
}

// ---------- settings ----------
function readSettings_(sheet) {
  var out = {};
  var last = sheet.getLastRow();
  if (last < 2) return out;
  sheet.getRange(2, 1, last - 1, 2).getDisplayValues().forEach(function (r) {
    if (r[0]) out[String(r[0]).trim()] = String(r[1]).trim();
  });
  return out;
}

function getSettings_() {
  var sheet = SpreadsheetApp.getActive().getSheetByName(SETTINGS_SHEET);
  if (!sheet) throw new Error("Settings tab missing. Run setup first.");
  var raw = readSettings_(sheet);
  function num(k, d) { var n = parseFloat(raw[k]); return isNaN(n) ? d : n; }
  function hhmm(k, d) { var v = String(raw[k] || d).replace(/\D/g, ""); return ("0000" + v).slice(-4); }
  var radius = num("Radius (meters)", 200);
  return {
    sites: readSites_(radius),
    radius: radius,
    days: String(raw["PT days"] || "Mon,Wed,Fri").split(/[,\s]+/).map(function (d) { return d.slice(0, 3).toLowerCase(); }).filter(String),
    opens: hhmm("Window opens", "0645"),
    closes: hhmm("Window closes", "0815"),
    code: raw["Daily code"] == null ? "AUTO" : raw["Daily code"],
    maxAcc: num("Max GPS error (meters)", 100),
    on: !/^(no|off|false|0)$/i.test(raw["Check-in on"] || "YES"),
    tz: raw["Time zone"] || "America/New_York",
    key: raw["Cadre key"] || ""
  };
}

// PT Sites tab: one row per location. Rows without both numbers are skipped.
// Also accepts "38.18, -83.43" pasted whole into the Latitude cell.
function readSites_(defRadius) {
  var sh = SpreadsheetApp.getActive().getSheetByName(SITES_SHEET);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, SITE_HEADERS.length).getDisplayValues().map(function (r) {
    var lat = parseFloat(r[1]), lng = parseFloat(r[2]);
    var pair = String(r[1]).split(",");
    if (pair.length === 2 && !String(r[2]).trim()) { lat = parseFloat(pair[0]); lng = parseFloat(pair[1]); }
    var rad = parseFloat(r[3]);
    return { name: String(r[0]).trim() || "PT site", lat: lat, lng: lng, radius: isNaN(rad) ? defRadius : rad };
  }).filter(function (x) { return isFinite(x.lat) && isFinite(x.lng) && Math.abs(x.lat) <= 90 && Math.abs(x.lng) <= 180; });
}

// The site the phone is inside of, or else the nearest one.
function nearestSite_(sites, lat, lng) {
  var best = null;
  sites.forEach(function (st) {
    var d = distanceMeters_(st.lat, st.lng, lat, lng);
    var inside = d <= st.radius;
    if (!best || (inside && !best.inside) || (inside === best.inside && d < best.dist)) best = { site: st, dist: Math.round(d), inside: inside };
  });
  return best;
}

// ---------- pure helpers (also unit-tested in checkin/test.js) ----------
function distanceMeters_(lat1, lng1, lat2, lng2) {
  var R = 6371000, rad = Math.PI / 180;
  var dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
  var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

function fmtTime_(hhmm) { return hhmm.slice(0, 2) + hhmm.slice(2); }

function now_(s) {
  var d = new Date();
  return {
    date: Utilities.formatDate(d, s.tz, "yyyy-MM-dd"),
    time: Utilities.formatDate(d, s.tz, "HHmm"),
    dow: Utilities.formatDate(d, s.tz, "EEE").slice(0, 3).toLowerCase(),
    stamp: Utilities.formatDate(d, s.tz, "yyyy-MM-dd HH:mm:ss")
  };
}

function windowState_(s, n) {
  var isDay = s.days.indexOf(n.dow) >= 0;
  var inWindow = isDay && n.time >= s.opens && n.time <= s.closes;
  return { isPtDay: isDay, inWindow: inWindow };
}

function todaysCode_(s, dateStr) {
  var c = String(s.code || "").trim();
  if (!c) return "";
  if (c.toUpperCase() !== "AUTO") return c;
  var date = dateStr || now_(s).date;
  var bytes = Utilities.computeHmacSha256Signature(date, s.key || "msu-rotc");
  var n = ((bytes[0] & 0xff) << 16 | (bytes[1] & 0xff) << 8 | (bytes[2] & 0xff)) % 10000;
  return ("0000" + n).slice(-4);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- check-in (POST from the dashboard) ----------
function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    return json_(checkIn_(body));
  } catch (err) {
    return json_({ ok: false, status: "error", message: "Server error: " + err.message });
  }
}

function checkIn_(b) {
  var s = getSettings_();
  var n = now_(s);
  var cadetId = String(b.cadet || "").slice(0, 40);
  var name = String(b.name || "").slice(0, 80);
  var device = String(b.device || "").slice(0, 64);
  var lat = Number(b.lat), lng = Number(b.lng), acc = Number(b.acc);
  var hasFix = isFinite(lat) && isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  var near = hasFix ? nearestSite_(s.sites, lat, lng) : null;
  var dist = near ? near.dist : "";
  var siteName = near ? near.site.name : "";
  var w = windowState_(s, n);

  function reject(msg) {
    log_([n.stamp, n.date, cadetId, name, "Rejected", msg, siteName, dist, isFinite(acc) ? Math.round(acc) : "", hasFix ? lat : "", hasFix ? lng : "", device]);
    return { ok: false, status: "rejected", message: msg };
  }

  if (!cadetId || !name) return { ok: false, status: "rejected", message: "Pick your name first." };
  if (!device) return { ok: false, status: "rejected", message: "Missing device id. Reload the page and try again." };
  if (!s.sites.length) return { ok: false, status: "rejected", message: "Check-in isn't set up yet (no PT location). Tell the cadre." };
  if (!s.on) return reject("Check-in is switched off today.");
  if (!w.isPtDay) return reject("No PT check-in today.");
  if (!w.inWindow) return reject("Check-in is only open " + fmtTime_(s.opens) + "-" + fmtTime_(s.closes) + ".");
  if (!hasFix) return reject("Your location didn't come through. Turn on Location for your browser and try again.");
  if (!isFinite(acc) || acc > s.maxAcc) return reject("Your GPS signal is too weak (" + (isFinite(acc) ? Math.round(acc) + " m" : "unknown") + "). Step outside, wait 10 seconds, and try again.");
  if (!near.inside) return reject("You're " + dist + " m from " + siteName + ", the closest PT site. You must be within " + near.site.radius + " m.");
  var want = todaysCode_(s, n.date);
  if (want && String(b.code || "").trim().toLowerCase() !== want.toLowerCase()) return reject("Wrong daily code. Get it from the PSG at formation.");

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var today = todaysPresent_(n.date);
    var mine = today.filter(function (r) { return r.cadet === cadetId; })[0];
    if (mine) return { ok: true, status: "duplicate", message: name + " is already checked in today at " + mine.time + "." };
    var other = today.filter(function (r) { return r.device === device; })[0];
    if (other) return reject("This phone already checked in " + other.name + " today. Each cadet checks in on their own phone.");
    log_([n.stamp, n.date, cadetId, name, "Present", "", siteName, dist, Math.round(acc), lat, lng, device]);
    return { ok: true, status: "present", message: name + " checked in at " + n.stamp.slice(11, 16) + " (" + siteName + "). ✅", distance: dist, site: siteName };
  } finally {
    lock.releaseLock();
  }
}

function log_(row) {
  var sh = SpreadsheetApp.getActive().getSheetByName(LOG_SHEET);
  if (!sh) { setup(); sh = SpreadsheetApp.getActive().getSheetByName(LOG_SHEET); }
  sh.appendRow(row);
}

function todaysPresent_(date) {
  var sh = SpreadsheetApp.getActive().getSheetByName(LOG_SHEET);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, LOG_HEADERS.length).getDisplayValues()
    .filter(function (r) { return r[1] === date && r[4] === "Present"; })
    .map(function (r) { return { time: String(r[0]).slice(11, 16), cadet: r[2], name: r[3], site: r[6], device: r[11] }; });
}

// ---------- GET: status for the dashboard, or the cadre page ----------
function doGet(e) {
  var p = (e && e.parameter) || {};
  var s = getSettings_();
  if (p.key) return cadrePage_(s, p.key);
  var n = now_(s);
  var w = windowState_(s, n);
  return json_({
    ok: true,
    configured: s.sites.length > 0,
    on: s.on,
    isPtDay: w.isPtDay,
    inWindow: w.inWindow && s.on,
    window: fmtTime_(s.opens) + "-" + fmtTime_(s.closes),
    days: s.days,
    codeRequired: !!todaysCode_(s, n.date),
    radius: s.sites.length ? Math.max.apply(null, s.sites.map(function (x) { return x.radius; })) : s.radius,
    sites: s.sites.map(function (x) { return x.name; })
  });
}

function esc_(v) {
  return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}

function cadrePage_(s, key) {
  if (!s.key || key !== s.key) {
    return HtmlService.createHtmlOutput("<p style='font:18px sans-serif;padding:20px'>Wrong or old cadre link.</p>");
  }
  var n = now_(s);
  var code = todaysCode_(s, n.date);
  var rows = todaysPresent_(n.date);
  var w = windowState_(s, n);
  var html = "<div style='font-family:-apple-system,Segoe UI,Roboto,sans-serif;padding:18px;max-width:520px;margin:auto;color:#14213A'>" +
    "<div style='background:#0B1F3A;color:#fff;border-bottom:5px solid #FFCC00;border-radius:14px;padding:18px;text-align:center'>" +
    "<div style='letter-spacing:.15em;font-size:12px;color:#FFCC00'>PT CHECK-IN · " + esc_(n.date) + "</div>" +
    (code ? "<div style='font-size:64px;font-weight:800;letter-spacing:.12em;margin:6px 0'>" + esc_(code) + "</div><div>Today's code</div>"
      : "<div style='font-size:22px;margin:12px 0'>No code required</div>") +
    "<div style='margin-top:8px;font-size:13px;opacity:.85'>" +
    (!s.on ? "Check-in is switched OFF" : w.inWindow ? "Check-in is OPEN now (" : "Check-in window: ") +
    (s.on ? esc_(fmtTime_(s.opens) + "-" + fmtTime_(s.closes)) + (w.inWindow ? ")" : "") : "") + "</div></div>" +
    "<h3 style='color:#005EB8'>Checked in today: " + rows.length + "</h3>" +
    (rows.length ? "<table style='width:100%;border-collapse:collapse;font-size:15px'>" + rows.map(function (r) {
      return "<tr><td style='padding:6px;border-bottom:1px solid #D9E0EA'>" + esc_(r.time) + "</td><td style='padding:6px;border-bottom:1px solid #D9E0EA'>" + esc_(r.name) + "</td><td style='padding:6px;border-bottom:1px solid #D9E0EA;color:#56627A;font-size:13px'>" + esc_(r.site) + "</td></tr>";
    }).join("") + "</table>" : "<p style='color:#56627A'>Nobody yet.</p>") +
    "<p style='color:#56627A;font-size:13px'>Rejected attempts and full details are on the Check-ins tab of the Sheet. Reload this page to update.</p></div>";
  return HtmlService.createHtmlOutput(html).setTitle("PT Check-In (cadre)")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}
