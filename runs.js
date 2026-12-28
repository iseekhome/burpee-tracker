"use strict";
/* =====================================================================
   Lauf-Logik (Laufband). Rein rechnend, ohne DOM, damit sie testbar ist.
     run: { d: "YYYY-MM-DD", s: Sekunden, m: Meter, inc: Steigung in Zehntel-%, kcal, g? }   alles ganze Zahlen
   merge() macht aus Burpee-Tagen und Läufen gemeinsame Trainingstage. Laufzeit wird
   dafür in Burpees umgerechnet (rate = Burpees pro Minute), damit ein Ziel für beides gilt.
   ===================================================================== */
(function (root) {
  const pad = (n) => String(n).padStart(2, "0");
  const num = (t) => { const s = String(t ?? "").trim().replace(",", "."); return s === "" ? 0 : /^\d*\.?\d+$|^\d+\.$/.test(s) ? Number(s) : NaN; };

  const worth = (run, rate) => Math.round((run.s / 60) * rate);
  const speed = (r) => (r.m / r.s) * 3.6;                    // km/h
  const climb = (r) => Math.round((r.m * r.inc) / 1000);     // Höhenmeter
  const hms = (s) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return (h ? `${h}:${pad(m)}` : String(m)) + `:${pad(s % 60)}`; };
  const pace = (r) => hms(Math.round(r.s / (r.m / 1000)));   // min/km

  // Eingabetexte -> { run } oder { error }
  function parse(f) {
    const min = num(f.min), sec = num(f.sec), km = num(f.km), inc = num(f.inc), kcal = num(f.kcal);
    if (!Number.isInteger(min) || !Number.isInteger(sec) || sec > 59) return { error: "Bitte die Dauer prüfen, zum Beispiel 40 Minuten und 0 Sekunden." };
    const s = min * 60 + sec, m = Math.round(km * 1000);
    if (s < 60 || s > 36000) return { error: "Bitte die Dauer eintragen (mindestens 1 Minute)." };
    if (!(m >= 100 && m <= 100000)) return { error: "Bitte die Entfernung in km eintragen, zum Beispiel 5,22." };
    if (!(inc <= 40)) return { error: "Bitte die Steigung in Prozent prüfen, zum Beispiel 2,5." };
    if (!(kcal <= 9999)) return { error: "Bitte die Kalorien prüfen." };
    const run = { s, m, inc: Math.round(inc * 10), kcal: Math.round(kcal) };
    if (speed(run) > 25) return { error: "Das wären über 25 km/h. Stimmen Dauer und Entfernung?" };
    return { run };
  }
  // Prüft Daten aus Sync und Backup
  const valid = (r) => !!r && /^\d{4}-\d{2}-\d{2}$/.test(r.d) && r.s > 0 && r.m > 0 && r.inc >= 0 && r.kcal >= 0;

  // Trainingstage: { key: { total, b: Burpees, run: Läufe in Burpees, m: Meter, sets, u, g? } }
  function merge(days, runs, rate) {
    const out = {};
    for (const [k, e] of Object.entries(days)) out[k] = { ...e, b: e.total, run: 0, m: 0 };
    for (const r of Object.values(runs)) {
      const e = out[r.d] ||= { total: 0, sets: [0, 0, 0, 0, 0], b: 0, run: 0, m: 0, u: r.u, g: r.g };
      const w = worth(r, rate); e.total += w; e.run += w; e.m += r.m;
    }
    return out;
  }

  const api = { parse, valid, merge, worth, speed, pace, climb, hms, num };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Runs = api;
})(typeof window !== "undefined" ? window : globalThis);
