"use strict";
/* =====================================================================
   Punkte-Logik (Ruhm). Rein rechnend, ohne DOM, damit sie testbar ist.
   Spielt jeden Tag seit dem ersten Eintrag durch, bis heute.
     days: { "YYYY-MM-DD": { total, sets, g? } }   g = Tagesziel beim Speichern
           Mit Läufen (runs.js, merge): total = alles, b = nur Burpees, run = Laufen umgerechnet
     curGoal: aktuelles Tagesziel (Fallback für Tage ohne g)
     today:   "YYYY-MM-DD"
   ===================================================================== */
(function (root) {
  const pad = (n) => String(n).padStart(2, "0");
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromKey = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

  const penFor = (m) => Math.min(500, 20 * 2 ** (m - 1));   // −20, −40, −80, −160, −320, dann −500

  function simPoints(days, curGoal, today) {
    const keys = Object.keys(days).sort(), tk = today;
    const r = { pts: 0, peak: 0, low: 0, series: [], ev: [], pen: 0, maxPen: 0, jok: 0, jokEarned: 0, rec: 0, wasNeg: false, out: false,
      cbMax: 0, miss: 0, streak: 0, bestStreak: 0, maxUp: 0, dbl: false, any: keys.length > 0 };
    if (!keys.length) return r;
    let best = 0, prevTrain = 0, prevWasTrain = false, up = 0;
    for (let d = fromKey(keys[0]), end = fromKey(tk); d <= end; d = addDays(d, 1)) {
      const k = keyOf(d), e = days[k];
      if (e) {
        if (r.miss > r.cbMax) r.cbMax = r.miss;
        r.miss = 0; r.streak++; r.bestStreak = Math.max(r.bestStreak, r.streak);
        const g = e.g || curGoal, b = e.b ?? e.total, parts = [b && `${b} Burpees`, e.m && `Laufen ${e.run}`].filter(Boolean);
        let v = e.total;
        if (g > 0 && e.total >= g) { v += 25; parts.push("Tagesziel +25"); }
        if (g > 0 && e.total >= 2 * g) { v += 25; parts.push("doppeltes Ziel +25"); }
        if (r.streak >= 2) { const sb = Math.min(r.streak, 30) * 2; v += sb; parts.push(`Serie ${r.streak} +${sb}`); }
        if (best > 0 && b > best) { v += 50; r.rec++; parts.push("Rekord +50"); }
        if (b > 0) { // Rekorde und Steigerungen vergleichen nur Burpees mit Burpees
          if (prevTrain > 0 && b >= 2 * prevTrain) r.dbl = true;
          up = prevWasTrain && b > prevTrain ? up + 1 : 1; r.maxUp = Math.max(r.maxUp, up);
          best = Math.max(best, b); prevTrain = b;
        }
        prevWasTrain = b > 0;
        r.pts += v; r.ev.push({ k, v, t: parts.join(" · ") });
        if (r.streak % 7 === 0) { r.jokEarned++; if (r.jok < 3) { r.jok++; r.ev.push({ k, v: 0, t: "Gnadenmarke verdient (7 Tage am Stück)" }); } }
      } else if (k < tk) {
        r.miss++; r.streak = 0; prevWasTrain = false;
        if (r.miss === 1 && r.jok > 0) { r.jok--; r.ev.push({ k, v: 0, t: "Gnadenmarke verbraucht, diesmal keine Strafe" }); }
        else { const p = penFor(r.miss); r.pts -= p; r.pen += p; r.maxPen = Math.max(r.maxPen, p); r.ev.push({ k, v: -p, t: `Faulheitssteuer: ${r.miss}. Tag ohne Training` }); }
      }
      r.peak = Math.max(r.peak, r.pts); r.low = Math.min(r.low, r.pts);
      if (r.pts < 0) r.wasNeg = true; else if (r.wasNeg) r.out = true;
      r.series.push({ k, v: r.pts });
    }
    if (!days[tk]) r.next = r.miss === 0 && r.jok > 0 ? 0 : penFor(r.miss + 1);
    return r;
  }

  /* Wie viel Training am Tag bringt die Punkte auf target? Spielt die Regeln oben ab morgen weiter.
       bis Sonntag machbar:  { n, from, to, sunday: true }
       sonst mit Tagesziel:  { n, from, to, sunday: false }   to = Tag, an dem es so weit ist
       nicht absehbar:       null
     Gerechnet wird wie beim Laufen, also ohne Burpee-Rekord-Bonus. So reicht der Vorschlag mit beidem. */
  function planTarget(days, curGoal, today, target) {
    const reach = (n, count) => {
      const all = { ...days };
      for (let i = 1; i <= count; i++) all[keyOf(addDays(fromKey(today), i))] = { total: n, b: 0, m: 1, run: n, g: curGoal };
      const hit = simPoints(all, curGoal, keyOf(addDays(fromKey(today), count))).series.find((x) => x.k > today && x.v >= target);
      return hit ? hit.k : null;
    };
    const from = keyOf(addDays(fromKey(today), 1)), base = Math.max(10, curGoal || 0), cap = Math.max(40, Math.round(base * 1.5));
    const left = (7 - fromKey(today).getDay()) % 7 || 7;   // Tage bis Sonntag; am Sonntag zählt die neue Woche
    for (let n = base; n <= cap; n = n < cap ? Math.min(cap, n + 5) : n + 1) { const to = reach(n, left); if (to) return { n, from, to, sunday: true }; }
    const to = reach(base, 90);
    return to ? { n: base, from, to, sunday: false } : null;
  }

  const api = { simPoints, penFor, planTarget };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else Object.assign(root, api);
})(typeof window !== "undefined" ? window : globalThis);
