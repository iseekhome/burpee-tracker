"use strict";
/* =====================================================================
   Laufen: Eingabe (Erfassen, für den oben gewählten Tag) und Auswertung (Auswerten → Laufen).
   Rechnet nichts selbst, siehe runs.js. Nutzt die Globals aus app.js.
   ===================================================================== */
(function () {
  const R = window.Runs;
  const de = (v, n) => v.toLocaleString("de-DE", { minimumFractionDigits: n, maximumFractionDigits: n });
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const FIELDS = ["min", "sec", "km", "inc", "kcal"], input = (f) => $("r" + f[0].toUpperCase() + f.slice(1));
  const dayName = (k) => (k === todayKey() ? "Heute" : k === keyOf(addDays(new Date(), -1)) ? "Gestern" : `${WD[fromKey(k).getDay()]} ${fmtShort(fromKey(k))}`);

  /* ---------- Eingabe ---------- */
  let editId = null, delArmedR = null;
  const read = () => R.parse(Object.fromEntries(FIELDS.map((f) => [f, input(f).value])));
  function warn(t) { $("rWarn").textContent = t; $("rWarn").hidden = !t; }
  function preview() {
    const { run } = read();
    $("rPreview").textContent = run ? [`${de(R.speed(run), 1)} km/h`, `${R.pace(run)} min/km`, ...(run.inc ? [`${nf.format(R.climb(run))} Höhenmeter`] : []), `zählt wie ${nf.format(R.worth(run, runRate()))} Burpees`].join(" · ")
      : "Tempo und Geschwindigkeit rechnet die App selbst aus.";
  }
  function resetForm() {
    editId = null; FIELDS.forEach((f) => { input(f).value = ""; }); warn("");
    $("rSave").textContent = "Lauf speichern"; $("rCancel").hidden = true; preview(); renderList();
  }
  function saveRun() {
    const { run, error } = read(); if (error) return warn(error);
    const was = editId, far = Math.max(0, ...runList().filter((r) => r.id !== was).map((r) => r.m));
    putRun(was, selKey, run);
    toast(was ? "Lauf geändert" : far && run.m > far ? `Dein längster Lauf: ${de(run.m / 1000, 2)} km!` : "Lauf gespeichert");
    resetForm(); renderAll();
  }
  function edit(r) {
    if (selKey !== r.d) selectDay(r.d);
    if (selKey !== r.d) return; // ungespeicherte Burpees: selectDay hat gewarnt
    editId = r.id; warn("");
    input("min").value = Math.floor(r.s / 60); input("sec").value = r.s % 60 || ""; input("km").value = String(r.m / 1000).replace(".", ",");
    input("inc").value = r.inc ? String(r.inc / 10).replace(".", ",") : ""; input("kcal").value = r.kcal || "";
    $("rSave").textContent = "Lauf ändern"; $("rCancel").hidden = false; preview(); renderList();
    if ($("panel-erfassen").hidden) showTab("erfassen");
    $("runCard").scrollIntoView({ block: "center" });
  }
  function renderList() {
    const box = $("rList"), list = runList().filter((r) => r.d === selKey); box.textContent = "";
    $("rDay").textContent = dayName(selKey);
    list.forEach((r) => {
      const li = el("li", r.id === editId ? "on" : ""), b = el("button", "wpick"); b.type = "button";
      b.setAttribute("aria-label", `Lauf über ${de(r.m / 1000, 2)} km bearbeiten`);
      b.append(el("b", "", `${de(r.m / 1000, 2)} km`), el("span", "", `${R.hms(r.s)} min`), el("small", "", `${de(R.speed(r), 1)} km/h${r.inc ? ` · ${de(r.inc / 10, 1)} %` : ""}`));
      b.onclick = () => edit(r);
      const x = el("button", "link", delArmedR === r.id ? "Wirklich?" : "Löschen"); x.type = "button";
      x.onclick = () => {
        if (delArmedR !== r.id) { delArmedR = r.id; renderList(); setTimeout(() => { if (delArmedR === r.id) { delArmedR = null; renderList(); } }, 3500); return; }
        delArmedR = null; delRun(r.id); toast("Lauf gelöscht"); if (editId === r.id) resetForm(); renderAll();
      };
      li.append(b, x); box.append(li);
    });
    box.hidden = !list.length;
  }
  window.runDay = () => { if (editId) resetForm(); else renderList(); };
  window.renderRuns = () => {
    if (editId && (!store.runs[editId] || store.runs[editId].d !== selKey)) resetForm(); // per Sync gelöscht oder Tag gewechselt
    if (document.activeElement !== $("runRateInput")) $("runRateInput").value = String(runRate()).replace(".", ",");
    preview(); renderList();
  };

  /* ---------- Auswertung ---------- */
  let view = "lauf";
  const sum = (list, k) => list.reduce((a, r) => a + r[k], 0);
  const mondayOf = (k) => { const d = fromKey(k); return keyOf(addDays(d, -((d.getDay() + 6) % 7))); };
  function renderRunStats() {
    if ($("panel-auswerten").hidden || $("rPanel").hidden) return;
    const list = runList(), has = !!list.length; $("rEmpty").hidden = has; $("rTiles").hidden = $("rChartCard").hidden = $("rTableCard").hidden = !has;
    if (!has) return;
    const box = $("rTiles"), tk = todayKey(), week = list.filter((r) => mondayOf(r.d) === mondayOf(tk)); box.textContent = "";
    const add = (n, v, s) => { const d = el("div", "stat"); d.append(el("small", "", n), el("b", "", v), el("em", "", s)); box.append(d); };
    const far = list.reduce((a, r) => (r.m > a.m ? r : a)), all = { s: sum(list, "s"), m: sum(list, "m") };
    add("Diese Woche", `${de(sum(week, "m") / 1000, 1)} km`, `${week.length} ${week.length === 1 ? "Lauf" : "Läufe"}`);
    add("Längster Lauf", `${de(far.m / 1000, 2)} km`, fmtLong(fromKey(far.d)).replace(/^\w+, /, ""));
    add("Ø Tempo", R.pace(all), `min/km, ${de(R.speed(all), 1)} km/h`);
    add("Gesamt", `${de(all.m / 1000, 1)} km`, `${list.length} ${list.length === 1 ? "Lauf" : "Läufe"}, ${nf.format(Math.round(all.s / 60))} min`);

    let data;
    const bar = (m, rest) => ({ v: m / 1000, run: m / 1000, main: `${de(m / 1000, 2)} km`, ...rest });
    if (view === "lauf") data = list.slice(-20).map((r) => bar(r.m, { r, label: fmtShort(fromKey(r.d)), title: fmtLong(fromKey(r.d)), sub: `${R.hms(r.s)} min · ${de(R.speed(r), 1)} km/h` }));
    else {
      data = [];
      for (let k = mondayOf(tk), i = 0; i < 12 && k >= mondayOf(list[0].d); i++, k = keyOf(addDays(fromKey(k), -7))) {
        const w = list.filter((r) => mondayOf(r.d) === k);
        data.unshift(bar(sum(w, "m"), { label: fmtShort(fromKey(k)), title: `Woche ab ${fmtLong(fromKey(k))}`, sub: `${w.length} ${w.length === 1 ? "Lauf" : "Läufe"}` }));
      }
    }
    barChart($("rChart"), data, { label: view === "lauf" ? "Kilometer pro Lauf" : "Kilometer pro Woche", empty: "", onPick: (d) => { if (d.r) edit(d.r); } });
    $("rSince").textContent = view === "lauf" ? (list.length > 20 ? "letzte 20 Läufe" : "alle Läufe") : "letzte 12 Wochen";

    const t = $("rTable"); t.textContent = "";
    const row = (cells, tag = "td") => { const tr = el("tr"); cells.forEach((c) => tr.append(el(tag, "", c))); t.append(tr); return tr; };
    row(["Datum", "Dauer", "km", "km/h", "Steig. %", "kcal"], "th");
    [...list].reverse().forEach((r) => {
      const d = fromKey(r.d), tr = row([`${fmtShort(d)}${d.getFullYear() !== new Date().getFullYear() ? String(d.getFullYear()).slice(2) : ""}`,
        R.hms(r.s), de(r.m / 1000, 2), de(R.speed(r), 1), r.inc ? de(r.inc / 10, 1) : "–", r.kcal ? nf.format(r.kcal) : "–"]);
      tr.className = "pick"; tr.title = "Bearbeiten"; tr.onclick = () => edit(r);
    });
  }
  window.renderRunStats = renderRunStats;

  /* ---------- Verdrahtung ---------- */
  $("rSave").onclick = saveRun; $("rCancel").onclick = resetForm;
  FIELDS.forEach((f) => {
    input(f).addEventListener("input", () => { warn(""); preview(); });
    input(f).addEventListener("keydown", (e) => { if (e.key === "Enter") saveRun(); });
  });
  let rateT;
  $("runRateInput").addEventListener("input", () => {
    const v = R.num($("runRateInput").value); clearTimeout(rateT);
    if (!(v >= 0 && v <= 20) || $("runRateInput").value.trim() === "") return;
    rateT = setTimeout(() => { setSetting("runRate", v); renderAll(); toast(`1 Minute Laufen zählt wie ${String(v).replace(".", ",")} Burpees`); }, 700);
  });
  document.querySelectorAll("[data-rv]").forEach((b) => b.onclick = () => { view = b.dataset.rv; document.querySelectorAll("[data-rv]").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); renderRunStats(); });
  window.renderRuns(); renderRunStats();
})();
