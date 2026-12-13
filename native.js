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
  const ID_EVENING = 1000, ID_TEST = 9000;
  const CHANNEL = "reminders";

  let ncfg = Object.assign({ evening: true, eveningTime: "19:00", asked: false }, readJson(NKEY));
  function readJson(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }
  function saveN() { try { localStorage.setItem(NKEY, JSON.stringify(ncfg)); } catch (e) {} }

  const atTime = (d, hhmm) => { const [h, m] = hhmm.split(":").map(Number); const x = new Date(d); x.setHours(h, m, 0, 0); return x; };
  const mondayOf = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return addDays(x, -((x.getDay() + 6) % 7)); };
  function weekTotal(monday, uptoKey) {
    let t = 0;
    for (let i = 0; i < 7; i++) { const k = keyOf(addDays(monday, i)); if (k > uptoKey) break; const e = days()[k]; if (e) t += e.total; }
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
    } else week.push(wk > 0 ? `Diese Woche bisher: ${nf.format(wk)} Burpees` : "Neue Woche, neue Runde");
    const e = k === tk ? days()[k] : null;
    if (e && g && e.total >= g) return { title: "Tagesziel geschafft", body: [`${e.total} Burpees heute`, ...week].join("\n") };
    if (e) return { title: `${e.total} Burpees heute`, body: [...(g ? [`Noch ${g - e.total} bis zum Tagesziel`] : []), ...week].join("\n") };
    return { title: "Zeit für ein paar Burpees", body: [...week, ...(g ? [`Tagesziel heute: ${g}`] : []), "Ein Satz reicht schon."].join("\n") };
  }


  let planT;
  function planSoon() { clearTimeout(planT); planT = setTimeout(plan, 800); }

  async function plan() {
    try {
      const perm = await LN.checkPermissions();
      const pending = (await LN.getPending()).notifications || [];
      const ours = pending.filter(n => n.id >= ID_EVENING && n.id < ID_EVENING + 100);
      if (ours.length) await LN.cancel({ notifications: ours.map(n => ({ id: n.id })) });
      if (perm.display !== "granted" || !ncfg.evening) return renderN();
      const now = new Date(), list = [];
      for (let i = 0; i < DAYS_AHEAD; i++) {
        const d = addDays(now, i), at = atTime(d, ncfg.eveningTime);
        if (at <= now) continue;
        const t = eveningText(d);
        list.push({ id: ID_EVENING + i, title: t.title, body: t.body, channelId: CHANNEL, smallIcon: "ic_stat_burpee", iconColor: "#22d3ee",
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
    await LN.schedule({ notifications: [{ id: ID_TEST, title: t.title, body: t.body + " (Test)", channelId: CHANNEL, smallIcon: "ic_stat_burpee", iconColor: "#22d3ee",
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
    let perm = "prompt", exact = "granted";
    try { perm = (await LN.checkPermissions()).display; } catch (e) {}
    try { exact = (await LN.checkExactNotificationSetting()).exact_alarm; } catch (e) {}
    $("nPermRow").hidden = perm === "granted";
    $("nExactRow").hidden = exact === "granted" || perm !== "granted";
    try { const p = (await LN.getPending()).notifications || []; const n = p.filter(x => x.id >= ID_EVENING && x.id < ID_EVENING + 100).length;
      $("nStatus").textContent = perm !== "granted" ? "Aus" : n ? `${n} geplant` : "Keine geplant"; } catch (e) {}
  }

  $("nEvening").onchange = async (e) => { ncfg.evening = e.target.checked; saveN(); if (ncfg.evening) await ensurePermission(); plan(); };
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
