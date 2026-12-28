"use strict";
const APP_VERSION = "1.4.0";
const NSETS = 5;
const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, "0");
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const todayKey = () => keyOf(new Date());
const nowIso = () => new Date().toISOString();
const WD = ["So","Mo","Di","Mi","Do","Fr","Sa"];
const MONTHS = ["Januar","Februar","März","April","Mai","Juni","Juli","August","September","Oktober","November","Dezember"];
const fmtLong = (d) => `${WD[d.getDay()]}, ${d.getDate()}. ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
const fmtShort = (d) => `${d.getDate()}.${d.getMonth() + 1}.`;
const fmtTime = (iso) => { const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const nf = new Intl.NumberFormat("de-DE");
const KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const AT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
// true inside the Android app (Capacitor), false in the browser / PWA
const IS_NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());

/* =====================================================================
   Local store (always the source the UI renders from)
   days:  { "YYYY-MM-DD": { sets:[5], total, u:isoTimestamp, g:dayGoalAtSave } }
   tomb:  { "YYYY-MM-DD": isoTimestamp }   deleted days, so deletes sync too
   goal:  { v, u }
   pending: { "YYYY-MM-DD": true }          days not yet sent to Turso
   goalPending: bool
   set:   { key: { v, u } }                 further synced settings (weekGoal, seen)
   setPending: { key: true }
   weights: { id: { at:"YYYY-MM-DDTHH:MM" (Ortszeit), g:Gramm, u } }   wTomb / wPending wie tomb / pending
   runs: { id: { d:"YYYY-MM-DD", s:Sekunden, m:Meter, inc:Zehntel-%, kcal, g:Tagesziel, u } }   rTomb / rPending ebenso
   ===================================================================== */
const STORE_KEY = "burpee.store.v1";
const CFG_KEY = "burpee.sync.v1";
let store = loadStore();
let cfg = loadCfg();

function loadStore() {
  const empty = { days: {}, tomb: {}, goal: { v: 0, u: "" }, pending: {}, goalPending: false, set: {}, setPending: {}, weights: {}, wTomb: {}, wPending: {}, runs: {}, rTomb: {}, rPending: {}, lastSync: "" };
  try { const s = JSON.parse(localStorage.getItem(STORE_KEY)); return s && s.days ? Object.assign(empty, s) : empty; }
  catch (e) { return empty; }
}
function persist() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); }
  catch (e) { setStatus("Speicher auf dem Gerät ist voll oder gesperrt.", "err"); }
  document.dispatchEvent(new Event("burpee:changed")); // native.js plans reminders from this
}
function loadCfg() { try { return JSON.parse(localStorage.getItem(CFG_KEY)) || null; } catch (e) { return null; } }
function saveCfg(c) { cfg = c; try { c ? localStorage.setItem(CFG_KEY, JSON.stringify(c)) : localStorage.removeItem(CFG_KEY); } catch (e) {} }

const cleanSets = (arr) => Array.from({ length: NSETS }, (_, i) => Math.max(0, Math.min(999, Math.round(Number((arr || [])[i]) || 0))));
const days = () => store.days;
const runRate = () => { const v = Number(getSetting("runRate", 1)); return v >= 0 && v <= 20 ? v : 1; }; // Burpees pro Laufminute
const train = () => Runs.merge(store.days, store.runs, runRate()); // Trainingstage: Burpees + Läufe, für Serie, Ziele, Punkte
const goal = () => store.goal.v || 0;

function putDay(k, sets) {
  const s = cleanSets(sets), total = s.reduce((a, b) => a + b, 0), u = nowIso();
  if (total > 0) { store.days[k] = { sets: s, total, u, g: goal() }; delete store.tomb[k]; }
  else { delete store.days[k]; store.tomb[k] = u; }
  store.pending[k] = true; persist(); scheduleSync();
}
function setGoal(v) { store.goal = { v, u: nowIso() }; store.goalPending = true; persist(); scheduleSync(); }
// Generic synced setting (value is any JSON). Last write wins, like days.
const getSetting = (key, dflt) => (store.set[key] ? store.set[key].v : dflt);
function setSetting(key, v) { store.set[key] = { v, u: nowIso() }; store.setPending[key] = true; persist(); scheduleSync(); }
const weekGoal = () => Number(getSetting("weekGoal", 0)) || 0;
// Verlauf des Wochenziels [[datum, ziel], …], damit alte Wochen an ihrem damaligen Ziel gemessen werden
function setWeekGoal(v) {
  const tk = todayKey(), old = weekGoal();
  const log = getSetting("weekGoalLog", null) || (old ? [["", old]] : []);
  setSetting("weekGoalLog", [...log.filter(e => e[0] !== tk), [tk, v]]);
  setSetting("weekGoal", v);
}
function weekGoalFor(monday) {
  const sun = keyOf(addDays(fromKey(monday), 6)), log = getSetting("weekGoalLog", null);
  if (!log || !log.length) return weekGoal();
  return (log.filter(e => e[0] <= sun).at(-1) || log[0])[1];
}

function putWeight(id, at, grams) {
  store.weights[id] = { at, g: Math.round(grams), u: nowIso() }; delete store.wTomb[id];
  store.wPending[id] = true; persist(); scheduleSync();
}
function delWeight(id) { delete store.weights[id]; store.wTomb[id] = nowIso(); store.wPending[id] = true; persist(); scheduleSync(); }
const weightList = () => Object.entries(store.weights).map(([id, w]) => ({ id, at: w.at, g: w.g })).sort((a, b) => (a.at < b.at ? -1 : 1));

function putRun(id, d, r) {
  id ||= `${d}-${Math.random().toString(36).slice(2, 10)}`;
  store.runs[id] = { d, ...r, g: goal(), u: nowIso() }; delete store.rTomb[id];
  store.rPending[id] = true; persist(); scheduleSync();
}
function delRun(id) { delete store.runs[id]; store.rTomb[id] = nowIso(); store.rPending[id] = true; persist(); scheduleSync(); }
const runList = () => Object.entries(store.runs).map(([id, r]) => ({ id, ...r })).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.u < b.u ? -1 : 1));

/* =====================================================================
   Turso sync over the HTTP pipeline API (no library needed)
   ===================================================================== */
const httpUrl = (u) => u.trim().replace(/^libsql:\/\//i, "https://").replace(/\/+$/, "");
const toArg = (v) => v === null || v === undefined ? { type: "null" }
  : typeof v === "number" ? { type: "integer", value: String(Math.round(v)) } : { type: "text", value: String(v) };

async function turso(c, stmts) {
  let res;
  try {
    res = await fetch(httpUrl(c.url) + "/v2/pipeline", {
      method: "POST",
      headers: { "Authorization": "Bearer " + c.token.trim(), "Content-Type": "application/json" },
      body: JSON.stringify({ requests: [...stmts.map(s => ({ type: "execute", stmt: { sql: s.sql, args: (s.args || []).map(toArg) } })), { type: "close" }] }),
    });
  } catch (e) { const err = new Error(navigator.onLine ? "Datenbank nicht erreichbar. Stimmt die URL?" : "Offline"); err.offline = !navigator.onLine; throw err; }
  if (res.status === 401 || res.status === 403) throw new Error("Token ungültig oder abgelaufen.");
  if (res.status === 404) throw new Error("Datenbank nicht gefunden. Stimmt die URL?");
  if (!res.ok) throw new Error(`Datenbank antwortet mit Fehler ${res.status}.`);
  const j = await res.json();
  const out = [];
  for (const r of j.results.slice(0, stmts.length)) {
    if (r.type !== "ok") throw new Error("Datenbankfehler: " + ((r.error && r.error.message) || "unbekannt"));
    const res2 = r.response.result;
    out.push(res2.rows.map(row => Object.fromEntries(res2.cols.map((col, i) => [col.name, row[i] && row[i].type !== "null" ? row[i].value : null]))));
  }
  return out;
}

const SCHEMA = [
  { sql: "CREATE TABLE IF NOT EXISTS days (date TEXT PRIMARY KEY, sets TEXT NOT NULL, total INTEGER NOT NULL, updated_at TEXT NOT NULL, deleted INTEGER NOT NULL DEFAULT 0)" },
  { sql: "CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT, updated_at TEXT NOT NULL)" },
  // v1.3: Gewicht. Eigene Tabelle, ältere App-Versionen sehen sie einfach nicht.
  { sql: "CREATE TABLE IF NOT EXISTS weights (id TEXT PRIMARY KEY, at TEXT NOT NULL, grams INTEGER NOT NULL, updated_at TEXT NOT NULL, deleted INTEGER NOT NULL DEFAULT 0)" },
  // v1.4: Läufe. Nicht "runs": so heißt schon die Tabelle im Lauf-Dashboard. incline in Zehntel-Prozent
  { sql: "CREATE TABLE IF NOT EXISTS treadmill_runs (id TEXT PRIMARY KEY, date TEXT NOT NULL, seconds INTEGER NOT NULL, meters INTEGER NOT NULL, incline INTEGER NOT NULL DEFAULT 0, kcal INTEGER NOT NULL DEFAULT 0, goal INTEGER, updated_at TEXT NOT NULL, deleted INTEGER NOT NULL DEFAULT 0)" },
];
const UPSERT_RUN = "INSERT INTO treadmill_runs (id, date, seconds, meters, incline, kcal, goal, updated_at, deleted) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) " +
  "ON CONFLICT(id) DO UPDATE SET date = excluded.date, seconds = excluded.seconds, meters = excluded.meters, incline = excluded.incline, kcal = excluded.kcal, goal = excluded.goal, updated_at = excluded.updated_at, deleted = excluded.deleted " +
  "WHERE excluded.updated_at > treadmill_runs.updated_at";
const UPSERT_WEIGHT = "INSERT INTO weights (id, at, grams, updated_at, deleted) VALUES (?, ?, ?, ?, ?) " +
  "ON CONFLICT(id) DO UPDATE SET at = excluded.at, grams = excluded.grams, updated_at = excluded.updated_at, deleted = excluded.deleted " +
  "WHERE excluded.updated_at > weights.updated_at";
// v1.2: days.goal = daily goal that applied when the day was saved (NULL for older rows)
const MIGRATE_GOAL_COL = "ALTER TABLE days ADD COLUMN goal INTEGER";
const UPSERT_DAY = "INSERT INTO days (date, sets, total, updated_at, deleted, goal) VALUES (?, ?, ?, ?, ?, ?) " +
  "ON CONFLICT(date) DO UPDATE SET sets = excluded.sets, total = excluded.total, updated_at = excluded.updated_at, deleted = excluded.deleted, goal = excluded.goal " +
  "WHERE excluded.updated_at > days.updated_at";
const UPSERT_SETTING = "INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) " +
  "ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at WHERE excluded.updated_at > settings.updated_at";

let syncing = false, syncAgain = false, syncTimer = null, syncState = { kind: "local", text: "" };
function scheduleSync(delay = 600) { if (!cfg) { renderSync(); return; } clearTimeout(syncTimer); syncTimer = setTimeout(sync, delay); }

let schemaOk = false;
async function ensureSchema(c) {
  if (schemaOk) return;
  const cols = (await turso(c, [...SCHEMA, { sql: "PRAGMA table_info(days)" }])).at(-1);
  if (!cols.some(r => r.name === "goal")) {
    try { await turso(c, [{ sql: MIGRATE_GOAL_COL }]); }
    catch (e) { if (!/duplicate column/i.test(e.message)) throw e; } // another device was faster
  }
  schemaOk = true;
}
async function sync() {
  if (!cfg) return;
  if (syncing) { syncAgain = true; return; }
  syncing = true; setSync("busy", "Synchronisiere …");
  try { await ensureSchema(cfg); }
  catch (e) { syncing = false; setSync(e.offline ? "warn" : "err", e.offline ? "Offline. Wird später synchronisiert." : e.message); return; }
  // snapshot what we send, so edits made during the request stay pending
  const sent = {};
  const stmts = [];
  for (const k of Object.keys(store.pending)) {
    const d = store.days[k];
    if (d) { stmts.push({ sql: UPSERT_DAY, args: [k, JSON.stringify(d.sets), d.total, d.u, 0, d.g ?? null] }); sent[k] = d.u; }
    else if (store.tomb[k]) { stmts.push({ sql: UPSERT_DAY, args: [k, "[]", 0, store.tomb[k], 1, null] }); sent[k] = store.tomb[k]; }
    else delete store.pending[k];
  }
  const goalSent = store.goalPending ? store.goal.u : null;
  if (goalSent) stmts.push({ sql: UPSERT_SETTING, args: ["goal", String(store.goal.v), store.goal.u] });
  const setSent = {};
  for (const key of Object.keys(store.setPending)) {
    const e = store.set[key]; if (!e) { delete store.setPending[key]; continue; }
    stmts.push({ sql: UPSERT_SETTING, args: [key, JSON.stringify(e.v), e.u] }); setSent[key] = e.u;
  }
  const wSent = {};
  for (const id of Object.keys(store.wPending)) {
    const w = store.weights[id], t = store.wTomb[id];
    if (w) { stmts.push({ sql: UPSERT_WEIGHT, args: [id, w.at, w.g, w.u, 0] }); wSent[id] = w.u; }
    else if (t) { stmts.push({ sql: UPSERT_WEIGHT, args: [id, "", 0, t, 1] }); wSent[id] = t; }
    else delete store.wPending[id];
  }
  const rSent = {};
  for (const id of Object.keys(store.rPending)) {
    const r = store.runs[id], t = store.rTomb[id];
    if (r) { stmts.push({ sql: UPSERT_RUN, args: [id, r.d, r.s, r.m, r.inc, r.kcal, r.g ?? null, r.u, 0] }); rSent[id] = r.u; }
    else if (t) { stmts.push({ sql: UPSERT_RUN, args: [id, "", 0, 0, 0, 0, null, t, 1] }); rSent[id] = t; }
    else delete store.rPending[id];
  }
  const nPush = stmts.length;
  stmts.push({ sql: "SELECT date, sets, total, updated_at, deleted, goal FROM days" });
  stmts.push({ sql: "SELECT key, value, updated_at FROM settings" });
  stmts.push({ sql: "SELECT id, at, grams, updated_at, deleted FROM weights" });
  stmts.push({ sql: "SELECT id, date, seconds, meters, incline, kcal, goal, updated_at, deleted FROM treadmill_runs" });
  try {
    const res = await turso(cfg, stmts);
    const remoteDays = res[nPush], remoteSettings = res[nPush + 1], remoteWeights = res[nPush + 2], remoteRuns = res[nPush + 3];
    for (const [k, u] of Object.entries(sent)) { const cur = store.days[k] ? store.days[k].u : store.tomb[k]; if (cur === u) delete store.pending[k]; }
    if (goalSent && store.goal.u === goalSent) store.goalPending = false;
    for (const [key, u] of Object.entries(setSent)) if (store.set[key] && store.set[key].u === u) delete store.setPending[key];
    for (const [id, u] of Object.entries(wSent)) if ((store.weights[id] ? store.weights[id].u : store.wTomb[id]) === u) delete store.wPending[id];
    for (const [id, u] of Object.entries(rSent)) if ((store.runs[id] ? store.runs[id].u : store.rTomb[id]) === u) delete store.rPending[id];
    let changed = false;
    for (const r of remoteRuns) {
      const localU = store.runs[r.id] ? store.runs[r.id].u : (store.rTomb[r.id] || "");
      if (store.rPending[r.id] || r.updated_at <= localU) continue;
      const run = { d: r.date, s: Number(r.seconds), m: Number(r.meters), inc: Number(r.incline), kcal: Number(r.kcal), g: Number(r.goal) || 0, u: r.updated_at };
      if (Number(r.deleted)) { delete store.runs[r.id]; store.rTomb[r.id] = r.updated_at; }
      else if (Runs.valid(run)) { store.runs[r.id] = run; delete store.rTomb[r.id]; }
      else continue;
      changed = true;
    }
    for (const r of remoteWeights) {
      const localU = store.weights[r.id] ? store.weights[r.id].u : (store.wTomb[r.id] || "");
      if (store.wPending[r.id] || r.updated_at <= localU) continue;
      if (Number(r.deleted)) { delete store.weights[r.id]; store.wTomb[r.id] = r.updated_at; }
      else if (AT_RE.test(r.at) && Number(r.grams) > 0) { store.weights[r.id] = { at: r.at, g: Number(r.grams), u: r.updated_at }; delete store.wTomb[r.id]; }
      else continue;
      changed = true;
    }
    for (const r of remoteDays) {
      if (!KEY_RE.test(r.date) || store.pending[r.date]) continue;
      const localU = store.days[r.date] ? store.days[r.date].u : (store.tomb[r.date] || "");
      if (r.updated_at <= localU) continue;
      if (Number(r.deleted)) { delete store.days[r.date]; store.tomb[r.date] = r.updated_at; }
      else { let s; try { s = JSON.parse(r.sets); } catch (e) { s = []; } const sets = cleanSets(s), total = sets.reduce((a, b) => a + b, 0);
        if (total > 0) { const g = r.goal === null || r.goal === undefined ? undefined : Number(r.goal);
          store.days[r.date] = { sets, total, u: r.updated_at, ...(g === undefined ? {} : { g }) }; delete store.tomb[r.date]; } }
      changed = true;
    }
    for (const r of remoteSettings) {
      if (r.key === "goal") {
        if (!store.goalPending && r.updated_at > (store.goal.u || "")) { store.goal = { v: Number(r.value) || 0, u: r.updated_at }; changed = true; }
        continue;
      }
      if (store.setPending[r.key] || r.updated_at <= ((store.set[r.key] || {}).u || "")) continue;
      let v; try { v = JSON.parse(r.value); } catch (e) { continue; }
      store.set[r.key] = { v, u: r.updated_at }; changed = true;
    }
    store.lastSync = nowIso(); persist();
    setSync("ok", "Synchronisiert " + fmtTime(store.lastSync));
    if (changed) { if (!dirty) loadForm(); renderAll(); }
  } catch (e) {
    persist();
    setSync(e.offline ? "warn" : "err", e.offline ? "Offline. Wird später synchronisiert." : e.message);
  } finally {
    syncing = false;
    if (syncAgain) { syncAgain = false; scheduleSync(100); }
  }
}
function setSync(kind, text) { syncState = { kind, text }; renderSync(); }
function renderSync() {
  const dot = $("syncDot"), pend = Object.keys(store.pending).length + Object.keys(store.rPending).length + (store.goalPending ? 1 : 0);
  let kind = syncState.kind, text = syncState.text;
  if (!cfg && kind !== "err" && kind !== "busy") { kind = "local"; text = "Nur auf diesem Gerät gespeichert"; }
  dot.className = "sdot " + (kind === "ok" ? "ok" : kind === "warn" ? "warn" : kind === "err" ? "err" : "");
  const st = $("syncStatus"); st.textContent = text + (cfg && pend && kind !== "busy" ? ` · ${pend} offen` : "");
  st.className = "status " + (kind === "ok" ? "ok" : kind === "warn" ? "warn" : kind === "err" ? "err" : "");
  $("connectBtn").textContent = cfg ? "Zugangsdaten speichern" : "Verbinden & synchronisieren";
  $("syncNowBtn").hidden = !cfg; $("disconnectBtn").hidden = !cfg; $("pairBtn").hidden = !cfg || !$("pairBox").hidden;
  if (!cfg) $("pairBox").hidden = true;
}

/* =====================================================================
   Pairing by QR code: the code holds the app URL with the credentials in
   the #fragment. Fragments are never sent to a server; the receiving app
   reads them once and removes them from the address bar right away.
   ===================================================================== */
const b64url = (s) => btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64url = (s) => atob(s.replace(/-/g, "+").replace(/_/g, "/"));
let pairTimer;
function showPair() {
  if (!cfg || typeof qrcode !== "function") { toast("QR-Code nicht verfügbar."); return; }
  const url = (IS_NATIVE ? PAGES_URL : location.origin + location.pathname) + "#connect=" + b64url(JSON.stringify({ u: cfg.url, t: cfg.token }));
  const qr = qrcode(0, "L"); qr.addData(url); qr.make();
  const n = qr.getModuleCount(); let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  $("qr").innerHTML = `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges"><path d="${d}" fill="#000"/></svg>`;
  $("pairBox").hidden = false; $("pairBtn").hidden = true;
  clearTimeout(pairTimer); pairTimer = setTimeout(hidePair, 120000); // don't leave the token on screen
}
function hidePair() { clearTimeout(pairTimer); $("qr").textContent = ""; $("pairBox").hidden = true; renderSync(); }
const PAGES_URL = "https://iseekhome.github.io/burpee-tracker/";
function parsePair(code) {
  try { const j = JSON.parse(unb64url(code)); if (j && typeof j.u === "string" && typeof j.t === "string") return j; } catch (e) {}
  return null;
}
function readPairHash() {
  const m = location.hash.match(/^#connect=([A-Za-z0-9_-]+)$/);
  if (!m) return null;
  history.replaceState(null, "", location.pathname + "#einstellungen");
  const j = parsePair(m[1]);
  if (!j) { toast("Der QR-Code ist ungültig."); return null; }
  // Android browser: offer to hand the same credentials to the installed app
  if (!IS_NATIVE && /Android/i.test(navigator.userAgent)) { $("openAppLink").href = "burpees://connect?d=" + m[1]; $("openAppLink").hidden = false; }
  return j;
}
// Android app opened via burpees://connect?d=… (link from the web page above)
function pairFromAppUrl(url) {
  const m = /^burpees:\/\/connect\?d=([A-Za-z0-9_-]+)/.exec(url || "");
  const j = m && parsePair(m[1]);
  if (!j) return;
  showTab("einstellungen"); $("dbUrl").value = j.u; $("dbToken").value = j.t; connect();
}

async function connect() {
  const url = $("dbUrl").value.trim(), token = $("dbToken").value.trim();
  if (!/^((libsql|https):\/\/[^\s/]+|http:\/\/(localhost|127\.0\.0\.1)[:/])/i.test(url)) { setSync("err", "Die URL muss mit libsql:// oder https:// beginnen."); return; }
  if (!token) { setSync("err", "Bitte das Token eintragen."); return; }
  const c = { url, token };
  setSync("busy", "Teste Verbindung …");
  try { await turso(c, SCHEMA); }
  catch (e) { setSync("err", e.message); return; }
  saveCfg(c);
  // everything that exists locally so far still has to reach the database
  for (const k of Object.keys(store.days)) store.pending[k] = true;
  for (const k of Object.keys(store.tomb)) store.pending[k] = true;
  if (store.goal.u) store.goalPending = true;
  for (const key of Object.keys(store.set)) store.setPending[key] = true;
  for (const id of [...Object.keys(store.weights), ...Object.keys(store.wTomb)]) store.wPending[id] = true;
  for (const id of [...Object.keys(store.runs), ...Object.keys(store.rTomb)]) store.rPending[id] = true;
  schemaOk = false;
  persist(); toast("Verbunden"); await sync();
}
function disconnect() {
  saveCfg(null); $("dbToken").value = ""; setSync("local", ""); toast("Sync getrennt. Deine Einträge bleiben auf dem Gerät.");
}

/* =====================================================================
   Backup
   ===================================================================== */
async function exportData() {
  const data = { app: "burpee-tracker", version: 3, exportedAt: nowIso(), days: store.days, tomb: store.tomb, goal: store.goal, set: store.set, weights: store.weights, wTomb: store.wTomb, runs: store.runs, rTomb: store.rTomb };
  const text = JSON.stringify(data, null, 2), name = `burpees-${todayKey()}.json`;
  if (IS_NATIVE) { // der Download-Weg unten geht in der Android-App nicht, dort öffnet sich der Speichern-Dialog
    try { const r = await window.Capacitor.Plugins.SaveFile.save({ name, text }); if (r.saved) toast("Backup gespeichert"); }
    catch (e) { toast("Backup konnte nicht gespeichert werden."); }
    return;
  }
  const blob = new Blob([text], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
async function importData(file) {
  try {
    const data = JSON.parse(await file.text());
    if (!data || typeof data.days !== "object") throw new Error();
    let n = 0;
    for (const [k, d] of Object.entries(data.days)) {
      if (!KEY_RE.test(k) || !d) continue;
      const u = d.u || nowIso(), localU = store.days[k] ? store.days[k].u : (store.tomb[k] || "");
      if (u <= localU) continue;
      const sets = cleanSets(d.sets), total = sets.reduce((a, b) => a + b, 0); if (!total) continue;
      store.days[k] = { sets, total, u, ...(Number.isFinite(d.g) ? { g: d.g } : {}) }; delete store.tomb[k]; store.pending[k] = true; n++;
    }
    if (data.goal && data.goal.u > (store.goal.u || "")) { store.goal = { v: Number(data.goal.v) || 0, u: data.goal.u }; store.goalPending = true; }
    for (const [key, e] of Object.entries(data.set || {})) if (e && e.u > ((store.set[key] || {}).u || "")) { store.set[key] = { v: e.v, u: e.u }; store.setPending[key] = true; }
    let nw = 0;
    for (const [id, w] of Object.entries(data.weights || {})) {
      const localU = store.weights[id] ? store.weights[id].u : (store.wTomb[id] || "");
      if (!w || !AT_RE.test(w.at) || !(w.g > 0) || !(w.u > localU)) continue;
      store.weights[id] = { at: w.at, g: Math.round(w.g), u: w.u }; delete store.wTomb[id]; store.wPending[id] = true; nw++;
    }
    let nr = 0;
    for (const [id, r] of Object.entries(data.runs || {})) {
      const localU = store.runs[id] ? store.runs[id].u : (store.rTomb[id] || "");
      if (!Runs.valid(r) || !(r.u > localU)) continue;
      store.runs[id] = { d: r.d, s: Math.round(r.s), m: Math.round(r.m), inc: Math.round(r.inc), kcal: Math.round(r.kcal), g: Number(r.g) || 0, u: r.u }; delete store.rTomb[id]; store.rPending[id] = true; nr++;
    }
    persist(); loadForm(); renderAll(); scheduleSync(100);
    const parts = [n && `${n} Tag${n === 1 ? "" : "e"}`, nw && `${nw} Messung${nw === 1 ? "" : "en"}`, nr && `${nr} ${nr === 1 ? "Lauf" : "Läufe"}`].filter(Boolean);
    toast(parts.length ? parts.join(", ") + " importiert" : "Nichts Neues in der Datei");
  } catch (e) { toast("Die Datei ist kein Burpee-Backup."); }
}

/* =====================================================================
   UI state
   ===================================================================== */
let selKey = todayKey();
let form = Array(NSETS).fill(0);
let dirty = false;
let range = 30;
let calMonth = new Date(); calMonth.setDate(1);

function buildSets() {
  const wrap = $("sets");
  for (let i = 0; i < NSETS; i++) {
    const row = document.createElement("div"); row.className = "set";
    row.innerHTML = `<label for="set${i}">Satz ${i + 1}</label>
      <div class="stepper">
        <button type="button" data-i="${i}" data-d="-1" aria-label="Satz ${i + 1} minus eins">−</button>
        <input id="set${i}" type="number" inputmode="numeric" min="0" max="999" placeholder="0">
        <button type="button" data-i="${i}" data-d="1" aria-label="Satz ${i + 1} plus eins">+</button>
        <button type="button" class="plus5" data-i="${i}" data-d="5" aria-label="Satz ${i + 1} plus fünf">+5</button>
      </div>`;
    wrap.append(row);
  }
  wrap.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-i]"); if (!b) return;
    const i = +b.dataset.i; form[i] = Math.max(0, Math.min(999, (form[i] || 0) + +b.dataset.d));
    $("set" + i).value = form[i] || ""; dirty = true; renderForm();
  });
  wrap.addEventListener("input", (e) => {
    if (!e.target.matches("input")) return;
    const i = +e.target.id.slice(3); const v = parseInt(e.target.value, 10);
    form[i] = isNaN(v) ? 0 : Math.max(0, Math.min(999, v)); dirty = true; renderForm();
  });
}
function loadForm() {
  const d = days()[selKey];
  form = Array.from({ length: NSETS }, (_, i) => (d && d.sets[i]) || 0);
  form.forEach((v, i) => { $("set" + i).value = v || ""; });
  dirty = false; renderForm();
}
function renderForm() {
  const tot = form.reduce((a, b) => a + b, 0), g = goal();
  $("total").textContent = nf.format(tot);
  const sel = fromKey(selKey), tk = todayKey(), tr = train(), ran = tr[selKey] ? tr[selKey].run : 0, sum = tot + ran;
  const diff = Math.round((fromKey(tk) - sel) / 864e5);
  $("d1").textContent = diff === 0 ? "Heute" : diff === 1 ? "Gestern" : `${WD[sel.getDay()]} ${fmtShort(sel)}`;
  $("d2").textContent = diff <= 1 ? fmtLong(sel) : `${MONTHS[sel.getMonth()]} ${sel.getFullYear()}`;
  $("nextDay").disabled = selKey >= tk;
  const exists = !!days()[selKey];
  $("delBtn").hidden = !exists;
  $("saveBtn").disabled = (!dirty && exists) || (!exists && tot === 0);
  $("saveBtn").textContent = exists && dirty ? "Änderung speichern" : exists ? "Gespeichert" : "Speichern";
  const gh = $("goalhint");
  if (g > 0) {
    $("prog").style.width = Math.min(100, (sum / g) * 100) + "%";
    gh.classList.toggle("done", sum >= g);
    gh.textContent = (sum >= g ? `Tagesziel von ${g} geschafft!` : `Noch ${g - sum} bis zum Tagesziel von ${g}.`) + (ran ? ` Laufen zählt wie ${nf.format(ran)} Burpees.` : "");
  } else { $("prog").style.width = "0"; gh.classList.remove("done"); gh.textContent = "Setz unten ein Tagesziel, dann siehst du hier deinen Fortschritt."; }
  if (document.activeElement !== $("goalInput")) $("goalInput").value = g || "";
  const wg = weekGoal(), wh = $("weekhint");
  if (wg > 0) {
    const now = new Date(), mon = addDays(now, -((now.getDay() + 6) % 7)); let wsum = 0;
    for (let i = 0; i < 7; i++) { const e = tr[keyOf(addDays(mon, i))]; if (e) wsum += e.total; }
    const left = Math.max(0, wg - wsum), daysLeft = 7 - ((now.getDay() + 6) % 7), pct = Math.round((wsum / wg) * 100);
    wh.classList.toggle("done", left === 0);
    wh.textContent = left === 0 ? `Wochenziel geschafft: ${nf.format(wsum)} von ${nf.format(wg)} (${pct} %).`
      : `Woche: ${nf.format(wsum)} von ${nf.format(wg)} (${pct} %). Noch ${nf.format(left)}, also ${nf.format(Math.ceil(left / daysLeft))} pro Tag bis Sonntag.`;
  } else { wh.classList.remove("done"); wh.textContent = ""; }
  if (document.activeElement !== $("weekGoalInput")) $("weekGoalInput").value = wg || "";
}
function selectDay(k) {
  if (k > todayKey()) return;
  if (dirty && k !== selKey && !confirmLeave()) return;
  selKey = k; const d = fromKey(k); calMonth = new Date(d.getFullYear(), d.getMonth(), 1);
  loadForm(); renderCal(); window.runDay?.(); window.weightDay?.();
}
let leaveWarned = false;
function confirmLeave() {
  if (leaveWarned) { leaveWarned = false; return true; }
  leaveWarned = true; toast("Nicht gespeichert. Nochmal tippen, um ohne Speichern zu wechseln."); setTimeout(() => leaveWarned = false, 4000);
  return false;
}
function save() {
  const tot = form.reduce((a, b) => a + b, 0);
  const prevBest = Math.max(0, ...Object.entries(days()).filter(([k]) => k !== selKey).map(([, d]) => d.total));
  const hadOthers = Object.keys(days()).some(k => k !== selKey);
  putDay(selKey, form);
  dirty = false;
  if (tot > 0 && tot > prevBest && hadOthers) toast(`Neuer Rekord: ${tot} Burpees an einem Tag!`);
  else if (tot > 0 && goal() > 0 && train()[selKey].total >= goal()) toast("Gespeichert. Tagesziel geschafft!");
  else toast(tot === 0 ? "Eintrag entfernt" : "Gespeichert");
  renderAll();
}
let delArmed = false;
function del() {
  if (!delArmed) { delArmed = true; $("delBtn").textContent = "Wirklich löschen?"; setTimeout(() => { delArmed = false; $("delBtn").textContent = "Burpees löschen"; }, 3500); return; }
  delArmed = false; $("delBtn").textContent = "Burpees löschen";
  form = Array(NSETS).fill(0); form.forEach((_, i) => $("set" + i).value = ""); save();
}

/* ---------- calendar ---------- */
function renderCal() {
  $("calTitle").textContent = `${MONTHS[calMonth.getMonth()]} ${calMonth.getFullYear()}`;
  const g = $("calGrid"); g.textContent = "";
  ["Mo","Di","Mi","Do","Fr","Sa","So"].forEach(w => { const s = document.createElement("span"); s.className = "wd"; s.textContent = w; g.append(s); });
  const first = (calMonth.getDay() + 6) % 7;
  for (let i = 0; i < first; i++) g.append(document.createElement("span"));
  const n = new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 0).getDate(), tk = todayKey(), tr = train();
  for (let d = 1; d <= n; d++) {
    const k = keyOf(new Date(calMonth.getFullYear(), calMonth.getMonth(), d)), e = tr[k];
    const b = document.createElement("button"); b.type = "button"; b.className = "day"; b.textContent = d;
    if (k === tk) b.classList.add("today"); if (k === selKey) b.classList.add("sel"); if (e) b.classList.add("has");
    if (k > tk) b.disabled = true;
    b.setAttribute("aria-label", fmtLong(fromKey(k)) + (e && e.b ? `, ${e.b} Burpees` : "") + (e && e.m ? ", gelaufen" : ""));
    b.onclick = () => { selectDay(k); if (selKey === k) closeCal(); };
    g.append(b);
  }
  $("calNext").disabled = keyOf(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1)) > tk;
}
function openCal() { const d = fromKey(selKey); calMonth = new Date(d.getFullYear(), d.getMonth(), 1); renderCal(); $("cal").hidden = false; $("dateBtn").setAttribute("aria-expanded", "true"); }
function closeCal() { $("cal").hidden = true; $("dateBtn").setAttribute("aria-expanded", "false"); }

/* ---------- stats ---------- */
function computeStreak() {
  let d = new Date(), n = 0; const tr = train();
  if (!tr[keyOf(d)]) d = addDays(d, -1);
  while (tr[keyOf(d)]) { n++; d = addDays(d, -1); }
  return { n, todayOpen: !tr[todayKey()] };
}
function renderStats() {
  const st = computeStreak();
  $("streakN").textContent = st.n;
  $("streak").title = st.n && st.todayOpen ? "Heute noch nichts eingetragen. Die Serie läuft weiter, wenn du heute trainierst." : "Trainingstage in Folge";
  const now = new Date(), monday = addDays(now, -((now.getDay() + 6) % 7));
  let week = 0; for (let i = 0; i < 7; i++) { const d = days()[keyOf(addDays(monday, i))]; if (d) week += d.total; }
  $("sWeek").textContent = nf.format(week);
  const entries = Object.entries(days());
  const all = entries.reduce((a, [, d]) => a + d.total, 0);
  $("sAll").textContent = nf.format(all); $("sAllSub").textContent = `Burpees an ${entries.length} Tag${entries.length === 1 ? "" : "en"}`;
  if (entries.length) {
    const [bk, bd] = entries.reduce((a, b) => (b[1].total > a[1].total ? b : a));
    $("sBest").textContent = nf.format(bd.total); $("sBestSub").textContent = fmtLong(fromKey(bk)).replace(/^\w+, /, "");
    $("sAvg").textContent = nf.format(Math.round(all / entries.length));
    $("sAvgSub").textContent = `bester Satz: ${Math.max(...entries.flatMap(([, d]) => d.sets))}`;
  } else { $("sBest").textContent = "0"; $("sBestSub").textContent = "–"; $("sAvg").textContent = "0"; $("sAvgSub").textContent = "–"; }
}

/* ---------- charts ---------- */
// max = 4 grid steps, each step a whole "nice" number
function niceMax(v) { const raw = Math.max(1, v / 4), p = Math.pow(10, Math.floor(Math.log10(raw))); for (const m of [1, 2, 2.5, 5, 10]) { const s = m * p; if (s >= raw && Number.isInteger(s)) return s * 4; } return 40 * p; }
const SVGNS = "http://www.w3.org/2000/svg";
function barChart(el, data, opts) {
  el.textContent = "";
  const W = Math.max(280, el.clientWidth), H = opts.height || 220, m = { t: 14, r: 8, b: 26, l: 36 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const max = niceMax(Math.max(1, ...data.map(d => d.v), opts.goal || 0));
  const svg = document.createElementNS(SVGNS, "svg"); svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("height", H);
  svg.setAttribute("role", "img"); svg.setAttribute("aria-label", opts.label);
  const y = (v) => m.t + ih - (v / max) * ih;
  for (let i = 0; i <= 4; i++) {
    const v = (max / 4) * i, yy = y(v);
    svg.insertAdjacentHTML("beforeend", `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${yy}" y2="${yy}"${i ? ' stroke-dasharray="3 3"' : ""}/><text class="axis" x="${m.l - 6}" y="${yy + 4}" text-anchor="end">${nf.format(Math.round(v))}</text>`);
  }
  const step = iw / Math.max(data.length, 1), gap = Math.min(6, Math.max(2, step * 0.25)), bw = Math.max(1, Math.min(44, step - gap));
  const labelEvery = Math.ceil(data.length / Math.max(2, Math.floor(iw / 52)));
  data.forEach((d, i) => {
    const x = m.l + i * step + (step - bw) / 2;
    if (d.v > 0) {
      const top = y(d.v), h = m.t + ih - top, r = Math.min(4, bw / 2, h);
      svg.insertAdjacentHTML("beforeend", `<path d="M${x} ${m.t + ih} V${top + r} Q${x} ${top} ${x + r} ${top} H${x + bw - r} Q${x + bw} ${top} ${x + bw} ${top + r} V${m.t + ih} Z" fill="${d.run >= d.v ? "var(--run)" : "var(--bar)"}"/>`);
      if (d.run > 0 && d.run < d.v) { // Laufanteil oben auf dem Balken
        const cut = y(d.v - d.run), rr = Math.min(r, cut - top);
        svg.insertAdjacentHTML("beforeend", `<path d="M${x} ${cut} V${top + rr} Q${x} ${top} ${x + rr} ${top} H${x + bw - rr} Q${x + bw} ${top} ${x + bw} ${top + rr} V${cut} Z" fill="var(--run)"/>`);
      }
    }
    if ((data.length - 1 - i) % labelEvery === 0) svg.insertAdjacentHTML("beforeend", `<text class="axis" x="${x + bw / 2}" y="${H - 8}" text-anchor="middle">${d.label}</text>`);
  });
  if (opts.goal > 0) {
    const gy = y(opts.goal);
    svg.insertAdjacentHTML("beforeend", `<line x1="${m.l}" x2="${W - m.r}" y1="${gy}" y2="${gy}" stroke="var(--goal)" stroke-width="2" stroke-dasharray="5 4"/>`);
  }
  const hl = document.createElementNS(SVGNS, "rect"); hl.setAttribute("fill", "var(--fg)"); hl.setAttribute("opacity", "0"); hl.setAttribute("rx", "4");
  svg.insertBefore(hl, svg.firstChild);
  const tip = document.createElement("div"); tip.className = "tip"; tip.hidden = true;
  data.forEach((d, i) => {
    const r = document.createElementNS(SVGNS, "rect");
    r.setAttribute("x", m.l + i * step); r.setAttribute("y", m.t); r.setAttribute("width", step); r.setAttribute("height", ih); r.setAttribute("fill", "transparent");
    const show = () => {
      hl.setAttribute("x", m.l + i * step); hl.setAttribute("y", m.t); hl.setAttribute("width", step); hl.setAttribute("height", ih); hl.setAttribute("opacity", ".06");
      tip.textContent = ""; const t = document.createElement("div"); t.textContent = d.title; const b = document.createElement("b"); b.textContent = d.main ?? `${nf.format(d.v)} Burpees`; tip.append(t, b);
      if (d.sub) { const s = document.createElement("div"); s.textContent = d.sub; tip.append(s); }
      tip.hidden = false;
      const px = ((m.l + i * step + step / 2) / W) * el.clientWidth;
      tip.style.left = Math.min(el.clientWidth - 70, Math.max(70, px)) + "px";
      tip.style.top = (d.v > 0 ? y(d.v) : m.t + ih) + "px";
    };
    r.addEventListener("pointerenter", show); r.addEventListener("pointerdown", show);
    if (opts.onPick) r.addEventListener("click", () => opts.onPick(d));
    svg.append(r);
  });
  svg.addEventListener("pointerleave", () => { tip.hidden = true; hl.setAttribute("opacity", "0"); });
  el.append(svg, tip);
  if (!data.some(d => d.v > 0)) { const e = document.createElement("div"); e.className = "empty"; e.textContent = opts.empty; el.append(e); }
}
const firstKey = () => Object.keys(train()).sort()[0] || null;
function renderCharts() {
  if ($("panel-auswerten").hidden) return;
  window.renderWeightStats?.(); window.renderRunStats?.();
  const tr = train(), kmText = (m) => `${(m / 1000).toLocaleString("de-DE", { maximumFractionDigits: 2 })} km gelaufen`;
  const tk = todayKey(), dayData = [], fk = firstKey(), g = goal();
  $("legGoal").hidden = !(g > 0);
  // never show days before the first entry
  const span = fk ? Math.min(range, Math.round((fromKey(tk) - fromKey(fk)) / 864e5) + 1) : 0;
  $("sinceDay").textContent = fk && span < range ? `seit erster Erfassung am ${fmtShort(fromKey(fk))}` : "";
  for (let i = span - 1; i >= 0; i--) {
    const d = addDays(new Date(), -i), k = keyOf(d), e = tr[k];
    dayData.push({ key: k, v: e ? e.total : 0, run: e ? e.run : 0, label: fmtShort(d), title: fmtLong(d), main: e && e.m ? `Zählt ${nf.format(e.total)}` : undefined,
      sub: e ? [e.b && "Sätze: " + e.sets.filter(Boolean).join(" · "), e.m && kmText(e.m)].filter(Boolean).join(" | ") : "kein Training" });
  }
  barChart($("chartDay"), dayData, { goal: g, label: `Training pro Tag, letzte ${range} Tage`, empty: "Noch kein Training eingetragen. Unter „Erfassen“ legst du los!",
    onPick: (d) => { selectDay(d.key); showTab("erfassen"); } });
  const now = new Date(), monday = addDays(now, -((now.getDay() + 6) % 7)), wk = [];
  let weeks = 0;
  if (fk) { const f = fromKey(fk), fMon = addDays(f, -((f.getDay() + 6) % 7)); weeks = Math.min(12, Math.round((monday - fMon) / (7 * 864e5)) + 1); }
  $("sinceWeek").textContent = weeks && weeks < 12 ? "seit erster Erfassung" : weeks ? "letzte 12 Wochen" : "";
  for (let w = weeks - 1; w >= 0; w--) {
    const start = addDays(monday, -7 * w); let sum = 0, run = 0, m = 0, n = 0;
    for (let i = 0; i < 7; i++) { const e = tr[keyOf(addDays(start, i))]; if (e) { sum += e.total; run += e.run; m += e.m; n++; } }
    wk.push({ v: sum, run, main: m ? `Zählt ${nf.format(sum)}` : undefined, label: fmtShort(start), title: `Woche ab ${fmtLong(start)}`, sub: `${n} Trainingstag${n === 1 ? "" : "e"}` + (m ? ` | ${kmText(m)}` : "") });
  }
  barChart($("chartWeek"), wk, { height: 220, label: "Training pro Woche", empty: "Hier erscheinen deine Wochensummen, sobald du den ersten Tag erfasst hast." });
}
function renderTable() {
  const tb = $("tbody"); tb.textContent = "";
  const entries = Object.entries(days()).sort((a, b) => (a[0] < b[0] ? 1 : -1));
  const best = Math.max(0, ...entries.map(([, d]) => d.total));
  if (!entries.length) { const tr = document.createElement("tr"); const td = document.createElement("td"); td.colSpan = 7; td.textContent = "Noch keine Einträge."; tr.append(td); tb.append(tr); return; }
  entries.forEach(([k, d]) => {
    const tr = document.createElement("tr"); tr.className = "pick"; tr.title = "Tag bearbeiten";
    const dk = fromKey(k), c0 = document.createElement("td");
    c0.textContent = `${WD[dk.getDay()]} ${fmtShort(dk)}${dk.getFullYear() !== new Date().getFullYear() ? String(dk.getFullYear()).slice(2) : ""}`;
    if (d.total === best) { const s = document.createElement("span"); s.className = "pr"; s.textContent = "REKORD"; c0.append(s); }
    tr.append(c0);
    for (let i = 0; i < NSETS; i++) { const c = document.createElement("td"); c.textContent = d.sets[i] || "–"; tr.append(c); }
    const ct = document.createElement("td"); ct.className = "tot"; ct.textContent = nf.format(d.total); tr.append(ct);
    tr.onclick = () => { selectDay(k); showTab("erfassen"); };
    tb.append(tr);
  });
}
function renderAll() { renderForm(); renderStats(); renderCharts(); renderTable(); renderSync(); if (!$("cal").hidden) renderCal(); window.renderGlory?.(); window.renderRuns?.(); window.renderWeight?.(); }

/* ---------- misc ---------- */
function setStatus(t, kind) { $("status").textContent = t; $("status").className = "status " + (kind || ""); }
let toastT; function toast(t) { const el = $("toast"); el.textContent = t; el.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("show"), 3000); }

/* ---------- tabs (hash: #erfassen, #tag, #woche, #laufen, #gewicht, #tabelle, #einstellungen) ---------- */
let sub = "tag";
function showTab(tab, subTab, fromHashChange) {
  if (subTab) sub = subTab;
  $("panel-erfassen").hidden = tab !== "erfassen";
  $("panel-auswerten").hidden = tab !== "auswerten";
  $("panel-einstellungen").hidden = tab !== "einstellungen";
  const pr = $("panel-ruhm"); if (pr) pr.hidden = tab !== "ruhm";
  document.querySelectorAll(".tabs button").forEach(b => b.setAttribute("aria-selected", String(b.dataset.tab === tab)));
  document.querySelectorAll(".subtabs button").forEach(b => b.setAttribute("aria-selected", String(b.dataset.sub === sub)));
  document.querySelectorAll("[data-sub-panel]").forEach(p => p.hidden = p.dataset.subPanel !== sub);
  $("burpeeStats").hidden = sub === "gewicht" || sub === "laufen";
  if (tab !== "erfassen") closeCal();
  if (tab === "einstellungen" && cfg) { $("dbUrl").value = cfg.url; $("dbToken").value = cfg.token; }
  const h = "#" + (tab === "auswerten" ? sub : tab);
  if (!fromHashChange && location.hash !== h) history.replaceState(null, "", h);
  window.scrollTo(0, 0);
  if (tab === "auswerten") renderCharts();
  if (tab === "ruhm") window.renderGlory?.();
}
function fromHash() {
  const h = location.hash.slice(1);
  if (["tag", "woche", "laufen", "gewicht", "tabelle"].includes(h)) showTab("auswerten", h, true);
  else if (h === "einstellungen") showTab("einstellungen", null, true);
  else if (h === "ruhm" && $("panel-ruhm")) showTab("ruhm", null, true);
  else showTab("erfassen", null, true);
}

/* ---------- wiring ---------- */
buildSets();
document.querySelectorAll(".tabs button").forEach(b => b.onclick = () => showTab(b.dataset.tab));
document.querySelectorAll(".subtabs button").forEach(b => b.onclick = () => showTab("auswerten", b.dataset.sub));
$("gearBtn").onclick = () => showTab($("panel-einstellungen").hidden ? "einstellungen" : "erfassen");
window.addEventListener("hashchange", fromHash);
$("prevDay").onclick = () => selectDay(keyOf(addDays(fromKey(selKey), -1)));
$("nextDay").onclick = () => selectDay(keyOf(addDays(fromKey(selKey), 1)));
$("dateBtn").onclick = (e) => { e.stopPropagation(); $("cal").hidden ? openCal() : closeCal(); };
$("calPrev").onclick = () => { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1); renderCal(); };
$("calNext").onclick = () => { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1); renderCal(); };
$("calToday").onclick = () => { selectDay(todayKey()); closeCal(); };
document.addEventListener("click", (e) => { if (!$("cal").hidden && !e.target.closest("#cal") && !e.target.closest("#dateBtn")) closeCal(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeCal(); });
$("saveBtn").onclick = save; $("delBtn").onclick = del;
document.querySelectorAll(".seg button[data-r]").forEach(b => b.onclick = () => { range = +b.dataset.r; document.querySelectorAll(".seg button[data-r]").forEach(x => x.setAttribute("aria-pressed", String(x === b))); renderCharts(); });
let goalT;
$("goalInput").addEventListener("input", () => {
  const v = parseInt($("goalInput").value, 10), g = isNaN(v) ? 0 : Math.max(0, Math.min(9999, v));
  clearTimeout(goalT); goalT = setTimeout(() => { setGoal(g); renderForm(); toast(g ? `Tagesziel: ${g}` : "Tagesziel entfernt"); }, 700);
});
let wgT;
$("weekGoalInput").addEventListener("input", () => {
  const v = parseInt($("weekGoalInput").value, 10), wg = isNaN(v) ? 0 : Math.max(0, Math.min(99999, v));
  clearTimeout(wgT); wgT = setTimeout(() => { setWeekGoal(wg); renderAll(); toast(wg ? `Wochenziel: ${nf.format(wg)}` : "Wochenziel entfernt"); }, 700);
});
$("connectBtn").onclick = connect;
$("syncNowBtn").onclick = () => sync();
$("disconnectBtn").onclick = disconnect;
$("pairBtn").onclick = showPair;
$("pairHide").onclick = hidePair;
$("exportBtn").onclick = exportData;
$("importFile").onchange = (e) => { const f = e.target.files[0]; if (f) importData(f); e.target.value = ""; };
let lastW = 0; new ResizeObserver(() => { const w = $("panel-auswerten").clientWidth; if (w && Math.abs(w - lastW) > 4) { lastW = w; renderCharts(); } }).observe($("panel-auswerten"));
window.addEventListener("online", () => scheduleSync(100));
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  if (selKey !== todayKey() && !dirty && selKey === lastToday) { selKey = todayKey(); loadForm(); } // app reopened on a new day
  lastToday = todayKey(); renderAll(); scheduleSync(100);
});
let lastToday = todayKey();
$("version").textContent = `Burpee Tracker ${APP_VERSION}`;

const pairing = readPairHash();
fromHash(); loadForm(); renderAll();
if (pairing) { $("dbUrl").value = pairing.u; $("dbToken").value = pairing.t; connect(); }
else scheduleSync(50);

// The Android app ships its files inside the APK, so no service worker there.
if (!IS_NATIVE && "serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
