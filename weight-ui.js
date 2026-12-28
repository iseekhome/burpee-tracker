"use strict";
/* =====================================================================
   Gewicht: Eingabe (Erfassen), Auswertung (Auswerten → Gewicht), Abnehmziel (Einstellungen).
   Rechnet nichts selbst, siehe weight.js. Nutzt die Globals aus app.js.
   ===================================================================== */
(function () {
  const W = window.Weight;
  const kg = (v, n = 1) => v.toFixed(n).replace(".", ",").replace("-", "−");
  const delta = (v, n = 1) => { const r = Number(v.toFixed(n)) || 0; return (r > 0 ? "+" : r < 0 ? "" : "±") + kg(r, n); };
  const fmtFull = (k) => { const d = fromKey(k); return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`; };
  const nowAt = () => { const d = new Date(); return { date: keyOf(d), time: `${pad(d.getHours())}:${pad(d.getMinutes())}` }; };
  const toNum = (t) => parseFloat(String(t).trim().replace(",", "."));
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

  // Profil nur aus den synchronisierten Einstellungen, nie im Code (das Repo ist öffentlich)
  const profile = () => { const p = getSetting("profile", null); return p && typeof p === "object" ? p : null; };
  const weighTime = () => (profile() && profile().weighTime) || "07:30";
  function state() {
    const tk = todayKey(), p = profile(), series = W.trendSeries(weightList(), tk, weighTime());
    const ch = p ? W.challenge(train(), p.weeks, weekGoalFor, tk) : null;
    return { tk, p, ch, series, sum: W.summary(series, p, ch, tk) };
  }

  /* ---------- Eingabe ---------- */
  let editId = null, touched = false, confirmKg = null, delArmedW = null;
  let prefDay = null; // im Kalender gewählter Tag; null = heute
  function prefill() {
    if (editId || touched) return;
    const n = nowAt();
    $("wDate").max = n.date; $("wDate").value = prefDay || n.date; $("wTime").value = n.time;
  }
  function warn(t) { $("wWarn").textContent = t; $("wWarn").hidden = !t; }
  function resetForm() {
    editId = null; touched = false; confirmKg = null; prefDay = null; $("wKg").value = ""; warn("");
    $("wSave").textContent = "Speichern"; $("wCancel").hidden = true;
    prefill(); renderList();
  }
  function saveWeight() {
    const v = Math.round(toNum($("wKg").value) * 10) / 10, date = $("wDate").value, at = `${date}T${$("wTime").value.slice(0, 5)}`, n = nowAt();
    if (!(v >= 30 && v <= 300)) return warn("Bitte dein Gewicht in kg eintragen, zum Beispiel 80,5.");
    if (!AT_RE.test(at)) return warn("Bitte Datum und Uhrzeit prüfen.");
    if (at > `${n.date}T${n.time}`) return warn("Dieser Zeitpunkt liegt in der Zukunft.");
    // Tippfehler? Vergleich mit dem Trend an diesem Tag, ohne die gerade bearbeitete Messung
    const s = W.trendSeries(weightList().filter((m) => m.id !== editId), todayKey(), weighTime());
    const ref = s.length ? (s.filter((d) => d.k <= date).at(-1) || s[0]).trend : null;
    if (ref !== null && Math.abs(v - ref) > W.JUMP && confirmKg !== v) {
      confirmKg = v;
      return warn(`Tippfehler? ${kg(v)} kg liegen ${kg(Math.abs(v - ref))} kg ${v > ref ? "über" : "unter"} deinem Trend. Stimmt es, tippe nochmal auf Speichern.`);
    }
    const was = editId;
    putWeight(was || `${at}-${Math.random().toString(36).slice(2, 8)}`, at, v * 1000);
    toast(was ? "Messung geändert" : date === n.date ? "Gewicht gespeichert" : `Gewicht für ${fmtShort(fromKey(date))} gespeichert`);
    resetForm(); renderAll();
  }
  function edit(m) {
    editId = m.id; touched = true; confirmKg = null; warn("");
    $("wKg").value = kg(m.g / 1000); $("wDate").value = m.at.slice(0, 10); $("wTime").value = m.at.slice(11, 16);
    $("wSave").textContent = "Ändern"; $("wCancel").hidden = false; renderList();
    if ($("panel-erfassen").hidden) showTab("erfassen");
    $("weightCard").scrollIntoView({ block: "center" });
  }
  function renderList() {
    const box = $("wList"), day = $("wDate").value, list = weightList().filter((m) => m.at.slice(0, 10) === day); box.textContent = "";
    list.forEach((m, i) => {
      const li = el("li", m.id === editId ? "on" : ""), b = el("button", "wpick"); b.type = "button";
      b.setAttribute("aria-label", `Messung von ${m.at.slice(11)} Uhr bearbeiten`);
      b.append(el("span", "", m.at.slice(11) + " Uhr"), el("b", "", kg(m.g / 1000) + " kg"),
        el("small", "", W.isLate(m.at, weighTime()) ? "Abendmessung, meist schwerer" : list.length > 1 && i === 0 ? "zählt für den Trend" : ""));
      b.onclick = () => edit(m);
      const x = el("button", "link", delArmedW === m.id ? "Wirklich?" : "Löschen"); x.type = "button";
      x.onclick = () => {
        if (delArmedW !== m.id) { delArmedW = m.id; renderList(); setTimeout(() => { if (delArmedW === m.id) { delArmedW = null; renderList(); } }, 3500); return; }
        delArmedW = null; delWeight(m.id); toast("Messung gelöscht"); if (editId === m.id) resetForm(); renderAll();
      };
      li.append(b, x); box.append(li);
    });
    box.hidden = !list.length;
  }
  window.weightDay = () => { if (editId) return; touched = false; prefDay = selKey === todayKey() ? null : selKey; prefill(); renderList(); };
  window.renderWeight = () => {
    prefill(); renderList();
    const { p, sum } = state(), h = $("wHint");
    $("wTrend").textContent = sum ? `Trend ${kg(sum.trend)} kg` : "";
    if (!sum) h.textContent = "Am besten morgens, nüchtern und nach dem Toilettengang. Vergessene Tage sind kein Problem.";
    else if (sum.daysSince > 0) h.textContent = `Zuletzt gewogen: ${sum.daysSince === 1 ? "gestern" : `vor ${sum.daysSince} Tagen`}. Lücken rechnet der Trend heraus.`;
    else h.textContent = p ? `${kg(Math.abs(sum.lost))} kg ${sum.lost >= 0 ? "geschafft" : "über dem Start"}, noch ${kg(sum.left)} kg bis zum Ziel.` : "Heute gewogen.";
    $("wGoalLink").hidden = !!p;
    renderGoal(); renderStatsW();
  };

  /* ---------- Abnehmziel (Einstellungen) ---------- */
  let goalDirty = false;
  const FIELDS = { gHeight: "heightCm", gStart: "startKg", gTarget: "targetKg", gWeeks: "weeks", gAge: "age" };
  function readGoal() {
    const p = { weighTime: $("gTime").value.slice(0, 5) || "07:30", sex: $("gSex").value };
    for (const [id, k] of Object.entries(FIELDS)) { const v = toNum($(id).value); p[k] = Number.isFinite(v) ? v : null; }
    return p;
  }
  function renderGoal() {
    const { p, ch, sum } = state();
    if (!goalDirty) {
      for (const [id, k] of Object.entries(FIELDS)) $(id).value = p && p[k] ? String(p[k]).replace(".", ",") : !p && id === "gWeeks" ? "13" : "";
      $("gTime").value = weighTime(); $("gSex").value = (p && p.sex) || "";
    }
    const info = $("gInfo"), lines = []; info.textContent = ""; info.hidden = !p; if (!p) return;
    if (ch) {
      lines.push(`Start: ${fmtFull(ch.startDate)}, dein erster Trainingstag.`);
      lines.push(`Zieldatum: ${fmtFull(ch.targetDate)}` + (ch.shift ? `, ${ch.shift} Tag${ch.shift === 1 ? "" : "e"} später als geplant, weil Training gefehlt hat.` : "."));
    } else lines.push("Die Challenge startet mit deinem ersten Trainingstag.");
    lines.push(`Das sind etwa ${kg((p.startKg - p.targetKg) / p.weeks, 2)} kg pro Woche.`);
    if (p.age && p.sex) { // Mifflin-St-Jeor, Faktor 1,2 für sitzenden Alltag
      const e = (10 * (sum ? sum.trend : p.startKg) + 6.25 * p.heightCm - 5 * p.age + (p.sex === "m" ? 5 : -161)) * 1.2;
      lines.push(`Grob geschätzter Energiebedarf bei viel Sitzen: ${nf.format(Math.round(e / 50) * 50)} kcal am Tag. Nur zur Orientierung.`);
    }
    lines.forEach((t) => info.append(el("div", "", t)));
  }
  function saveGoal() {
    const p = readGoal(), err = W.profileError(p), st = $("gStatus");
    st.textContent = err || ""; st.className = "status" + (err ? " err" : "");
    if (err) return;
    setSetting("profile", p); goalDirty = false; toast("Abnehmziel gespeichert"); renderAll();
  }

  /* ---------- Auswertung ---------- */
  let view = "tag";
  const VIEWS = { tag: "letzte 30 Tage", woche: "letzte 12 Wochen", monat: "letzte 12 Monate", gesamt: "Start bis Ziel" };
  const burpeesIn = (from, n) => { const tr = train(); let t = 0; for (let i = 0; i < n; i++) { const e = tr[W.addKey(from, i)]; if (e) t += e.total; } return t; };

  function tiles({ p, ch, sum }) {
    const box = $("wTiles"); box.textContent = "";
    const add = (n, v, s) => { const d = el("div", "stat"); d.append(el("small", "", n), el("b", "", v), el("em", "", s)); box.append(d); };
    add("Trend", `${kg(sum.trend)} kg`, sum.daysSince ? `gewogen vor ${sum.daysSince} T` : "heute gewogen");
    add("Tempo", sum.rate === null ? "–" : `${delta(sum.rate)} kg`, sum.rate === null ? "ab 2 Wochen" : "pro Woche");
    if (!p) return;
    add("Verloren", `${kg(sum.lost)} kg`, `noch ${kg(sum.left)} kg`);
    add("Weg", `${Math.round(sum.pct)} %`, "bis zum Ziel");
    if (sum.inBand !== null) add("Korridor", sum.inBand ? "Drin" : sum.vsPlan > 0 ? "Darüber" : "Darunter", `${delta(sum.vsPlan)} kg zum Plan`);
    if (ch) add("Zieldatum", fmtShort(fromKey(ch.targetDate)), ch.shift ? `+${ch.shift} T verschoben` : "nicht verschoben");
    add("Prognose", sum.eta ? fmtShort(fromKey(sum.eta)) : "–", sum.left === 0 ? "Ziel erreicht" : sum.eta ? "bei diesem Tempo" : "noch offen");
    add("BMI", kg(sum.bmi), "laut Trend");
  }

  function periodSlots(series) {
    const month = view === "monat";
    return W.periods(series, month ? "month" : "week").slice(-12).map((e) => {
      const d = fromKey(e.k);
      return { k: e.k, row: e, trend: e.trend, est: e.est, few: e.n > 0 && e.n < (month ? 10 : 3), points: e.avg === null ? [] : [{ f: 0.5, kg: e.avg, main: true }], burpees: burpeesIn(e.k, e.len),
        label: month ? MONTHS[d.getMonth()].slice(0, 3) : fmtShort(d), title: month ? `${MONTHS[d.getMonth()]} ${d.getFullYear()}` : `Woche ab ${fmtShort(d)}`,
        tip: [e.avg === null ? "nicht gewogen, geschätzt" : `Ø ${kg(e.avg)} kg aus ${e.n} von ${e.len} Tagen`, ...(e.delta === null ? [] : [`${delta(e.delta)} kg (${delta(e.pct)} %) zum Vorzeitraum`])] };
    });
  }
  function daySlots({ tk, p, ch, series, sum }) {
    const byDay = {}, trendOf = Object.fromEntries(series.map((d) => [d.k, d])), all = view === "gesamt", tr = train();
    weightList().forEach((m) => (byDay[m.at.slice(0, 10)] ||= []).push(m));
    let from = [series[0].k, all && ch ? ch.startDate : firstKey()].filter(Boolean).sort()[0], to = tk;
    if (!all) { const f = W.addKey(tk, -29); if (f > from) from = f; }
    else if (ch) { to = [tk, ch.targetDate].sort()[1]; if (sum.eta && sum.eta > to) to = [sum.eta, W.addKey(to, 60)].sort()[0]; }
    const line = ch ? Object.fromEntries(W.targetLine(p, ch, to).map((x) => [x.k, x.kg])) : {}, out = [];
    for (let k = from; k <= to; k = W.addKey(k, 1)) {
      const t = trendOf[k], prev = trendOf[W.addKey(k, -1)], ms = byDay[k] || [], d = fromKey(k), future = k > tk;
      const s = { k, label: fmtShort(d), title: fmtLong(d), burpees: tr[k] ? tr[k].total : 0, future, trend: t ? t.trend : null, est: !!(t && t.est) };
      s.points = (all ? ms.slice(0, 1) : ms).map((m, i) => ({ f: all ? 0.5 : (Number(m.at.slice(11, 13)) * 60 + Number(m.at.slice(14))) / 1440, kg: m.g / 1000, main: i === 0, odd: i === 0 && t && t.odd }));
      if (line[k] !== undefined) s.band = [line[k] - W.BAND, line[k] + W.BAND];
      if (all && p && k >= tk && sum.rate !== null && sum.rate < -0.05) { const v = sum.trend + (sum.rate / 7) * W.diffDays(tk, k); if (v >= p.targetKg - 0.05) s.proj = v; }
      s.tip = [...ms.map((m) => `${m.at.slice(11)} Uhr: ${kg(m.g / 1000)} kg${W.isLate(m.at, weighTime()) ? " (abends)" : ""}`), ...(t && t.odd ? ["Tippfehler? Zählt nur gedämpft."] : []),
        ...(prev && t ? [`${delta(t.trend - prev.trend, 2)} kg zum Vortag`] : []), ...(s.band ? [`Ziel ${kg(s.band[0])} bis ${kg(s.band[1])} kg`] : []), ...(s.proj && future ? [`Prognose ${kg(s.proj)} kg`] : [])];
      out.push(s);
    }
    return out;
  }

  // Zwei Felder übereinander auf einer Zeitachse: oben Gewicht, unten Training in Burpees, Läufe umgerechnet (bewusst keine zweite Skala im selben Feld).
  function draw(box, data) {
    box.textContent = ""; if (!data.length || !box.clientWidth) return;
    const Wd = Math.max(280, box.clientWidth), m = { t: 12, r: 8, l: 40 }, h1 = 190, gap = 30, h2 = 62, H = m.t + h1 + gap + h2 + 24, iw = Wd - m.l - m.r, step = iw / data.length;
    const vals = data.flatMap((d) => [d.trend, d.proj, ...(d.band || []), ...d.points.map((q) => q.kg)]).filter((v) => typeof v === "number");
    let lo = Math.min(...vals), hi = Math.max(...vals);
    if (hi - lo < 1.5) { const c = (hi + lo) / 2; lo = c - 0.75; hi = c + 0.75; }
    const u = [0.5, 1, 2, 5, 10, 20, 50].find((s) => (hi - lo) / s <= 5) || 100; lo = Math.floor(lo / u) * u; hi = Math.ceil(hi / u) * u;
    const X = (i, f = 0.5) => m.l + (i + f) * step, Y = (v) => m.t + h1 - ((v - lo) / (hi - lo)) * h1, base2 = m.t + h1 + gap + h2;
    const idx = data.map((d, i) => [d, i]);
    let o = `<svg viewBox="0 0 ${Wd} ${H}" height="${H}" role="img" aria-label="Gewichtstrend und Training, ${VIEWS[view]}">`;
    for (let v = lo; v <= hi + 1e-9; v += u) o += `<line class="grid" x1="${m.l}" x2="${Wd - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke-dasharray="3 3" opacity=".6"/><text class="axis" x="${m.l - 6}" y="${Y(v) + 4}" text-anchor="end">${kg(v, u < 1 ? 1 : 0)}</text>`;
    const bd = idx.filter(([d]) => d.band);
    if (bd.length > 1) o += `<polygon fill="var(--goal)" opacity=".2" points="${[...bd.map(([d, i]) => `${X(i)},${Y(d.band[1])}`), ...[...bd].reverse().map(([d, i]) => `${X(i)},${Y(d.band[0])}`)].join(" ")}"/>`;
    for (let i = 1; i < data.length; i++) { // geschätzte Abschnitte blasser
      const a = data[i - 1], b = data[i]; if (a.trend === null || b.trend === null) continue;
      o += `<line x1="${X(i - 1)}" y1="${Y(a.trend)}" x2="${X(i)}" y2="${Y(b.trend)}" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round"${b.est ? ' opacity=".45"' : ""}/>`;
    }
    const pj = idx.filter(([d]) => d.proj);
    if (pj.length > 1) o += `<polyline fill="none" stroke="var(--accent)" stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round" points="${pj.map(([d, i]) => `${X(i)},${Y(d.proj)}`).join(" ")}"/>`;
    const rad = data.length > 45 ? 2 : 4;
    idx.forEach(([d, i]) => d.points.forEach((q) => { o += `<circle cx="${X(i, q.f)}" cy="${Y(q.kg)}" r="${q.main ? rad : 3}" fill="${q.odd ? "var(--warn)" : q.main ? "#8a7a63" : "none"}" stroke="${q.main ? "var(--surface)" : "#8a7a63"}" stroke-width="1.5"${d.few ? ' opacity=".5"' : ""}/>`; }));
    if (data.length <= 45) idx.filter(([d]) => d.trend !== null && !d.future).slice(-1).forEach(([d, i]) => { o += `<circle cx="${X(i)}" cy="${Y(d.trend)}" r="5" fill="var(--accent)" stroke="var(--surface)" stroke-width="2"/>`; });
    const bmax = Math.max(1, ...data.map((d) => d.burpees)), bw = Math.max(1.5, Math.min(40, step - Math.min(6, step * 0.25)));
    o += `<text class="axis" x="${m.l}" y="${m.t + h1 + gap - 8}">Training (Burpees, Laufen umgerechnet)</text><text class="axis" x="${m.l - 6}" y="${base2 - h2 + 4}" text-anchor="end">${nf.format(bmax)}</text><line class="grid" x1="${m.l}" x2="${Wd - m.r}" y1="${base2}" y2="${base2}"/>`;
    idx.forEach(([d, i]) => {
      if (!d.burpees) return; const h = Math.max(2, (d.burpees / bmax) * h2), r = Math.min(4, bw / 2, h), x = X(i) - bw / 2, y = base2 - h;
      o += `<path fill="var(--bar)" d="M${x} ${base2}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + bw - r}Q${x + bw} ${y} ${x + bw} ${y + r}V${base2}Z"/>`;
    });
    const every = Math.ceil(data.length / Math.max(2, Math.floor(iw / 56)));
    idx.forEach(([d, i]) => { if ((data.length - 1 - i) % every === 0) o += `<text class="axis" x="${Math.min(X(i), Wd - 18)}" y="${H - 6}" text-anchor="middle">${d.label}</text>`; });
    box.innerHTML = o + `<line class="cross" y1="${m.t}" y2="${base2}" stroke="var(--muted)" stroke-width="1" opacity="0"/></svg>`;
    const svg = box.firstChild, cross = svg.querySelector(".cross"), tip = el("div", "tip"); tip.hidden = true; tip.style.transform = "translateX(-50%)"; tip.style.marginTop = "0"; box.append(tip);
    const show = (ev) => {
      const r = svg.getBoundingClientRect(), i = Math.max(0, Math.min(data.length - 1, Math.floor((((ev.clientX - r.left) / r.width) * Wd - m.l) / step))), d = data[i];
      cross.setAttribute("x1", X(i)); cross.setAttribute("x2", X(i)); cross.setAttribute("opacity", ".7");
      tip.textContent = ""; tip.append(el("div", "", d.title)); if (d.trend !== null) tip.append(el("b", "", `Trend ${kg(d.trend)} kg${d.est ? " (geschätzt)" : ""}`));
      d.tip.forEach((t) => tip.append(el("div", "", t))); if (!d.future) tip.append(el("div", "", `Training zählt ${nf.format(d.burpees)}`));
      tip.hidden = false; const half = tip.offsetWidth / 2;
      tip.style.left = Math.min(box.clientWidth - half, Math.max(half, (X(i) / Wd) * box.clientWidth)) + "px"; tip.style.top = m.t + h1 + 6 + "px";
    };
    svg.style.touchAction = "pan-y"; svg.addEventListener("pointerdown", show); svg.addEventListener("pointermove", show);
    svg.addEventListener("pointerleave", () => { tip.hidden = true; cross.setAttribute("opacity", "0"); });
  }

  function table(data, series) {
    const t = $("wTable"); t.textContent = ""; t.hidden = view === "gesamt"; if (t.hidden) return;
    const row = (cells, tag = "td") => { const tr = el("tr"); cells.forEach((c) => tr.append(el(tag, "", c))); t.append(tr); return tr; };
    if (view === "tag") {
      row(["Messung", "Uhrzeit", "kg", "Trend"], "th");
      const tr = Object.fromEntries(series.map((d) => [d.k, d]));
      weightList().reverse().filter((m) => m.at.slice(0, 10) >= data[0].k).forEach((m) => {
        const k = m.at.slice(0, 10), d = fromKey(k), r = row([`${WD[d.getDay()]} ${fmtShort(d)}`, m.at.slice(11), kg(m.g / 1000), tr[k] ? kg(tr[k].trend) : "–"]);
        r.className = "pick"; r.title = "Bearbeiten"; r.onclick = () => edit(m);
      });
    } else {
      row([view === "monat" ? "Monat" : "Woche ab", "Ø kg", "Trend", "Änderung", "Messtage"], "th");
      [...data].reverse().forEach(({ label, row: e }) => { const r = row([label, e.avg === null ? "–" : kg(e.avg), kg(e.trend), e.delta === null ? "–" : delta(e.delta), e.est ? "geschätzt" : `${e.n} von ${e.len}`]); if (e.est) r.style.opacity = ".6"; });
    }
  }
  function renderStatsW() {
    if ($("panel-auswerten").hidden || $("wPanel").hidden) return;
    const st = state(), has = !!st.sum; $("wEmpty").hidden = has; $("wTiles").hidden = !has; $("wChartCard").hidden = !has;
    if (!has) return;
    const data = view === "woche" || view === "monat" ? periodSlots(st.series) : daySlots(st);
    tiles(st); draw($("wChart"), data); table(data, st.series);
    $("wSince").textContent = VIEWS[view]; $("wLegBand").hidden = !data.some((d) => d.band); $("wLegProj").hidden = data.filter((d) => d.proj).length < 2;
    $("wLegPoint").textContent = data[0].row ? "Durchschnitt" : "Messung";
    const n = $("wNote"); n.textContent = st.sum.tooFast ? "Dein Trend sinkt gerade schneller als 1 kg pro Woche. Iss ruhig etwas mehr, langsamer hält länger." : "";
    n.hidden = !n.textContent;
  }
  window.renderWeightStats = renderStatsW;

  /* ---------- Verdrahtung ---------- */
  $("wSave").onclick = saveWeight; $("wCancel").onclick = resetForm;
  $("wKg").addEventListener("keydown", (e) => { if (e.key === "Enter") saveWeight(); });
  $("wKg").addEventListener("input", () => warn(""));
  $("wDate").addEventListener("input", () => { touched = true; renderList(); });
  $("wTime").addEventListener("input", () => { touched = true; });
  $("wGoalLink").onclick = () => { showTab("einstellungen"); $("gStart").focus(); };
  $("goalCard").addEventListener("input", () => { goalDirty = true; }); $("gSave").onclick = saveGoal;
  document.querySelectorAll("[data-w]").forEach((b) => b.onclick = () => { view = b.dataset.w; document.querySelectorAll("[data-w]").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); renderStatsW(); });
  setInterval(() => { if (!document.hidden) prefill(); }, 30000); // „jetzt“ bleibt jetzt
  window.renderWeight();
})();
