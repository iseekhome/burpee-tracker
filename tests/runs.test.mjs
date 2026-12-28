// Lauf-Logik: Eingabe, Tempo und gemeinsame Trainingstage.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const R = require("../runs.js"), { simPoints } = require("../points.js"), W = require("../weight.js");

const form = (o) => ({ min: "40", sec: "", km: "5,22", inc: "2,5", ...o });
const day = (n, g) => ({ total: n, sets: [n, 0, 0, 0, 0], u: "x", ...(g ? { g } : {}) });

test("Werte aus der Technogym-App ergeben dasselbe Tempo", () => {
  const { run } = R.parse(form());
  assert.deepEqual(run, { s: 2400, m: 5220, inc: 25 });
  assert.equal(R.pace(run), "7:40"); assert.equal(R.speed(run).toFixed(1), "7.8"); assert.equal(R.climb(run), 131);
});

test("Steigung ist optional, Punkt und Komma gehen", () => {
  assert.deepEqual(R.parse(form({ km: "5.22", inc: "", sec: "30" })).run, { s: 2430, m: 5220, inc: 0 });
});

test("Unsinnige Eingaben werden abgelehnt", () => {
  for (const o of [{ min: "" }, { min: "abc" }, { sec: "75" }, { min: "4,5" }, { km: "" }, { km: "-5" }, { km: "52,2" }, { inc: "90" }]) assert.ok(R.parse(form(o)).error, JSON.stringify(o));
});

test("Dauer über einer Stunde", () => assert.equal(R.hms(3905), "1:05:05"));

test("merge: Burpees und Läufe eines Tages zählen zusammen, Quelle bleibt unverändert", () => {
  const days = { "2026-12-14": day(30, 30) }, runs = { a: { d: "2026-12-14", s: 2400, m: 5220 }, b: { d: "2026-12-15", s: 600, m: 1000, g: 20 }, c: { d: "2026-12-15", s: 600, m: 1000, g: 20 } };
  const t = R.merge(days, runs, 1);
  assert.equal(t["2026-12-14"].total, 70); assert.equal(t["2026-12-14"].b, 30); assert.equal(t["2026-12-14"].run, 40); assert.equal(t["2026-12-14"].g, 30);
  assert.equal(t["2026-12-15"].total, 20); assert.equal(t["2026-12-15"].b, 0); assert.equal(t["2026-12-15"].m, 2000); assert.equal(t["2026-12-15"].g, 20);
  assert.equal(days["2026-12-14"].total, 30);
  assert.equal(R.merge(days, runs, 1.5)["2026-12-15"].total, 30);
});

test("Lauftag hält die Serie, gibt Punkte, aber keinen Burpee-Rekord", () => {
  const t = R.merge({ "2026-12-13": day(10), "2026-12-15": day(11) }, { a: { d: "2026-12-14", s: 2400, m: 5220 } }, 1);
  const r = simPoints(t, 0, "2026-12-15");
  assert.equal(r.pen, 0); assert.equal(r.bestStreak, 3); assert.equal(r.rec, 1);
  assert.equal(r.pts, 10 + (40 + 4) + (11 + 6 + 50));
  assert.equal(r.maxUp, 1); assert.equal(r.dbl, false);
  assert.match(r.ev[1].t, /^Laufen 40/);
});

test("Laufen erfüllt das Wochenziel der Challenge", () => {
  const goal = () => 70, burpees = { "2026-12-07": day(70) };
  const ohne = W.challenge(burpees, 2, goal, "2026-12-21"), mit = W.challenge(R.merge(burpees, { a: { d: "2026-12-16", s: 4200, m: 9000 } }, 1), 2, goal, "2026-12-21");
  assert.equal(ohne.shift, 7); assert.equal(mit.shift, 0);
});

test("Trophäen-Fakten: Endgegner braucht zwei Läufe ab 60 Minuten in derselben Woche (Mo–So)", () => {
  const run = (d, min, o) => ({ d, s: min * 60, m: 5000, inc: 20, ...o }), f = (...l) => R.facts(l, { "2026-12-22": {} });
  assert.equal(f().boss, 0);
  assert.equal(f(run("2026-12-21", 60), run("2026-12-27", 60)).boss, 2, "Montag und Sonntag");
  assert.equal(f(run("2026-12-27", 60), run("2026-12-28", 60)).boss, 1, "Sonntag und Montag sind zwei Wochen");
  assert.equal(f(run("2026-12-21", 60), run("2026-12-22", 59)).boss, 1);
  const weeks = ["2026-12-14", "2026-12-21", "2026-12-28", "2027-01-04"].flatMap((d) => [run(d, 60), run(d, 65)]);
  assert.equal(f(...weeks).bossRow, 4, "auch über den Jahreswechsel");
  assert.equal(f(...weeks.slice(0, 2), ...weeks.slice(4)).bossRow, 2, "Lücke unterbricht");
  const x = f(run("2026-12-22", 30), run("2026-12-23", 10, { m: 3000 }));
  assert.equal(x.duo, true); assert.equal(x.km, 8); assert.equal(x.up, 160); assert.equal(x.fast, 10, "Tempo zählt erst ab 20 Minuten"); assert.equal(x.min, 30);
});
