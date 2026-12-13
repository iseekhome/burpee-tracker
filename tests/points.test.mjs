// Punkte-Logik: Regeln aus der Ruhm-Hilfe (ohne Rang- oder Trophäennamen).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { simPoints, penFor } = createRequire(import.meta.url)("../points.js");

const day = (total, g) => ({ total, sets: [total, 0, 0, 0, 0], ...(g ? { g } : {}) });

test("leer: keine Punkte", () => {
  const r = simPoints({}, 0, "2026-12-13");
  assert.equal(r.pts, 0); assert.equal(r.any, false);
});

test("+1 pro Burpee, heute ohne Strafe", () => {
  const r = simPoints({ "2026-12-13": day(17) }, 0, "2026-12-13");
  assert.equal(r.pts, 17); assert.equal(r.next, undefined);
});

test("Tagesziel +25, doppeltes Ziel nochmal +25, Ziel pro Tag zählt vor aktuellem", () => {
  assert.equal(simPoints({ "2026-12-13": day(30, 30) }, 0, "2026-12-13").pts, 30 + 25);
  assert.equal(simPoints({ "2026-12-13": day(60, 30) }, 0, "2026-12-13").pts, 60 + 50);
  assert.equal(simPoints({ "2026-12-13": day(30) }, 30, "2026-12-13").pts, 55, "Fallback aufs aktuelle Ziel");
  assert.equal(simPoints({ "2026-12-13": day(30, 50) }, 30, "2026-12-13").pts, 30, "gespeichertes Ziel gewinnt");
});

test("Serienbonus 2 pro Serientag ab Tag 2, max. +60", () => {
  const d = {}; for (let i = 1; i <= 31; i++) d[`2026-01-${String(i).padStart(2, "0")}`] = day(1);
  const r = simPoints(d, 0, "2026-01-31");
  const bonus = r.ev.filter(e => e.v > 0).map(e => e.v - 1);
  assert.equal(bonus[0], 0); assert.equal(bonus[1], 4); assert.equal(bonus[29], 60); assert.equal(bonus[30], 60);
});

test("neuer Rekord +50 (nicht am ersten Tag)", () => {
  const r = simPoints({ "2026-12-12": day(10), "2026-12-13": day(11) }, 0, "2026-12-13");
  assert.equal(r.pts, 10 + 11 + 4 + 50); assert.equal(r.rec, 1);
});

test("Faulheitssteuer verdoppelt sich, gedeckelt bei 500", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(penFor), [20, 40, 80, 160, 320, 500, 500]);
  const r = simPoints({ "2026-12-01": day(10) }, 0, "2026-12-04");
  assert.equal(r.pts, 10 - 20 - 40); // 2. und 3. verpasst, 4. ist heute
  assert.equal(r.next, 80);
  assert.ok(r.wasNeg);
});

test("Gnadenmarke nach 7 Tagen, schluckt nur den ersten verpassten Tag, max. 3", () => {
  const d = {}; for (let i = 1; i <= 7; i++) d[`2026-03-0${i}`] = day(1);
  const r = simPoints(d, 0, "2026-03-10");
  assert.equal(r.jokEarned, 1); assert.equal(r.jok, 0);
  assert.equal(r.pen, 40); // 8. geschluckt, 9. kostet 40
  const long = {}; for (let i = 0; i < 35; i++) { const x = new Date(2026, 4, 1 + i); long[`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`] = day(1); }
  assert.equal(simPoints(long, 0, "2026-06-04").jok, 3);
});

test("Verlauf hat einen Punkt pro Tag", () => {
  const r = simPoints({ "2026-12-01": day(5), "2026-12-05": day(5) }, 0, "2026-12-06");
  assert.equal(r.series.length, 6);
  assert.equal(r.series.at(-1).v, r.pts);
});
