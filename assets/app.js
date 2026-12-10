/* MSU Army ROTC Dashboard - rendering logic.
 * Content lives in /data/*.json. Each section loads on its own, so a mistake
 * in one data file only affects that one section. */
(function () {
  "use strict";

  var FILES = {
    settings: "data/settings.json",
    announcements: "data/announcements.json",
    events: "data/events.json",
    pt: "data/pt-plans.json",
    lab: "data/lab-plans.json",
    rhythm: "data/battle-rhythm.json",
    cadets: "data/cadets.json",
    aft: "data/aft-scores.json",
    workouts: "data/workouts.json",
    leaders: "data/cadet-leaders.json",
    resources: "data/resources.json",
    leads: "data/leads.json"
  };
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var DAY_ORDER = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

  var D = {}; // loaded data
  var state = { calMonth: null, calSel: null, ptWeek: null, labWeek: null };

  // ---------- helpers ----------
  function $(id) { return document.getElementById(id); }
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function arr(v) { return Array.isArray(v) ? v : []; }
  function parseDate(s) {
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(s || ""));
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }
  function ymd(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function today() { var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }
  function fmtDate(s, withDow) {
    var d = parseDate(s);
    if (!d) return esc(s);
    return (withDow ? DOW[d.getDay()] + " " : "") + d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear();
  }
  function mondayOf(d) { var x = new Date(d); var off = (x.getDay() + 6) % 7; x.setDate(x.getDate() - off); return x; }
  function errBox(el, name, e) {
    el.innerHTML = '<div class="err">⚠️ Couldn\'t load <code>' + esc(name) + "</code>. " + esc(e && e.message ? e.message : e) + "</div>";
  }
  function empty(msg) { return '<p class="empty">' + esc(msg) + "</p>"; }
  // Convert "h:mm:ss", "mm:ss" or a plain number into a sortable number.
  function toNum(v) {
    if (v == null) return NaN;
    var s = String(v).trim();
    if (s.indexOf(":") >= 0) {
      return s.split(":").reduce(function (acc, p) { return acc * 60 + (parseFloat(p) || 0); }, 0);
    }
    return parseFloat(s);
  }
  function load(key) {
    return fetch(FILES[key] + "?t=" + Date.now(), { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.text();
    }).then(function (t) {
      try { return JSON.parse(t); } catch (e) { throw new Error("The file has a formatting (JSON) error: " + e.message); }
    });
  }
  function fillSelect(sel, options, keep) {
    var prev = keep ? sel.value : null;
    sel.innerHTML = options.map(function (o) {
      return '<option value="' + esc(o.value) + '">' + esc(o.label) + "</option>";
    }).join("");
    if (prev && options.some(function (o) { return String(o.value) === prev; })) sel.value = prev;
  }
  function cadetName(id) {
    var c = arr(D.cadets).find(function (x) { return x.id === id; });
    return c ? c.name : id;
  }

  // ---------- settings ----------
  function renderSettings() {
    var s = D.settings || {};
    if (s.programName) { $("programName").textContent = s.programName; document.title = s.programName + " Dashboard"; }
    $("battalionName").textContent = s.battalionName || "";
    $("tagline").textContent = s.tagline || "";
    var c = s.colors || {};
    var root = document.documentElement.style;
    if (c.primary) root.setProperty("--primary", c.primary);
    if (c.accent) root.setProperty("--accent", c.accent);
    if (c.dark) root.setProperty("--dark", c.dark);
    $("siteUrl").textContent = s.siteUrl || location.href.split("#")[0];
    var html = arr(s.contacts).map(function (p) {
      return '<div class="card"><div class="meta">' + esc(p.role) + "</div><h4>" + esc(p.name) + "</h4>" +
        (p.email ? '<a href="mailto:' + esc(p.email) + '">' + esc(p.email) + "</a>" : "") +
        (p.phone ? '<div><a href="tel:' + esc(p.phone) + '">' + esc(p.phone) + "</a></div>" : "") + "</div>";
    }).join("");
    html += arr(s.links).map(function (l) {
      return '<div class="card"><div class="meta">Link</div><h4><a href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.label) + " ↗</a></h4></div>";
    }).join("");
    $("contactsBody").innerHTML = html || empty("No contacts listed.");
  }

  // ---------- cadet leaders ----------
  function renderLeaders() {
    var list = arr(D.leaders);
    $("leadersBody").innerHTML = list.length ? list.map(function (p) {
      return '<div class="card"><div class="meta">' + esc(p.role) + "</div><h4>" + esc(p.name) + "</h4>" +
        (p.email ? '<a href="mailto:' + esc(p.email) + '">' + esc(p.email) + "</a>" : "") + "</div>";
    }).join("") : empty("No cadet leaders listed.");
  }

  // ---------- training resources ----------
  function renderResources() {
    var groups = arr(D.resources);
    $("resourcesBody").innerHTML = groups.length ? groups.map(function (g) {
      return '<h3 class="mini" style="margin-top:12px">' + esc(g.group) + '</h3><div class="res-list">' + arr(g.items).map(function (it) {
        return '<a class="res" href="' + esc(it.url) + '" target="_blank" rel="noopener"><span class="res-pub">' + esc(it.pub) +
          '</span><span class="res-title">' + esc(it.title) + '</span><span class="res-go">↗</span></a>';
      }).join("") + "</div>";
    }).join("") : empty("No resources listed.");
  }
  function openFromHash() {
    var el = location.hash && document.getElementById(location.hash.slice(1));
    if (el && el.tagName === "DETAILS") { el.open = true; el.scrollIntoView(); }
  }
  window.addEventListener("hashchange", openFromHash);
  document.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest('a[href^="#"]');
    if (!a) return;
    var el = document.getElementById(a.getAttribute("href").slice(1));
    if (el && el.tagName === "DETAILS") el.open = true;
  });

  // ---------- announcements ----------
  function renderAnnouncements() {
    var t = today();
    var list = arr(D.announcements).filter(function (a) {
      var exp = parseDate(a.expires);
      return !exp || exp >= t;
    }).sort(function (a, b) {
      if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
      return String(b.date).localeCompare(String(a.date));
    });
    $("announcementsBody").innerHTML = list.length ? list.map(function (a) {
      var pr = ["high", "normal", "low"].indexOf(a.priority) >= 0 ? a.priority : "normal";
      return '<div class="card ' + pr + '"><h4>' + (pr === "high" ? "🚨 " : "") + esc(a.title) +
        (a.pinned ? '<span class="pin">PINNED</span>' : "") + '</h4><div class="meta">' + fmtDate(a.date, true) +
        "</div><p>" + esc(a.body) + "</p></div>";
    }).join("") : empty("No announcements right now.");
  }

  // ---------- calendar ----------
  function eventCovers(ev, d) {
    var s = parseDate(ev.date); if (!s) return false;
    var e = parseDate(ev.endDate) || s;
    return d >= s && d <= e;
  }
  function eventCard(ev) {
    var d = parseDate(ev.date);
    var range = ev.endDate ? " – " + fmtDate(ev.endDate) : "";
    return '<div class="card event"><div class="datebox"><div class="m">' + (d ? MONTHS[d.getMonth()] : "") + '</div><div class="d">' +
      (d ? d.getDate() : "?") + "</div></div><div><h4>" + esc(ev.title) + " " + (ev.category ? '<span class="tag' + (/no\s*(pt|class)/i.test(ev.category) ? " stop" : "") + '">' + esc(ev.category) + "</span>" : "") +
      '</h4><div class="meta">' + fmtDate(ev.date, true) + range + (ev.time ? " · " + esc(ev.time) : "") + (ev.location ? " · 📍 " + esc(ev.location) : "") +
      "</div>" + (ev.details ? "<div>" + esc(ev.details) + "</div>" : "") + "</div></div>";
  }
  function renderUpcoming() {
    var t = today();
    var list = arr(D.events).filter(function (ev) {
      var end = parseDate(ev.endDate) || parseDate(ev.date);
      return end && end >= t;
    }).sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
    var html = list.length ? list.slice(0, 6).map(eventCard).join("") : empty("No upcoming events on the calendar.");
    if (list.length > 6) html += '<details class="expand"><summary>📋 All upcoming events (' + list.length + ') <span class="hint">tap to expand</span></summary><div class="stack">' +
      list.slice(6).map(eventCard).join("") + "</div></details>";
    $("upcomingBody").innerHTML = html;
  }
  function renderCalendar() {
    if (!state.calMonth) { var t0 = today(); state.calMonth = new Date(t0.getFullYear(), t0.getMonth(), 1); }
    var m = state.calMonth, t = today();
    $("calTitle").textContent = MONTHS_LONG[m.getMonth()] + " " + m.getFullYear();
    var start = new Date(m); start.setDate(1 - m.getDay());
    var html = DOW.map(function (d) { return '<div class="dow">' + d + "</div>"; }).join("");
    for (var i = 0; i < 42; i++) {
      var d = new Date(start); d.setDate(start.getDate() + i);
      var has = arr(D.events).some(function (ev) { return eventCovers(ev, d); });
      var cls = "cell" + (d.getMonth() !== m.getMonth() ? " other" : "") + (+d === +t ? " today" : "") +
        (has ? " has" : "") + (state.calSel === ymd(d) ? " sel" : "");
      html += '<div class="' + cls + '" data-date="' + ymd(d) + '">' + d.getDate() + "</div>";
    }
    $("calGrid").innerHTML = html;
    renderDayDetail();
  }
  function renderDayDetail() {
    var el = $("calDayDetail");
    if (!state.calSel) { el.innerHTML = '<p class="muted small">Tap a highlighted day to see its events.</p>'; return; }
    var d = parseDate(state.calSel);
    var list = arr(D.events).filter(function (ev) { return eventCovers(ev, d); });
    el.innerHTML = list.length ? list.map(eventCard).join("") : empty("Nothing scheduled on " + fmtDate(state.calSel, true) + ".");
  }

  // ---------- weekly plans (PT & lab) ----------
  function weekOptions(list) {
    return arr(list).slice().sort(function (a, b) { return String(b.weekOf).localeCompare(String(a.weekOf)); })
      .map(function (w) { return { value: w.weekOf, label: "Week of " + fmtDate(w.weekOf) + (w.theme ? " · " + w.theme : w.title ? " · " + w.title : "") }; });
  }
  function bestWeek(list) {
    // Current week if it exists, else the next upcoming week, else the most recent.
    var mon = ymd(mondayOf(today()));
    var weeks = arr(list).map(function (w) { return String(w.weekOf); }).sort();
    if (weeks.indexOf(mon) >= 0) return mon;
    var next = weeks.find(function (w) { return w > mon; });
    return next || weeks[weeks.length - 1];
  }
  function isThisWeek(weekOf) { return weekOf === ymd(mondayOf(today())); }

  function renderPT() {
    var sel = $("ptWeek");
    if (!state.ptWeek) state.ptWeek = bestWeek(D.pt);
    fillSelect(sel, weekOptions(D.pt));
    if (state.ptWeek) sel.value = state.ptWeek;
    var w = arr(D.pt).find(function (x) { return x.weekOf === sel.value; });
    if (!w) { $("ptBody").innerHTML = empty("No PT plan posted yet."); return; }
    var html = "<h3>" + esc(w.theme || "PT Plan") + (isThisWeek(w.weekOf) ? '<span class="today-badge">THIS WEEK</span>' : "") + "</h3>";
    html += '<div class="cards">' + arr(w.days).map(function (d) {
      return '<div class="card"><h4>' + esc(d.day) + (d.focus ? ' <span class="tag">' + esc(d.focus) + "</span>" : "") + '</h4><div class="meta">' +
        [d.time, d.location ? "📍 " + d.location : ""].filter(Boolean).map(esc).join(" · ") + '</div><ul class="plan">' +
        arr(d.plan).map(function (p) { return "<li>" + esc(p) + "</li>"; }).join("") + "</ul></div>";
    }).join("") + "</div>";
    if (w.notes) html += '<p class="muted">📝 ' + esc(w.notes) + "</p>";
    $("ptBody").innerHTML = html;
  }

  function renderLab() {
    var sel = $("labWeek");
    if (!state.labWeek) state.labWeek = bestWeek(D.lab);
    fillSelect(sel, weekOptions(D.lab));
    if (state.labWeek) sel.value = state.labWeek;
    var w = arr(D.lab).find(function (x) { return x.weekOf === sel.value; });
    if (!w) { $("labBody").innerHTML = empty("No lab plan posted yet."); return; }
    var facts = [
      ["📅 Date", w.date ? fmtDate(w.date, true) : ""], ["⏰ Time", w.time], ["📍 Location", w.location],
      ["👕 Uniform", w.uniform], ["🎖️ OIC", w.oic]
    ].filter(function (f) { return f[1]; });
    var html = "<h3>" + esc(w.title || "Lab") + (isThisWeek(w.weekOf) ? '<span class="today-badge">THIS WEEK</span>' : "") + "</h3>";
    if (facts.length) html += '<div class="cards">' + facts.map(function (f) {
      return '<div class="card"><div class="meta">' + f[0] + "</div><h4>" + esc(f[1]) + "</h4></div>";
    }).join("") + "</div>";
    if (arr(w.objectives).length) html += '<h3 class="mini" style="margin-top:14px">Objectives</h3><ul class="plan">' +
      w.objectives.map(function (o) { return "<li>" + esc(o) + "</li>"; }).join("") + "</ul>";
    if (arr(w.schedule).length) html += '<details class="expand" open><summary>🕐 Timeline <span class="hint">tap to expand</span></summary><div class="table-wrap"><table><tr><th>Time</th><th class="wrap">Event</th></tr>' +
      w.schedule.map(function (s) { return "<tr><td>" + esc(s.time) + '</td><td class="wrap">' + esc(s.event) + "</td></tr>"; }).join("") + "</table></div></details>";
    if (arr(w.bring).length) html += '<p><strong>🎒 Bring:</strong> ' + w.bring.map(esc).join(", ") + "</p>";
    if (w.notes) html += '<p class="muted">📝 ' + esc(w.notes) + "</p>";
    $("labBody").innerHTML = html;
  }

  // ---------- battle rhythm ----------
  function renderRhythm() {
    var r = D.rhythm || {};
    var todayName = DAY_ORDER[(today().getDay() + 6) % 7];
    var days = arr(r.days).slice().sort(function (a, b) { return DAY_ORDER.indexOf(a.day) - DAY_ORDER.indexOf(b.day); });
    var html = r.effective ? '<p class="muted small">Effective: ' + esc(r.effective) + "</p>" : "";
    html += '<div class="table-wrap"><table><tr><th>Day</th><th>Time</th><th class="wrap">Event</th><th>Who</th><th>Where</th></tr>';
    days.forEach(function (d) {
      var items = arr(d.items).slice().sort(function (a, b) { return String(a.time).localeCompare(String(b.time)); });
      var label = "<strong>" + esc(d.day) + "</strong>" + (d.day === todayName ? '<span class="today-badge">TODAY</span>' : "");
      if (!items.length) { html += "<tr><td>" + label + '</td><td colspan="4" class="muted">—</td></tr>'; return; }
      items.forEach(function (it, i) {
        html += "<tr><td>" + (i === 0 ? label : "") + "</td><td>" + esc(it.time) + '</td><td class="wrap">' + esc(it.event) +
          "</td><td>" + esc(it.who) + "</td><td>" + esc(it.location) + "</td></tr>";
      });
    });
    html += "</table></div>";
    if (r.notes) html += '<p class="muted small">📝 ' + esc(r.notes) + "</p>";
    $("rhythmBody").innerHTML = html;
  }

  // ---------- AFT ----------
  var AFT_MIN = 60; // minimum points per event
  function aftTotal(res, events) {
    return events.reduce(function (s, e) { var p = res[e.key] && +res[e.key].pts; return s + (isFinite(p) ? p : 0); }, 0);
  }
  function ptsCell(r) {
    if (!r) return "<td>—</td>";
    var pts = +r.pts;
    return "<td>" + esc(r.raw) + ' <span class="' + (isFinite(pts) && pts < AFT_MIN ? "fail" : "muted") + '">(' + esc(r.pts) + ")</span></td>";
  }
  function setupAftPicker() {
    var a = D.aft || {}, mode = $("aftMode").value, opts;
    var tests = arr(a.tests).slice().sort(function (x, y) { return String(y.date).localeCompare(String(x.date)); });
    if (mode === "test") {
      $("aftPickLabel").textContent = "Test";
      opts = tests.map(function (t) { return { value: t.date + "|" + t.label, label: fmtDate(t.date) + " · " + (t.label || "AFT") }; });
    } else if (mode === "cadet") {
      $("aftPickLabel").textContent = "Cadet";
      opts = arr(D.cadets).map(function (c) { return { value: c.id, label: c.name + (c.msLevel ? " (" + c.msLevel + ")" : "") }; });
    } else {
      $("aftPickLabel").textContent = "Event";
      opts = [{ value: "total", label: "Total score" }].concat(arr(a.events).map(function (e) { return { value: e.key, label: e.name }; }));
    }
    fillSelect($("aftPick"), opts, true);
  }
  function renderAft() {
    var a = D.aft || {}, events = arr(a.events), mode = $("aftMode").value, pick = $("aftPick").value;
    $("aftNote").textContent = (a.note || "") + " Points in (parentheses); red = below " + AFT_MIN + ".";
    var head = events.map(function (e) { return "<th>" + esc(e.name) + "</th>"; }).join("");
    var html = "";
    if (mode === "test") {
      var t = arr(a.tests).find(function (x) { return x.date + "|" + x.label === pick; });
      if (!t) { $("aftBody").innerHTML = empty("No AFT results yet."); return; }
      var rows = arr(t.results).slice().sort(function (x, y) { return aftTotal(y, events) - aftTotal(x, events); });
      html = '<p class="muted small">' + fmtDate(t.date, true) + (t.type ? ' · <span class="tag">' + esc(t.type) + "</span>" : "") +
        '</p><div class="table-wrap"><table><tr><th>Cadet</th>' + head + "<th>Total</th></tr>" +
        rows.map(function (r, i) {
          return '<tr class="rank' + (i + 1) + '"><td>' + esc(cadetName(r.cadet)) + "</td>" + events.map(function (e) { return ptsCell(r[e.key]); }).join("") +
            '<td class="total">' + aftTotal(r, events) + "</td></tr>";
        }).join("") + "</table></div>";
    } else if (mode === "cadet") {
      var hist = arr(a.tests).map(function (t) {
        var r = arr(t.results).find(function (x) { return x.cadet === pick; });
        return r ? { t: t, r: r } : null;
      }).filter(Boolean).sort(function (x, y) { return String(y.t.date).localeCompare(String(x.t.date)); });
      if (!hist.length) { $("aftBody").innerHTML = empty("No AFT results for this cadet yet."); return; }
      html = '<div class="table-wrap"><table><tr><th>Test</th>' + head + "<th>Total</th></tr>" +
        hist.map(function (h) {
          return "<tr><td>" + fmtDate(h.t.date) + '<br><span class="muted small">' + esc(h.t.label) + "</span></td>" +
            events.map(function (e) { return ptsCell(h.r[e.key]); }).join("") + '<td class="total">' + aftTotal(h.r, events) + "</td></tr>";
        }).join("") + "</table></div>";
    } else {
      // Leaderboard: each cadet's best result for the chosen event across all tests.
      var best = {};
      arr(a.tests).forEach(function (t) {
        arr(t.results).forEach(function (r) {
          var score = pick === "total" ? aftTotal(r, events) : (r[pick] ? +r[pick].pts : NaN);
          if (!isFinite(score)) return;
          if (!best[r.cadet] || score > best[r.cadet].score) best[r.cadet] = { score: score, raw: pick === "total" ? "" : r[pick].raw, date: t.date };
        });
      });
      var lb = Object.keys(best).map(function (k) { return { id: k, b: best[k] }; }).sort(function (x, y) { return y.b.score - x.b.score; });
      if (!lb.length) { $("aftBody").innerHTML = empty("No results yet."); return; }
      html = '<div class="table-wrap"><table><tr><th>Cadet</th>' + (pick === "total" ? "" : "<th>Result</th>") + "<th>Points</th><th>Date</th></tr>" +
        lb.map(function (x, i) {
          return '<tr class="rank' + (i + 1) + '"><td>' + esc(cadetName(x.id)) + "</td>" + (pick === "total" ? "" : "<td>" + esc(x.b.raw) + "</td>") +
            '<td class="total">' + x.b.score + "</td><td>" + fmtDate(x.b.date) + "</td></tr>";
        }).join("") + "</table></div>";
    }
    $("aftBody").innerHTML = html;
  }

  // ---------- named workouts ----------
  function setupWorkoutPickers() {
    var w = arr((D.workouts || {}).workouts);
    fillSelect($("woPick"), w.map(function (x, i) { return { value: String(i), label: x.name }; }), true);
    fillSelect($("woCadet"), [{ value: "", label: "All cadets (leaderboard)" }].concat(arr(D.cadets).map(function (c) { return { value: c.id, label: c.name }; })), true);
  }
  function renderWorkoutLibrary() {
    var list = arr((D.workouts || {}).workouts);
    $("woLibrary").innerHTML = list.map(function (w) {
      var lines = arr(w.details);
      var body = lines.length ? '<div class="wo-lines">' + lines.map(function (l) {
        l = String(l == null ? "" : l);
        if (!l.trim()) return '<div class="wo-gap"></div>';
        return /:$/.test(l.trim()) ? "<div><strong>" + esc(l) + "</strong></div>" : "<div>" + esc(l) + "</div>";
      }).join("") + "</div>" : empty("Details to be added.");
      return '<details class="expand"><summary>🏋️ ' + esc(w.name) + ' <span class="hint">tap to expand</span></summary>' +
        (w.description ? '<p class="muted">' + esc(w.description) + "</p>" : "") + body + "</details>";
    }).join("");
  }
  function cadetMs(id) {
    var c = arr(D.cadets).find(function (x) { return x.id === id; });
    return c ? c.msLevel || "" : "";
  }
  function fmtSecs(n) {
    n = Math.round(n); var h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), sec = n % 60;
    return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(sec).padStart(2, "0");
  }
  function renderWorkouts() {
    var list = arr((D.workouts || {}).workouts), wo = list[+$("woPick").value], who = $("woCadet").value;
    if (!wo) { $("woBody").innerHTML = empty("No named workouts yet."); return; }
    var lower = !!wo.lowerIsBetter, cols = arr(wo.columns);
    function better(a, b) { // true if result a beats b
      if (!!a.incomplete !== !!b.incomplete) return !a.incomplete;
      var x = toNum(a.result), y = toNum(b.result);
      return lower ? x < y : x > y;
    }
    var rows = arr(wo.results).filter(function (r) { return isFinite(toNum(r.result)) && (!who || r.cadet === who); });
    if (who) rows.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    else {
      var best = {};
      rows.forEach(function (r) { if (!best[r.cadet] || better(r, best[r.cadet])) best[r.cadet] = r; });
      rows = Object.keys(best).map(function (k) { return best[k]; }).sort(function (a, b) { return better(a, b) ? -1 : better(b, a) ? 1 : 0; });
    }
    var scoring = wo.unit || wo.scoreType;
    var dates = arr(wo.results).map(function (r) { return r.date; }).filter(Boolean).sort();
    var html = '<div class="card" style="margin-bottom:10px"><h4>' + esc(wo.name) + " results</h4>" +
      '<div class="meta">' + (scoring ? "Scored by " + esc(scoring) + " · " + (lower ? "lower is better" : "higher is better") : "Scoring to be added") +
      (dates.length && !who ? " · last tested " + fmtDate(dates[dates.length - 1]) : "") + "</div></div>";
    if (!who && rows.length) {
      // average of complete results by MS level (cadre excluded)
      var groups = {}, all = [];
      rows.forEach(function (r) {
        var ms = cadetMs(r.cadet), v = toNum(r.result);
        if (r.incomplete || ms === "Cadre" || !isFinite(v)) return;
        all.push(v); (groups[ms] = groups[ms] || []).push(v);
      });
      var avg = function (xs) { return fmtSecs(xs.reduce(function (s, x) { return s + x; }, 0) / xs.length); };
      if (all.length && String(wo.scoreType).toLowerCase() === "time") {
        html += '<div class="lead-summary wo-avg"><div class="card"><div class="meta">Cadet avg</div><h4>' + avg(all) + "</h4></div>" +
          ["MS IV", "MS III", "MS II", "MS I"].filter(function (k) { return groups[k]; }).map(function (k) {
            return '<div class="card"><div class="meta">' + k + " avg</div><h4>" + avg(groups[k]) + "</h4></div>";
          }).join("") + "</div>";
      }
    }
    if (!rows.length) html += empty(who ? "No results for this cadet yet." : "No results yet.");
    else {
      var rank = 0;
      html += '<div class="table-wrap"><table><tr>' + (who ? "<th>Date</th>" : "<th>Name</th><th>MS</th>") + "<th>Result</th>" +
        cols.map(function (c) { return "<th>" + esc(c) + "</th>"; }).join("") + '<th class="wrap">Notes</th></tr>' +
        rows.map(function (r) {
          var cadre = cadetMs(r.cadet) === "Cadre";
          var cls = !who && !cadre && !r.incomplete ? "rank" + (++rank) : "";
          return '<tr class="' + cls + (cadre ? " cadre" : "") + '">' +
            (who ? "<td>" + fmtDate(r.date) + "</td>" : "<td>" + esc(cadetName(r.cadet)) + "</td><td>" + esc(cadetMs(r.cadet).replace("MS ", "")) + "</td>") +
            '<td class="total">' + esc(r.result) + "</td>" +
            cols.map(function (c) { return "<td>" + esc((r.parts || {})[c] || "") + "</td>"; }).join("") +
            '<td class="wrap">' + esc(r.notes) + "</td></tr>";
        }).join("") + "</table></div>";
    }
    $("woBody").innerHTML = html;
  }

  // ---------- recruiting leads ----------
  var CLOSED = ["contracted", "not interested"];
  function setupLeadPickers() {
    var L = D.leads || {}, leads = arr(L.leads);
    var statuses = arr(L.statuses).length ? arr(L.statuses) : [];
    leads.forEach(function (x) { if (x.status && statuses.indexOf(x.status) < 0) statuses.push(x.status); });
    fillSelect($("leadStatus"), [{ value: "__open", label: "All open leads" }, { value: "", label: "All leads" }]
      .concat(statuses.map(function (st) { return { value: st, label: st }; })), true);
    var owners = [];
    leads.forEach(function (x) { if (x.owner && owners.indexOf(x.owner) < 0) owners.push(x.owner); });
    fillSelect($("leadOwner"), [{ value: "", label: "Everyone" }].concat(owners.sort().map(function (o) { return { value: o, label: o }; })), true);
  }
  function renderLeads() {
    var L = D.leads || {}, leads = arr(L.leads), st = $("leadStatus").value, ow = $("leadOwner").value;
    var counts = {};
    leads.forEach(function (x) { var k = x.status || "New"; counts[k] = (counts[k] || 0) + 1; });
    var open = leads.filter(function (x) { return CLOSED.indexOf(String(x.status || "").toLowerCase()) < 0; }).length;
    $("leadsSummary").innerHTML = '<div class="card"><div class="meta">Open leads</div><h4>' + open + '</h4></div>' +
      '<div class="card"><div class="meta">Contracted</div><h4>' + (counts["Contracted"] || 0) + "</h4></div>" +
      '<div class="card"><div class="meta">Total</div><h4>' + leads.length + "</h4></div>";
    var rows = leads.filter(function (x) {
      var s = String(x.status || "");
      if (st === "__open" && CLOSED.indexOf(s.toLowerCase()) >= 0) return false;
      if (st && st !== "__open" && s !== st) return false;
      return !ow || x.owner === ow;
    }).sort(function (a, b) { return String(a.nextDate || "9999").localeCompare(String(b.nextDate || "9999")); });
    if (!rows.length) { $("leadsBody").innerHTML = empty(leads.length ? "No leads match this filter." : "No leads yet."); return; }
    $("leadsBody").innerHTML = '<div class="cards">' + rows.map(function (x) {
      var low = String(x.status || "").toLowerCase(), closed = CLOSED.indexOf(low) >= 0;
      return '<div class="card"><h4>' + esc(x.name) + ' <span class="tag' + (low === "contracted" ? " win" : closed ? " off" : "") + '">' + esc(x.status || "New") +
        '</span></h4><div class="meta">' + [x.source ? "Source: " + esc(x.source) : "", x.owner ? "Owner: " + esc(x.owner) : ""].filter(Boolean).join(" · ") + "</div>" +
        (x.nextStep ? "<div>➡️ " + esc(x.nextStep) + (x.nextDate ? ' <span class="muted small">by ' + fmtDate(x.nextDate) + "</span>" : "") + "</div>" : "") + "</div>";
    }).join("") + "</div>";
  }

  // ---------- PT check-in ----------
  // The page only collects the location. The Google Apps Script set in
  // settings.json "checkin.url" decides whether the check-in counts and keeps
  // the attendance in a private Google Sheet. See checkin/SETUP.md.
  var ck = { status: null, busy: false };
  function ckUrl() { var c = (D.settings || {}).checkin || {}; return String(c.url || "").trim(); }
  function ckStore(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } return null; }
  function ckDevice() {
    var id = ckStore("ckDevice");
    if (!id) {
      id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2);
      ckStore("ckDevice", id);
    }
    return id;
  }
  function ckMsg(kind, text) { $("checkinResult").innerHTML = '<div class="ck-msg ' + kind + '">' + esc(text) + "</div>"; }
  function renderCheckin() {
    var url = ckUrl();
    var list = arr(D.cadets).filter(function (c) { return String(c.msLevel || "").toLowerCase() !== "cadre"; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
    fillSelect($("checkinCadet"), [{ value: "", label: "Select your name…" }].concat(list.map(function (c) {
      return { value: c.id, label: c.name + (c.msLevel ? " (" + c.msLevel + ")" : "") };
    })), true);
    var saved = ckStore("ckCadet");
    if (!$("checkinCadet").value && saved && list.some(function (c) { return c.id === saved; })) $("checkinCadet").value = saved;
    if (!url) {
      $("checkinStatus").textContent = "Check-in isn't switched on yet.";
      $("checkinBtn").disabled = true;
      return;
    }
    $("checkinBtn").disabled = ck.busy;
    fetch(url + (url.indexOf("?") >= 0 ? "&" : "?") + "t=" + Date.now()).then(function (r) { return r.json(); }).then(function (st) {
      ck.status = st;
      var days = arr(st.days).map(function (d) { return d.charAt(0).toUpperCase() + d.slice(1); }).join("/");
      $("checkinStatus").textContent = !st.configured ? "Check-in isn't set up yet." :
        !st.on ? "Check-in is switched off today." :
        st.inWindow ? "Check-in is OPEN now (" + st.window + "). Be within " + st.radius + " m of " + (arr(st.sites).length ? arr(st.sites).join(" / ") : "the PT site") + "." :
        "Check-in opens " + days + " " + st.window + ".";
      $("checkinCodeWrap").style.display = st.codeRequired === false ? "none" : "";
      $("checkinHint").innerHTML = st.inWindow ? '<span class="ck-open">Open now</span>' : "tap to expand";
      if (st.inWindow && !ck.autoOpened) { ck.autoOpened = true; $("checkin").open = true; }
    }).catch(function () { $("checkinStatus").textContent = "Couldn't reach the check-in server. You can still try below."; });
  }
  function doCheckin() {
    var url = ckUrl();
    var sel = $("checkinCadet");
    if (!url || ck.busy) return;
    if (!sel.value) { ckMsg("bad", "Pick your name first."); return; }
    if (!navigator.geolocation) { ckMsg("bad", "This browser can't share location. Try Safari or Chrome."); return; }
    ckStore("ckCadet", sel.value);
    ck.busy = true; $("checkinBtn").disabled = true;
    ckMsg("info", "📡 Getting your location… allow it if your phone asks.");
    function done() { ck.busy = false; $("checkinBtn").disabled = false; }
    navigator.geolocation.getCurrentPosition(function (pos) {
      ckMsg("info", "Sending check-in…");
      var body = {
        cadet: sel.value, name: cadetName(sel.value), code: $("checkinCode").value.trim(), device: ckDevice(),
        lat: pos.coords.latitude, lng: pos.coords.longitude, acc: pos.coords.accuracy
      };
      // text/plain avoids a CORS preflight, which Apps Script can't answer.
      fetch(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) })
        .then(function (r) { return r.json(); })
        .then(function (res) { ckMsg(res.ok ? "ok" : "bad", res.message || (res.ok ? "Checked in." : "Check-in failed.")); if (res.ok) $("checkinCode").value = ""; })
        .catch(function () { ckMsg("bad", "Couldn't reach the check-in server. Check your signal and try again."); })
        .then(done);
    }, function (err) {
      ckMsg("bad", err && err.code === 1 ?
        "Location is blocked. Turn on Location for your browser (iPhone: Settings > Privacy > Location Services > Safari Websites), then try again." :
        "Couldn't get your location. Step outside, wait a few seconds, and try again.");
      done();
    }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
  }

  // ---------- loading ----------
  var SECTIONS = [
    { keys: ["settings"], el: "contactsBody", fn: renderSettings },
    { keys: ["settings", "cadets"], el: "checkinResult", fn: renderCheckin },
    { keys: ["announcements"], el: "announcementsBody", fn: renderAnnouncements },
    { keys: ["leaders"], el: "leadersBody", fn: renderLeaders },
    { keys: ["resources"], el: "resourcesBody", fn: renderResources },
    { keys: ["leads"], el: "leadsBody", fn: function () { setupLeadPickers(); renderLeads(); } },
    { keys: ["events"], el: "upcomingBody", fn: function () { renderUpcoming(); renderCalendar(); } },
    { keys: ["pt"], el: "ptBody", fn: renderPT },
    { keys: ["lab"], el: "labBody", fn: renderLab },
    { keys: ["rhythm"], el: "rhythmBody", fn: renderRhythm },
    { keys: ["aft", "cadets"], el: "aftBody", fn: function () { setupAftPicker(); renderAft(); } },
    { keys: ["workouts", "cadets"], el: "woBody", fn: function () { renderWorkoutLibrary(); setupWorkoutPickers(); renderWorkouts(); } }
  ];

  function loadAll() {
    var keys = Object.keys(FILES);
    return Promise.all(keys.map(function (k) {
      return load(k).then(function (v) { D[k] = v; return null; }, function (e) { D[k] = undefined; return { key: k, e: e }; });
    })).then(function (errs) {
      var failed = {};
      errs.filter(Boolean).forEach(function (x) { failed[x.key] = x.e; });
      SECTIONS.forEach(function (s) {
        var bad = s.keys.find(function (k) { return failed[k]; });
        try {
          if (bad) throw failed[bad];
          s.fn();
        } catch (e) {
          errBox($(s.el), bad ? FILES[bad] : s.keys.map(function (k) { return FILES[k]; }).join(", "), e);
          if (window.console) console.error(e);
        }
      });
      var n = new Date();
      $("lastUpdated").textContent = "Updated " + n.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) + " · auto-refreshes";
    });
  }

  function safe(fn) { return function (ev) { try { fn(ev); } catch (e) { console.error(e); } }; }
  $("calPrev").addEventListener("click", safe(function () { state.calMonth.setMonth(state.calMonth.getMonth() - 1); renderCalendar(); }));
  $("calNext").addEventListener("click", safe(function () { state.calMonth.setMonth(state.calMonth.getMonth() + 1); renderCalendar(); }));
  $("calGrid").addEventListener("click", safe(function (ev) {
    var c = ev.target.closest(".cell"); if (!c) return;
    state.calSel = c.getAttribute("data-date"); renderCalendar();
  }));
  $("ptWeek").addEventListener("change", safe(function () { state.ptWeek = $("ptWeek").value; renderPT(); }));
  $("labWeek").addEventListener("change", safe(function () { state.labWeek = $("labWeek").value; renderLab(); }));
  $("aftMode").addEventListener("change", safe(function () { setupAftPicker(); renderAft(); }));
  $("aftPick").addEventListener("change", safe(renderAft));
  $("woPick").addEventListener("change", safe(renderWorkouts));
  $("woCadet").addEventListener("change", safe(renderWorkouts));
  $("leadStatus").addEventListener("change", safe(renderLeads));
  $("leadOwner").addEventListener("change", safe(renderLeads));
  $("checkinBtn").addEventListener("click", safe(doCheckin));

  loadAll().then(function () {
    openFromHash();
    var mins = +((D.settings || {}).autoRefreshMinutes) || 10;
    setInterval(loadAll, Math.max(1, mins) * 60 * 1000);
  });
})();
