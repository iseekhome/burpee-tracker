"use strict";
/* =====================================================================
   Gewichts-Logik (Abnehmziel). Rein rechnend, ohne DOM, damit sie testbar ist.
   Gewichte intern in Gramm (ganze Zahlen), Ergebnisse in kg.
     list:    [{ id, at: "YYYY-MM-DDTHH:MM" (Ortszeit), g }]
     profile: { startKg, targetKg, weeks, weighTime, heightCm, … }
     ch:      Ergebnis von challenge(): Start, dynamisches Zieldatum, Fortschritt pro Tag
   Bewertet wird immer nur der Trend, nie eine einzelne Messung.
   ===================================================================== */
(function (root) {
  const pad = (n) => String(n).padStart(2, "0");
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromKey = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const addKey = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
  const diffDays = (a, b) => Math.round((fromKey(b) - fromKey(a)) / 864e5);
  const minutes = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };

  const ALPHA = 0.1;            // Glättung pro Tag
  const JUMP = 2.5;             // kg: größere Sprünge zum Trend sind verdächtig
  const LATE_MIN = 5 * 60;      // so viel später als üblich gilt als „Abendmessung"
  const BAND = 0.5;             // kg Toleranz um den Zielkorridor
  const MIN_BMI = 20;

  const isLate = (at, weighTime) => minutes(at.slice(11, 16)) - minutes(weighTime || "07:30") >= LATE_MIN;

  // Tageswert = früheste Messung des Tages.
  function dailyValues(list, weighTime) {
    const by = {};
    for (const m of list) { const k = m.at.slice(0, 10); if (!by[k] || m.at < by[k].at) by[k] = m; }
    return Object.keys(by).sort().map((k) => ({ k, kg: by[k].g / 1000, at: by[k].at, late: isLate(by[k].at, weighTime) }));
  }

  // Trend für jeden Kalendertag vom ersten Messtag bis `today`.
  // Lücken: linear zwischen zwei Messungen, danach wird der letzte Trend fortgeschrieben.
  function trendSeries(list, today, weighTime) {
    const daily = dailyValues(list, weighTime).filter((d) => d.k <= today);
    if (!daily.length) return [];
    const near = (a, b) => Math.abs(a - b) <= 1.5;
    const n = daily.length;
    // Tippfehler gleich am Anfang: Start beim zweiten Wert, wenn der dritte ihn bestätigt
    let seed = daily[0].kg;
    if (n >= 3 && Math.abs(seed - daily[1].kg) > JUMP && near(daily[1].kg, daily[2].kg)) { seed = daily[1].kg; daily[0].odd = true; }
    const out = [];
    let trend = seed, prevK = daily[0].k, prevX = seed;
    out.push({ k: prevK, trend, kg: daily[0].kg, late: daily[0].late, odd: !!daily[0].odd, est: false });
    for (let i = 1; i < n; i++) {
      const d = daily[i], gap = diffDays(prevK, d.k), limit = JUMP + 0.15 * (gap - 1);
      // ein Sprung, den die nächste Messung bestätigt, ist echt
      const odd = Math.abs(d.kg - trend) > limit && !(i + 1 < n && near(d.kg, daily[i + 1].kg)) && !near(d.kg, prevX);
      const x = odd ? trend + Math.sign(d.kg - trend) * JUMP : d.kg;
      for (let j = 1; j <= gap; j++) {
        const real = j === gap, xj = prevX + ((x - prevX) * j) / gap;
        trend += ALPHA * (real && (odd || d.late) ? 0.5 : 1) * (xj - trend);
        out.push({ k: addKey(prevK, j), trend, kg: real ? d.kg : null, late: real && d.late, odd: real && odd, est: !real });
      }
      prevK = d.k; prevX = odd ? trend : x;
    }
    for (let k = addKey(prevK, 1); k <= today; k = addKey(k, 1)) out.push({ k, trend, kg: null, late: false, odd: false, est: true });
    return out;
  }

  const mondayKey = (k) => addKey(k, -((fromKey(k).getDay() + 6) % 7));

  // Challenge: beginnt am ersten Tag mit Burpees und dauert `weeks` volle Wochen.
  // Jede abgeschlossene Woche zählt nur so viel, wie vom Wochenziel geschafft wurde (höchstens ganz).
  // Wenig Burpees = das Zieldatum rückt entsprechend nach hinten, nie nach vorn.
  //   days: { key: { total } }, goalFor(montag): Wochenziel dieser Woche (0 = keins, dann zählen 4 Trainingstage)
  function challenge(days, weeks, goalFor, today) {
    const first = Object.keys(days).filter((k) => k <= today).sort()[0];
    if (!first || !(weeks > 0)) return null;
    const total = weeks * 7, thisMon = mondayKey(today), log = [], share = {};
    for (let mon = mondayKey(first); mon < thisMon; mon = addKey(mon, 7)) {
      const from = mon < first ? first : mon, n = diffDays(from, addKey(mon, 7)); // erste Woche ist evtl. angebrochen
      let sum = 0, act = 0;
      for (let i = 0; i < 7; i++) { const e = days[addKey(mon, i)]; if (e) { sum += e.total; act++; } }
      const g = goalFor(mon), f = Math.min(1, g > 0 ? sum / ((g * n) / 7) : act / Math.min(n, 4));
      share[mon] = f; log.push({ k: mon, f, lost: n * (1 - f) });
    }
    // Fortschritt pro Kalendertag aufaddieren, bis die Challenge voll ist
    const progress = [0]; let k = first, acc = 0;
    while (acc < total - 1e-9) { const f = share[mondayKey(k)]; acc += f === undefined ? 1 : f; k = addKey(k, 1); progress.push(Math.min(1, acc / total)); }
    const baseDate = addKey(first, total);
    return { startDate: first, baseDate, targetDate: k, shift: diffDays(baseDate, k), progress, log };
  }

  // Ziellinie. Der Trend hinkt dem echten Gewicht hinterher (bei 0,4 kg/Woche rund 0,5 kg).
  // Deshalb läuft die Linie durch dieselbe Glättung: Wer exakt im Plan ist, liegt exakt darauf.
  function targetLine(p, ch, toKey) {
    const out = []; if (!ch) return out;
    let t = p.startKg;
    for (let i = 0, k = ch.startDate; k <= toKey; i++, k = addKey(k, 1)) {
      const line = p.startKg + (p.targetKg - p.startKg) * (i < ch.progress.length ? ch.progress[i] : 1);
      if (i) t += ALPHA * (line - t);
      out.push({ k, line, kg: t });
    }
    return out;
  }

  // Tempo in kg pro Woche (negativ = Abnahme) aus den letzten bis zu 21 Tagen; null bei zu wenig Daten.
  function weeklyRate(series, maxDays = 21, minDays = 14) {
    if (series.length <= minDays) return null;
    const span = Math.min(maxDays, series.length - 1), part = series.slice(-span - 1);
    if (part.filter((d) => d.kg !== null).length < 4) return null;
    return ((part.at(-1).trend - part[0].trend) / span) * 7;
  }

  // Kennzahlen; braucht ein Profil und mindestens eine Messung.
  function summary(series, p, ch, today) {
    if (!series.length) return null;
    const trend = series.at(-1).trend, rate = weeklyRate(series), fast = weeklyRate(series, 14, 14);
    const r = { trend, rate, tooFast: fast !== null && fast < -1, lastKey: null, daysSince: null };
    for (let i = series.length - 1; i >= 0; i--) if (series[i].kg !== null) { r.lastKey = series[i].k; break; }
    r.daysSince = diffDays(r.lastKey, today);
    if (!p) return r;
    const way = p.startKg - p.targetKg;
    r.lost = p.startKg - trend; r.left = Math.max(0, trend - p.targetKg);
    r.pct = way > 0 ? Math.max(0, Math.min(100, (r.lost / way) * 100)) : 0;
    r.bmi = p.heightCm ? bmi(trend, p.heightCm) : null;
    const line = targetLine(p, ch, today).at(-1);
    if (line) r.vsPlan = trend - line.kg;                    // > 0: über dem Plan
    r.inBand = r.vsPlan !== undefined ? Math.abs(r.vsPlan) <= BAND : null;
    if (r.left === 0) r.eta = today;
    else if (rate !== null && rate < -0.05) {
      // der Trend hinkt (1 − α) / α = 9 Tage hinterher, sonst käme die Prognose immer 9 Tage zu spät
      const n = Math.max(0, Math.ceil(r.left / (-rate / 7) - (1 - ALPHA) / ALPHA)); r.eta = n <= 730 ? addKey(today, n) : null; }
    else r.eta = null;
    return r;
  }

  // Wochen (Mo–So) bzw. Monate: Durchschnitt der Tageswerte, Trend am Ende, Veränderung zum vorigen Zeitraum.
  function periods(series, kind) {
    const map = new Map();
    for (const d of series) {
      const id = kind === "month" ? d.k.slice(0, 7) + "-01" : mondayKey(d.k);
      if (!map.has(id)) map.set(id, { k: id, sum: 0, n: 0, trend: null });
      const e = map.get(id); e.trend = d.trend;
      if (d.kg !== null) { e.sum += d.kg; e.n++; }
    }
    let prev = null;
    return [...map.values()].map((e) => {
      const r = { k: e.k, n: e.n, avg: e.n ? e.sum / e.n : null, trend: e.trend, est: e.n === 0,
        len: kind === "month" ? new Date(+e.k.slice(0, 4), +e.k.slice(5, 7), 0).getDate() : 7,
        delta: prev === null ? null : e.trend - prev, pct: prev === null ? null : ((e.trend - prev) / prev) * 100 };
      prev = e.trend; return r;
    });
  }

  const bmi = (kg, cm) => kg / (cm / 100) ** 2;
  const minTarget = (cm) => Math.ceil(MIN_BMI * (cm / 100) ** 2 * 10) / 10;

  // Prüft die Eingaben; liefert einen Text oder null.
  function profileError(p) {
    const num = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
    if (!num(p.heightCm, 120, 230)) return "Bitte die Größe in cm eintragen.";
    if (!num(p.startKg, 35, 300)) return "Bitte das Startgewicht eintragen.";
    if (!num(p.targetKg, 35, 300)) return "Bitte das Zielgewicht eintragen.";
    if (p.targetKg < minTarget(p.heightCm)) return `Das Zielgewicht muss mindestens ${String(minTarget(p.heightCm)).replace(".", ",")} kg sein (BMI 20).`;
    if (p.targetKg >= p.startKg) return "Das Zielgewicht muss unter dem Startgewicht liegen.";
    if (!num(p.weeks, 1, 104)) return "Bitte eine Dauer zwischen 1 und 104 Wochen eintragen.";
    if ((p.startKg - p.targetKg) / p.weeks > 1) return "Das wäre mehr als 1 kg pro Woche. Nimm dir etwas mehr Zeit.";
    return null;
  }

  const api = { dailyValues, trendSeries, challenge, targetLine, mondayKey, weeklyRate, summary, periods, bmi, minTarget, profileError, isLate, addKey, diffDays, BAND, JUMP };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Weight = api;
})(typeof window !== "undefined" ? window : globalThis);
