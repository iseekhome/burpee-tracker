"use strict";
/* =====================================================================
   Android-only: local notifications (no server, no Claude, no internet).
   Runs after app.js and reuses its globals (store, days, goal, …).
   In the browser this file does nothing.
   ===================================================================== */
(function () {
  if (!IS_NATIVE) return;
  const AppP = window.Capacitor.Plugins.App;
  if (AppP) {
    AppP.addListener("appUrlOpen", (e) => pairFromAppUrl(e.url));
    AppP.getLaunchUrl().then((r) => r && pairFromAppUrl(r.url)).catch(() => {});
  }
  const LN = window.Capacitor.Plugins.LocalNotifications;
  if (!LN) return;

  const NKEY = "burpee.notify.v1";
  const DAYS_AHEAD = 14;
  const ID_EVENING = 1000, ID_WEIGH = 1100, ID_PLANNED_END = 1200, ID_TEST = 9000;
  const CHANNEL = "reminders";

  let ncfg = Object.assign({ evening: true, eveningTime: "21:30", weigh: true, asked: false }, readJson(NKEY));
  function readJson(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }
  function saveN() { try { localStorage.setItem(NKEY, JSON.stringify(ncfg)); } catch (e) {} }

  // 1.4: neue Standardzeit 21:30. Nur wer noch die alte Standardzeit hat, wird einmalig umgestellt.
  if (!ncfg.v14) { if (ncfg.eveningTime === "19:00") ncfg.eveningTime = "21:30"; ncfg.v14 = true; saveN(); }

  const atTime = (d, hhmm) => { const [h, m] = hhmm.split(":").map(Number); const x = new Date(d); x.setHours(h, m, 0, 0); return x; };
  const mondayOf = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return addDays(x, -((x.getDay() + 6) % 7)); };
  function weekTotal(monday, uptoKey) {
    let t = 0; const tr = train();
    for (let i = 0; i < 7; i++) { const k = keyOf(addDays(monday, i)); if (k > uptoKey) break; const e = tr[k]; if (e) t += e.total; }
    return t;
  }

  // Text for the evening message of day d, from what is known right now.
  // Text der Abend-Erinnerung für Tag d, aus dem heutigen Stand. Eine Info pro Zeile
  // (Android zeigt aufgeklappt den ganzen Text, zugeklappt nur die erste Zeile).
  function eveningText(d) {
    const k = keyOf(d), tk = todayKey(), g = goal();
    const wk = weekTotal(mondayOf(d), tk < k ? tk : k), wg = weekGoal();
    const week = [];
    if (wg > 0) {
      const left = Math.max(0, wg - wk), daysLeft = 7 - ((d.getDay() + 6) % 7), pct = Math.round((wk / wg) * 100);
      if (left === 0) week.push(`Wochenziel geschafft: ${nf.format(wk)} von ${nf.format(wg)} (${pct} %)`);
      else week.push(`Woche: ${nf.format(wk)} von ${nf.format(wg)} (${pct} %)`,
        `Noch ${nf.format(left)}, also ${nf.format(Math.ceil(left / daysLeft))} pro Tag bis Sonntag`);
    } else week.push(wk > 0 ? `Diese Woche bisher: ${nf.format(wk)}` : "Neue Woche, neue Runde");
    if (k === tk && train()[k]) return praiseText(k, train()[k], g, week);
    return { title: "Zeit für dein Training", body: [...week, ...(g ? [`Tagesziel heute: ${g}`] : []), "Ein Satz Burpees oder eine Runde Laufband reicht schon."].join("\n") };
  }

  // Belohnung statt Erinnerung: Heute wurde schon trainiert. Lob, Stand und ein Vorschlag für den nächsten Rang.
  const PRAISE = {
    goal: ["Bärenstark, Tagesziel geschafft!", "Der Bär verneigt sich vor dir!", "Tagesziel erlegt. Stark!", "Heute warst du nicht zu bremsen!"],
    run: ["Schön gelaufen heute!", "Das Laufband spricht von dir!", "Starke Runde, gut gemacht!"],
    burpee: ["Stark, du warst heute dran!", "Der Boden kennt dich jetzt. Gut gemacht!", "Saubere Burpees heute!"],
    both: ["Burpees und Laufband? Bärenstark!", "Doppelt trainiert, doppelt stolz!"],
  };
  const dayName = (key) => fromKey(key).toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });
  function praiseText(k, e, g, week) {
    const did = [e.b && `${nf.format(e.b)} Burpees`, e.m && `${(e.m / 1000).toLocaleString("de-DE", { maximumFractionDigits: 2 })} km gelaufen`].filter(Boolean).join(" und ");
    const list = PRAISE[g && e.total >= g ? "goal" : e.b && e.m ? "both" : e.m ? "run" : "burpee"], n = gloryNext();
    const body = [`Heute: ${did}${g && e.total < g ? `, noch ${nf.format(g - e.total)} bis zum Tagesziel` : ""}`,
      `Rang: ${n.rank}, ${nf.format(n.pts)} ${Math.abs(n.pts) === 1 ? "Punkt" : "Punkte"}`];
    if (n.streak > 1) body.push(`${n.streak} Tage in Folge aktiv`);
    body.push(week[0], rankHint(k, g, n));
    return { title: list[fromKey(k).getDate() % list.length], body: body.join("\n") };
  }
  function rankHint(k, g, n) {
    if (n.target === null) return "Du bist ganz oben. Genieß die Aussicht!";
    const p = planTarget(train(), g, k, n.target), name = n.known ? `„${n.known}“` : "der nächste Rang";
    if (!p) return "Jeder aktive Tag bringt dich dem nächsten Rang näher.";
    const rate = runRate(), what = `${p.n} Burpees${rate > 0 ? ` oder ${Math.ceil(p.n / rate)} Min. Laufband` : ""}`;
    if (p.to === p.from) return `Tipp: Morgen ${what}, dann ist ${name} fällig!`;
    return p.sunday ? `Tipp: Ab morgen täglich ${what}, dann ist ${name} am ${fromKey(p.to).toLocaleDateString("de-DE", { weekday: "long" })} fällig!`
      : `Tipp: Mit täglich ${what} ist ${name} am ${dayName(p.to)} fällig.`;
  }

  // Wiege-Erinnerung für Tag k, oder null: heute schon gewogen bzw. Gewicht wird (noch) nicht genutzt.
  const weighAt = () => (getSetting("profile", null) || {}).weighTime || "07:30";
  const WEIGH = ["Kurz auf die Waage, dann Kaffee.", "Zahl ablesen, eintragen, fertig.", "Nur der Trend zählt. Die Waage will trotzdem Hallo sagen.", "Zehn Sekunden für den Trend.", "Barfuß, nüchtern, unbeeindruckt."];
  const SHY = ["Deine Waage fragt, ob ihr noch Freunde seid.", "Die Waage hat eine Vermisstenanzeige aufgegeben.", "Auf der Waage wächst schon Moos."];
  function weighText(k) {
    const list = weightList(); if (!list.length && !getSetting("profile", null)) return null;
    const last = list.length ? list.at(-1).at.slice(0, 10) : null; if (last === k) return null;
    const n = last ? Weight.diffDays(last, k) : 0, i = fromKey(k).getDate();
    return n >= 7 ? { title: `${n} Tage ohne Waage`, body: SHY[i % SHY.length] } : { title: "Ab auf die Waage", body: WEIGH[i % WEIGH.length] };
  }

  let planT;
  function planSoon() { clearTimeout(planT); planT = setTimeout(plan, 800); }

  async function plan() {
    try {
      const perm = await LN.checkPermissions();
      const pending = (await LN.getPending()).notifications || [];
      const ours = pending.filter(n => n.id >= ID_EVENING && n.id < ID_PLANNED_END);
      if (ours.length) await LN.cancel({ notifications: ours.map(n => ({ id: n.id })) });
      if (perm.display !== "granted") return renderN();
      const now = new Date(), list = [];
      for (let i = 0; i < DAYS_AHEAD; i++) {
        const d = addDays(now, i), at = atTime(d, ncfg.eveningTime), w = ncfg.weigh && weighText(keyOf(d)), wAt = atTime(d, weighAt());
        if (w && wAt > now) list.push({ id: ID_WEIGH + i, title: w.title, body: w.body, channelId: CHANNEL, smallIcon: "ic_stat_burpee", iconColor: "#5cc0b6", schedule: { at: wAt, allowWhileIdle: true } });
        if (!ncfg.evening || at <= now) continue;
        const t = eveningText(d);
        list.push({ id: ID_EVENING + i, title: t.title, body: t.body, channelId: CHANNEL, smallIcon: "ic_stat_burpee", iconColor: "#5cc0b6",
          schedule: { at, allowWhileIdle: true } });
      }
      if (list.length) await LN.schedule({ notifications: list });
    } catch (e) { console.warn("notify plan", e); }
    renderN();
  }

  async function test() {
    const perm = await ensurePermission();
    if (perm !== "granted") return toast("Benachrichtigungen sind für die App ausgeschaltet.");
    const t = eveningText(new Date());
    await LN.schedule({ notifications: [{ id: ID_TEST, title: t.title, body: t.body + " (Test)", channelId: CHANNEL, smallIcon: "ic_stat_burpee", iconColor: "#5cc0b6",
      schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true } }] });
    toast("Test kommt in 5 Sekunden");
  }

  async function ensurePermission() {
    let p = await LN.checkPermissions();
    if (p.display !== "granted") p = await LN.requestPermissions();
    ncfg.asked = true; saveN();
    return p.display;
  }

  async function renderN() {
    const card = $("notifyCard"); if (!card) return;
    card.hidden = false;
    $("nEvening").checked = !!ncfg.evening;
    $("nEveningTime").value = ncfg.eveningTime;
    $("nWeigh").checked = !!ncfg.weigh; $("nWeighText").textContent = `Wiege-Erinnerung um ${weighAt()} Uhr (Uhrzeit unter „Abnehmziel“)`;
    let perm = "prompt", exact = "granted";
    try { perm = (await LN.checkPermissions()).display; } catch (e) {}
    try { exact = (await LN.checkExactNotificationSetting()).exact_alarm; } catch (e) {}
    $("nPermRow").hidden = perm === "granted";
    $("nExactRow").hidden = exact === "granted" || perm !== "granted";
    try { const p = (await LN.getPending()).notifications || []; const n = p.filter(x => x.id >= ID_EVENING && x.id < ID_PLANNED_END).length;
      $("nStatus").textContent = perm !== "granted" ? "Aus" : n ? `${n} geplant` : "Keine geplant"; } catch (e) {}
  }

  $("nEvening").onchange = async (e) => { ncfg.evening = e.target.checked; saveN(); if (ncfg.evening) await ensurePermission(); plan(); };
  $("nWeigh").onchange = async (e) => { ncfg.weigh = e.target.checked; saveN(); if (ncfg.weigh) await ensurePermission(); plan(); };
  $("nEveningTime").onchange = (e) => { if (/^\d{2}:\d{2}$/.test(e.target.value)) { ncfg.eveningTime = e.target.value; saveN(); plan(); } };
  $("nTestBtn").onclick = () => test().catch(() => toast("Test fehlgeschlagen"));
  $("nPermBtn").onclick = async () => { await ensurePermission(); plan(); };
  $("nExactBtn").onclick = async () => { try { await LN.changeExactNotificationSetting(); } catch (e) {} renderN(); };

  document.addEventListener("burpee:changed", planSoon);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") planSoon(); });

  (async () => {
    try { await LN.createChannel({ id: CHANNEL, name: "Erinnerungen", description: "Abend-Erinnerung und Wochenstand", importance: 4, vibration: true }); } catch (e) {}
    if (!ncfg.asked) await ensurePermission().catch(() => {}); // ask once on first start
    plan();
  })();
})();
