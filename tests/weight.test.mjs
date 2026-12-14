// Gewichts-Logik: Trend, Lücken, Ausreißer, Korridor, Wochen/Monate. (Beispielzahlen, keine echten Daten)
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const W = createRequire(import.meta.url)("../weight.js");

const m = (day, kg, time = "07:00") => ({ id: day + time, at: `${day}T${time}`, g: Math.round(kg * 1000) });
const near = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`);
const P = { startKg: 90, targetKg: 84, weeks: 13, heightCm: 185, weighTime: "07:00" };
const burpees = (from, n, total = 30, skip = () => false) => Object.fromEntries(Array.from({ length: n }, (_, i) => i).filter((i) => !skip(i)).map((i) => [W.addKey(from, i), { total }]));
const CH = (today) => W.challenge(burpees("2026-01-01", 92), 13, () => 210, today);
const plan = (n, skip = () => false) => Array.from({ length: n }, (_, i) => i).filter((i) => !skip(i)).map((i) => m(W.addKey("2026-01-01", i), 90 - (6 * i) / 91));

test("leer und eine Messung", () => {
  assert.deepEqual(W.trendSeries([], "2026-01-05"), []);
  assert.equal(W.summary([], P, CH("2026-01-05"), "2026-01-05"), null);
  const s = W.trendSeries([m("2026-01-01", 90)], "2026-01-05");
  assert.equal(s.length, 5); assert.equal(s.at(-1).trend, 90); assert.ok(s.at(-1).est);
});

test("früheste Messung des Tages zählt, egal in welcher Reihenfolge", () => {
  const d = W.dailyValues([m("2026-01-01", 91.5, "20:00"), m("2026-01-01", 90, "06:50"), m("2026-01-01", 90.6, "12:00")], "07:00");
  assert.equal(d.length, 1); assert.equal(d[0].kg, 90); assert.equal(d[0].late, false);
});

test("Abendmessung wird markiert und zieht den Trend nur halb so stark", () => {
  const a = W.trendSeries([m("2026-01-01", 90), m("2026-01-02", 91, "07:00")], "2026-01-02", "07:00").at(-1);
  const b = W.trendSeries([m("2026-01-01", 90), m("2026-01-02", 91, "20:00")], "2026-01-02", "07:00").at(-1);
  near(a.trend, 90.1, 1e-9); near(b.trend, 90.05, 1e-9); assert.ok(b.late);
});

test("Lücken: linear interpoliert, nie 0, jeder Tag hat einen Trend", () => {
  const s = W.trendSeries([m("2026-01-01", 90), m("2026-01-11", 88)], "2026-01-13");
  assert.equal(s.length, 13);
  assert.ok(s.every((d) => d.trend > 88 && d.trend <= 90));
  assert.equal(s.filter((d) => d.kg !== null).length, 2);
  near(s[1].trend, 90 - 0.02, 1e-9); // erster Zwischentag: Wert 89,8
});

test("halbe Messtage ergeben fast denselben Trend wie tägliches Wiegen", () => {
  const full = W.trendSeries(plan(60), "2026-03-01"), half = W.trendSeries(plan(60, (i) => i % 3 === 1), "2026-03-01");
  near(full.at(-1).trend, half.at(-1).trend, 0.02);
});

test("Tippfehler werden markiert und gedämpft, auch als erste Messung", () => {
  const base = plan(20), typo = [...base]; typo[10] = { ...typo[10], g: 98000 };
  const s = W.trendSeries(typo, "2026-01-20"), ok = W.trendSeries(base, "2026-01-20");
  assert.ok(s[10].odd); assert.equal(s.filter((d) => d.odd).length, 1);
  near(s.at(-1).trend, ok.at(-1).trend, 0.15);
  const first = [m("2026-01-01", 99), m("2026-01-02", 90), m("2026-01-03", 90.1)];
  const f = W.trendSeries(first, "2026-01-03"); assert.ok(f[0].odd); near(f.at(-1).trend, 90, 0.1);
});

test("bestätigter Sprung gilt als echt", () => {
  const s = W.trendSeries([m("2026-01-01", 90), m("2026-01-02", 90), m("2026-01-03", 87), m("2026-01-04", 87.1)], "2026-01-04");
  assert.ok(s.every((d) => !d.odd));
});

test("perfekter Plan liegt im Korridor, trotz Verzögerung der Glättung", () => {
  const s = W.trendSeries(plan(92), "2026-04-02"), r = W.summary(s, P, CH("2026-04-02"), "2026-04-02");
  near(r.vsPlan, 0, 0.001); assert.ok(r.inBand);
  assert.ok(s.at(-1).trend - 84 > 0.4, "ohne Ausgleich läge der Trend neben der geraden Linie");
});

test("Tempo, Prognose und Warnung", () => {
  const s = W.trendSeries(plan(50), "2026-02-19"), r = W.summary(s, P, CH("2026-02-19"), "2026-02-19");
  near(r.rate, -6 / 13, 0.02); assert.equal(r.tooFast, false);
  assert.ok(Math.abs(W.diffDays("2026-04-02", r.eta)) <= 2, r.eta); // perfekter Plan: Prognose = Zieldatum
  assert.equal(W.summary(W.trendSeries(plan(10), "2026-01-10"), P, CH("2026-01-10"), "2026-01-10").rate, null);
  const quick = Array.from({ length: 40 }, (_, i) => m(W.addKey("2026-01-01", i), 90 - 0.2 * i));
  assert.ok(W.summary(W.trendSeries(quick, "2026-02-09"), P, CH("2026-02-09"), "2026-02-09").tooFast);
  const up = Array.from({ length: 30 }, (_, i) => m(W.addKey("2026-01-01", i), 90 + 0.02 * i));
  assert.equal(W.summary(W.trendSeries(up, "2026-01-30"), P, CH("2026-01-30"), "2026-01-30").eta, null);
});

test("Wochen und Monate: Durchschnitt, Messtage, Veränderung, geschätzte Zeiträume", () => {
  const s = W.trendSeries([m("2026-01-05", 90), m("2026-01-07", 89), m("2026-01-20", 88), m("2026-02-02", 87)], "2026-02-03");
  const w = W.periods(s, "week");
  assert.deepEqual(w.map((x) => x.k), ["2026-01-05", "2026-01-12", "2026-01-19", "2026-01-26", "2026-02-02"]);
  assert.equal(w[0].avg, 89.5); assert.equal(w[0].n, 2); assert.equal(w[0].delta, null);
  assert.ok(w[1].est); assert.equal(w[1].avg, null); assert.ok(w[1].delta < 0); assert.ok(w[1].pct < 0);
  const mo = W.periods(s, "month");
  assert.deepEqual(mo.map((x) => [x.k, x.n, x.len]), [["2026-01-01", 3, 31], ["2026-02-01", 1, 28]]);
});

test("Sommerzeit verschiebt keine Tage", () => {
  const s = W.trendSeries([m("2026-03-27", 90), m("2026-03-31", 89)], "2026-04-01");
  assert.deepEqual(s.map((d) => d.k), ["2026-03-27", "2026-03-28", "2026-03-29", "2026-03-30", "2026-03-31", "2026-04-01"]);
});

test("Zielprüfung: BMI 20, Tempo, Reihenfolge", () => {
  assert.equal(W.profileError(P), null);
  assert.match(W.profileError({ ...P, targetKg: 60 }), /BMI 20/);
  assert.match(W.profileError({ ...P, weeks: 4 }), /1 kg pro Woche/);
  assert.match(W.profileError({ ...P, weeks: 0 }), /Wochen/);
  assert.match(W.profileError({ ...P, targetKg: 95 }), /unter dem Startgewicht/);
});

test("Challenge startet am ersten Burpee-Tag; volle Wochen verschieben nichts", () => {
  assert.equal(W.challenge({}, 13, () => 210, "2026-01-10"), null);
  const c = W.challenge(burpees("2026-01-01", 30), 13, () => 210, "2026-01-30");
  assert.equal(c.startDate, "2026-01-01"); assert.equal(c.baseDate, "2026-04-02"); assert.equal(c.targetDate, "2026-04-02"); assert.equal(c.shift, 0);
});

test("schwache Wochen schieben das Zieldatum nach hinten, starke nicht nach vorn", () => {
  const d = burpees("2026-01-05", 7, 60); Object.assign(d, burpees("2026-01-12", 7, 15)); // Woche 2: halbes Ziel, Woche 3: nichts
  const c = W.challenge(d, 13, () => 210, "2026-01-27");
  assert.deepEqual(c.log.map((x) => x.f), [1, 0.5, 0]);
  assert.equal(c.shift, 11); // 3,5 + 7 Tage, aufgerundet
  const now = W.challenge(d, 13, () => 210, "2026-01-25");
  assert.equal(now.shift, 4, "laufende Woche zählt noch nicht");
});

test("angebrochene erste Woche zählt anteilig, ohne Wochenziel zählen 4 Trainingstage", () => {
  const c = W.challenge(burpees("2026-01-08", 4, 30), 13, () => 210, "2026-01-12"); // Do–So, anteilig 120
  assert.equal(c.shift, 0);
  const n = W.challenge(burpees("2026-01-05", 2, 30), 13, () => 0, "2026-01-12"); // 2 von 4 Tagen
  assert.equal(n.log[0].f, 0.5); assert.equal(n.shift, 4);
});

test("in einer ausgefallenen Woche bleibt die Ziellinie stehen", () => {
  const c = W.challenge(burpees("2026-01-05", 7, 30), 13, () => 210, "2026-01-20");
  const l = W.targetLine(P, c, "2026-04-20");
  assert.equal(l[7].line, l[14].line); assert.ok(l[15].line < l[14].line); near(l.at(-1).line, 84, 1e-9);
});
