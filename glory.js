"use strict";
/* =====================================================================
   Ruhm: Punkte, Ränge, Trophäen, Burpi. Portiert aus der Claude-Version.
   Namen und Grenzen der Ränge/Trophäen stehen absichtlich nur kodiert in S.
   Punkte-Regeln: points.js. Gesehene Popups: Setting "seen" (synchronisiert).
   ===================================================================== */
{
const H={"PILL":"<div class=\"streak pts\" id=\"ptsPill\" title=\"Deine Punkte\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path fill=\"#e9a820\" d=\"M6 3h12l4 6-10 12L2 9z\"/><path fill=\"#fff1c9\" d=\"M6 3l3 6h6l3-6zM2 9h20L12 21z\" opacity=\".45\"/></svg><span><b id=\"ptsN\">0</b> <span class=\"lbl\">Pkt</span></span></div>","TAB":"<button type=\"button\" role=\"tab\" id=\"tab-ruhm\" data-tab=\"ruhm\" aria-selected=\"false\">Ruhm</button>","MINI":"<button type=\"button\" class=\"card mini\" id=\"miniCard\" aria-label=\"Zum Ruhm-Bereich\">\n    <span id=\"miniArt\"></span>\n    <span><b id=\"miniRank\">…</b><span class=\"p\" id=\"miniPts\"></span><span class=\"t\" id=\"miniThreat\"></span></span>\n  </button>","PANEL":"<div class=\"panel\" id=\"panel-ruhm\" role=\"tabpanel\" aria-labelledby=\"tab-ruhm\" hidden>\n  <section class=\"card hero\" aria-labelledby=\"heroRank\">\n    <div id=\"heroArt\"></div>\n    <div>\n      <div class=\"kick\">Dein aktueller Rang</div>\n      <h3 id=\"heroRank\">…</h3>\n      <p class=\"flav\" id=\"heroFlavor\"></p>\n      <div class=\"num\" id=\"heroPts\">0</div><div class=\"since\">Punkte</div>\n      <div class=\"hint\" id=\"heroHint\"></div>\n      <div class=\"threat\" id=\"heroThreat\"></div>\n      <button type=\"button\" class=\"iconsave\" data-icon-save>Als Handy-Icon speichern</button>\n    </div>\n  </section>\n  <section class=\"gstats\">\n    <div class=\"hg\"><div id=\"hgArt\"></div><small>Füllstand vs. Höchststand</small></div>\n    <div class=\"stat\"><small>Höchststand</small><b id=\"gPeak\">0</b><em>Punkte</em></div>\n    <div class=\"stat\"><small>Gnadenmarken</small><b id=\"gJok\">0</b><em>von max. 3</em></div>\n    <div class=\"stat\"><small>Strafen</small><b id=\"gPen\" style=\"color:var(--danger)\">0</b><em>Punkte verloren</em></div>\n    <div class=\"stat\"><small>Längste Serie</small><b id=\"gStreak\">0</b><em>Tage</em></div>\n  </section>\n  <section class=\"card\"><div class=\"card-head\"><h2>Punkteverlauf</h2><span class=\"since\">Sterne = neuer Rang, rot = Strafe</span></div><div id=\"ptsChart\"></div></section>\n  <section class=\"card\"><div class=\"card-head\"><h2>Trophäen</h2><span class=\"since\" id=\"achCount\"></span></div><div class=\"achgrid\" id=\"achGrid\"></div></section>\n  <section class=\"card\"><div class=\"card-head\"><h2>Ruhmesleiter</h2></div><ul class=\"ladder\" id=\"ladder\"></ul></section>\n  <section class=\"card\"><div class=\"card-head\"><h2>Punktebuch</h2><span class=\"since\">letzte 30 Buchungen</span></div><ul class=\"plog\" id=\"plog\"></ul></section>\n  <section class=\"card rules\"><details><summary>Wie Punkte entstehen und vergehen</summary><ul>\n    <li><b>+1</b> pro Burpee. Läufe werden umgerechnet, normal +1 pro Minute.</li>\n    <li><b>+25</b> fürs Tagesziel, nochmal <b>+25</b> fürs doppelte Tagesziel.</li>\n    <li><b>Serienbonus:</b> 2 Punkte pro Serientag, ab dem 2. Tag, bis maximal +60 am Tag.</li>\n    <li><b>+50</b> für jeden neuen Tagesrekord bei Burpees.</li>\n    <li><b>Faulheitssteuer:</b> jeder verpasste Tag kostet, und zwar doppelt so viel wie der davor: −20, −40, −80, −160, −320, danach −500 pro Tag. Punkte können ins Minus fallen. Der heutige Tag zählt erst ab Mitternacht.</li>\n    <li><b>Gnadenmarke:</b> je 7 Tage am Stück gibt es eine (max. 3). Sie schluckt den ersten verpassten Tag einer Pause, nicht mehr.</li>\n    <li>Dein Rang hängt an deinen <b>aktuellen</b> Punkten. Wer faul ist, steigt ab. Namen und Grenzen der Ränge und Trophäen bleiben geheim, bis du sie erreichst.</li>\n  </ul></details></section>\n </div>","MODAL":"<div class=\"gm\" id=\"gm\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"gmTitle\"><div class=\"fx\" id=\"gmFx\"></div><div class=\"box\"><div class=\"art\" id=\"gmArt\"></div><div class=\"kick\" id=\"gmKick\"></div><h3 id=\"gmTitle\"></h3><p id=\"gmText\"></p><button type=\"button\" class=\"iconsave\" id=\"gmIcon\" data-icon-save hidden>Neues Icon speichern</button><button type=\"button\" class=\"btn\" id=\"gmBtn\">Weiter</button></div></div>"};
const mk=(h)=>{const t=document.createElement("template");t.innerHTML=h;return t.content.firstElementChild;};
const st=document.getElementById("streak"),pills=document.createElement("div");pills.className="pills";st.before(pills);pills.append(mk(H.PILL),st);const fsB=document.getElementById("fsBtn");if(fsB)pills.append(fsB);
const tab=mk(H.TAB);document.getElementById("tab-erfassen").after(tab);tab.onclick=()=>showTab("ruhm");
document.getElementById("panel-erfassen").prepend(mk(H.MINI));
document.getElementById("panel-auswerten").after(mk(H.PANEL));
document.body.append(mk(H.MODAL));
}
{
/* ===== Ruhm: Punkte, Ränge, Trophäen, Strafen. Namen & Grenzen sind absichtlich verschlüsselt. ===== */
const S = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob("eyJyIjpbWy0xMDAwMDAwMDAwLCJTY2hpbW1lbG5kZXIgU29mYWJlenVnIiwiUGlsemUgaGFiZW4gZGljaCBhbHMgV2lydCBhZG9wdGllcnQuIER1IGJpc3QgamV0enQgb2ZmaXppZWxsIGVpbiDDlmtvc3lzdGVtLiJdLFstMzAwMCwiRm9zc2lsIGltIEZlcm5zZWhzZXNzZWwiLCJBcmNow6RvbG9nZW4gaGFiZW4gYW5nZWZyYWd0LCBvYiBzaWUgZGljaCBhdXNncmFiZW4gZMO8cmZlbi4iXSxbLTE1MDAsIkNoaXBza3LDvG1lbCBpbSBCYXVjaG5hYmVsIiwiRGVpbiBCYXVjaG5hYmVsIGhhdCBtZWhyIEJld2VndW5nIGdlc2VoZW4gYWxzIGRlaW5lIEJlaW5lLiJdLFstNzAwLCJDb3VjaC1LYXJ0b2ZmZWwgRGVsdXhlIiwiRGllIEZlcm5iZWRpZW51bmcgaXN0IGRhcyBzY2h3ZXJzdGUgR2V3aWNodCwgZGFzIGR1IG5vY2ggaGVic3QuIl0sWy0yNTAsIkdla29jaHRlIE51ZGVsIiwiV2VpY2guIFNjaGxhZmYuIExhdXdhcm0uIERhcyBiaXN0IGR1IGdlcmFkZS4iXSxbMCwiRnJpc2NoIGdlc2NobMO8cGZ0ZXMgRmF1bHRpZXIiLCJBbGxlIGZhbmdlbiBpcmdlbmR3byBhbi4gRHUgZsOkbmdzdCBnYW56IHVudGVuIGFuLiJdLFs4MCwiWmFwcGVsbmRlciBQdWRkaW5nIiwiRGEgYmV3ZWd0IHNpY2ggd2FzISBWZXJtdXRsaWNoIGR1LiJdLFsyNTAsIldhY2tlbHB1ZGRpbmcgbWl0IEFtYml0aW9uZW4iLCJOb2NoIHdhY2tlbGlnLCBhYmVyIG1pdCBlaW5lbSBQbGFuLiJdLFs1MDAsIkjDvHBmZW5kZSBCcmF0d3Vyc3QiLCJTYWZ0aWcsIHrDpGggdW5kIGVyc3RhdW5saWNoIHNwcnVuZ2hhZnQuIl0sWzkwMCwiTGVocmxpbmcgZGVzIEhlaWxpZ2VuIFNjaHdlacOfZXMiLCJEZXIgQm9kZW4ga2VubnQgamV0enQgZGVpbmVuIE5hbWVuLiJdLFsxNDAwLCJUZXBwaWNoa8O8c3NlciIsIkR1IHVuZCBkZXIgQm9kZW46IGVpbmUgQmV6aWVodW5nIG1pdCBIw7ZoZW4gdW5kIFRpZWZlbi4iXSxbMjEwMCwiU2Nod2l0emVuZGVyIEtvYm9sZCIsIktsZWluLCBsYXV0LCBuYXNzIHVuZCBuaWNodCBhdWZ6dWhhbHRlbi4iXSxbMzAwMCwiS25pZWtuYWNrZW5kZXIgS3JpZWdlciIsIkplZGVzIEtuYWNrZW4gaXN0IGVpbiBLcmllZ3NzY2hyZWkuIl0sWzQyMDAsIkd1bW1pYmFsbCBkZXMgR3JhdWVucyIsIkR1IHNwcmluZ3N0IHNvIG9mdCwgZGllIE5hY2hiYXJuIGhhbHRlbiBkaWNoIGbDvHIgZWluIEdlcsO8Y2h0LiJdLFs1ODAwLCJIZXJ6b2cgZGVyIEhhbXBlbGVpIiwiSGlubGVnZW4sIGhvY2hzcHJpbmdlbiwgSG9mIGhhbHRlbi4gV2llZGVyaG9sZW4uIl0sWzc4MDAsIlNwcnVuZ2tyYWZ0LVNjaGFtYW5lIiwiRHUgYmVzY2h3w7Zyc3QgTXVza2Vsa2F0ZXIgYXVzIGRlbSBOaWNodHMuIl0sWzEwMjAwLCJFcnpncmFmIGRlciBMaWVnZXN0w7x0emUiLCJEZWluIFdhcHBlbjogZWluIHNjaHdlacOfbmFzc2VyIFRlcHBpY2ggYXVmIHJvdGVtIEdydW5kLiJdLFsxMzAwMCwiQnVycGVlZ2VkZG9uIiwiRGVyIFdlbHR1bnRlcmdhbmcgZsO8ciBqZWRlIENvdWNoIGltIFVta3JlaXMgdm9uIDUga20uIl0sWzE2NTAwLCJUcmFtcG9saW4gaW4gTWVuc2NoZW5nZXN0YWx0IiwiUGh5c2lrZXIgaGFiZW4gRnJhZ2VuIGFuIGRpY2guIFZpZWxlIEZyYWdlbi4iXSxbMjA1MDAsIkdyb8OfbWVpc3RlciB2b24gQm9kZW4gdW5kIEx1ZnQiLCJEaWUgU2Nod2Vya3JhZnQgZnJhZ3QgZGljaCB2b3JoZXIgdW0gRXJsYXVibmlzLiJdLFsyNTUwMCwiS2Fpc2VyIHZvbiBTY2h3ZWnDn2hhdXNlbiIsIkRlaW4gVm9sazogTXVza2VsZmFzZXJuLiBEZWluIFRocm9uOiBkaWUgWW9nYW1hdHRlLiJdLFszMTUwMCwiSGFsYmdvdHQgZGVyIEjDvHBmZXJlaSIsIlN0ZXJibGljaGUgemVpZ2VuIGF1ZiBkaWNoIHVuZCBmbMO8c3Rlcm46IOKAnldpZSBvZnQgZWlnZW50bGljaD/igJwiXSxbMzg1MDAsIkJ1cnBlZS1QaMO2bml4IiwiRHUgZsOkbGxzdCBoaW4uIER1IHN0ZWhzdCBhdWYuIEltbWVyLiBXaWVkZXIuIl0sWzQ3MDAwLCJLb3NtaXNjaGVyIEJvZGVua251dHNjaGVyIiwiV2VubiBkdSBsYW5kZXN0LCBzY2hsYWdlbiBpbiBKYXBhbiBkaWUgU2Vpc21vZ3JhcGhlbiBhdXMuIl0sWzU3MDAwLCJEZXIgdW5hdWZoYWx0c2FtZSBGZWRlcmJvY2siLCJGZWRlcm4gaW0gS25pZSwgRmV1ZXIgaW0gSGVyemVuLCBTY2h3ZWnDnyDDvGJlcmFsbC4iXSxbNzAwMDAsIkxlZ2VuZGUsIGRpZSBQaHlzaW90aGVyYXBldXRlbiBmw7xyY2h0ZW4iLCJEZWluIE5hbWUgd2lyZCBpbiBSZWhhLUtsaW5pa2VuIG51ciBnZWZsw7xzdGVydC4iXSxbODUwMDAsIlNjaHdlcmtyYWZ0bGV1Z25lciIsIk5ld3RvbiBkcmVodCBzaWNoIGltIEdyYWIgdW0uIFNlaHIgb2Z0LiBXaWUgZWluIEJ1cnBlZS4iXSxbMTAwMDAwLCJCdXJwZWUtR290dGhlaXQgZGVzIE11bHRpdmVyc3VtcyIsIkVzIGdpYnQgbmljaHRzIG1laHIgenUgZXJyZWljaGVuLiBBdcOfZXIgbW9yZ2VuIHdpZWRlci4iXV0sImEiOltbInQxIiwiRGVyIGVyc3RlIEjDvHBmZXIiLCJEZWluZW4gYWxsZXJlcnN0ZW4gQnVycGVlIGVpbmdldHJhZ2VuLiIsInRvdCIsMSwwLCJtb3VudGFpbiJdLFsidDEwMCIsIkRyZWlzdGVsbGlnIHZlcnNjaHdpdHp0IiwiMTAwIEJ1cnBlZXMgaW5zZ2VzYW10LiIsInRvdCIsMTAwLDAsIm1vdW50YWluIl0sWyJ0NTAwIiwiSGFsYmVzIFRhdXNlbmQgQm9kZW5rw7xzc2UiLCI1MDAgQnVycGVlcyBpbnNnZXNhbXQuIiwidG90Iiw1MDAsMSwibW91bnRhaW4iXSxbInQxayIsIlRhdXNlbmRmw7zDn2xlciIsIjEuMDAwIEJ1cnBlZXMgaW5zZ2VzYW10LiIsInRvdCIsMTAwMCwxLCJtb3VudGFpbiJdLFsidDJrNSIsIlRlcHBpY2hicmVubmVyIiwiMi41MDAgQnVycGVlcyBpbnNnZXNhbXQuIiwidG90IiwyNTAwLDIsIm1vdW50YWluIl0sWyJ0NWsiLCJGw7xuZnRhdXNlbmRtYWwgYXVmZ2VzdGFuZGVuIiwiNS4wMDAgQnVycGVlcyBpbnNnZXNhbXQuIiwidG90Iiw1MDAwLDIsIm1vdW50YWluIl0sWyJ0MTBrIiwiWmVobnRhdXNlbmQgR3LDvG5kZSBmw7xyIE11c2tlbGthdGVyIiwiMTAuMDAwIEJ1cnBlZXMgaW5zZ2VzYW10LiIsInRvdCIsMTAwMDAsMywibW91bnRhaW4iXSxbInQyNWsiLCJFcmRiZWJlbmF1c2zDtnNlciIsIjI1LjAwMCBCdXJwZWVzIGluc2dlc2FtdC4iLCJ0b3QiLDI1MDAwLDMsIm1vdW50YWluIl0sWyJ0NTBrIiwiRGllIE5hY2hiYXJuIHJ1ZmVuIGRpZSBQb2xpemVpIiwiNTAuMDAwIEJ1cnBlZXMgaW5zZ2VzYW10LiIsInRvdCIsNTAwMDAsNCwibW91bnRhaW4iXSxbInQxMDBrIiwiUGxhbmV0ZW5zY2h1YnNlciIsIjEwMC4wMDAgQnVycGVlcy4gRGllIEVyZGUgaGF0IHNpY2ggbWVzc2JhciBiZXdlZ3QuIiwidG90IiwxMDAwMDAsNCwibW91bnRhaW4iXSxbImQyNSIsIldhcm1nZWxhdWZlbiIsIjI1IEJ1cnBlZXMgYW4gZWluZW0gVGFnLiIsImRheSIsMjUsMCwiYm9sdCJdLFsiZDUwIiwiSGFsYmUgSHVuZGVydHNjaGFmdCIsIjUwIEJ1cnBlZXMgYW4gZWluZW0gVGFnLiIsImRheSIsNTAsMCwiYm9sdCJdLFsiZDc1IiwiRHJlaXZpZXJ0ZWwtV2FobnNpbm4iLCI3NSBCdXJwZWVzIGFuIGVpbmVtIFRhZy4iLCJkYXkiLDc1LDEsImJvbHQiXSxbImQxMDAiLCJIdW5kZXJ0LUjDvHBmZXIiLCIxMDAgQnVycGVlcyBhbiBlaW5lbSBUYWcuIiwiZGF5IiwxMDAsMiwiYm9sdCJdLFsiZDE1MCIsIldhaG5zaW5uIG1pdCBNZXRob2RlIiwiMTUwIEJ1cnBlZXMgYW4gZWluZW0gVGFnLiIsImRheSIsMTUwLDIsImJvbHQiXSxbImQyMDAiLCJad2VpaHVuZGVydCB1bmQgbm9jaCBhbSBMZWJlbiIsIjIwMCBCdXJwZWVzIGFuIGVpbmVtIFRhZy4iLCJkYXkiLDIwMCwzLCJib2x0Il0sWyJkMzAwIiwiU3BhcnRhLU1vZHVzIiwiMzAwIEJ1cnBlZXMgYW4gZWluZW0gVGFnLiBEaWVzLiBJc3QuIEJ1cnBlZSEiLCJkYXkiLDMwMCw0LCJib2x0Il0sWyJkNTAwIiwiRnJhZ3fDvHJkaWdlIExlYmVuc2VudHNjaGVpZHVuZyIsIjUwMCBCdXJwZWVzIGFuIGVpbmVtIFRhZy4gQml0dGUgdHJpbmsgd2FzLiIsImRheSIsNTAwLDQsImJvbHQiXSxbInMxMCIsIlplaG4gYW0gU3TDvGNrIiwiRWluIFNhdHogbWl0IDEwIEJ1cnBlZXMuIiwic2V0IiwxMCwwLCJkdW1iYmVsbCJdLFsiczIwIiwiWndhbnppZyBvaG5lIFBhdXNlIiwiRWluIFNhdHogbWl0IDIwIEJ1cnBlZXMuIiwic2V0IiwyMCwxLCJkdW1iYmVsbCJdLFsiczMwIiwiTHVuZ2VuZmzDvGdlbC1PcmlnYW1pIiwiRWluIFNhdHogbWl0IDMwIEJ1cnBlZXMuIiwic2V0IiwzMCwyLCJkdW1iYmVsbCJdLFsiczUwIiwiU2F1ZXJzdG9mZiBpc3Qgw7xiZXJiZXdlcnRldCIsIkVpbiBTYXR6IG1pdCA1MCBCdXJwZWVzLiIsInNldCIsNTAsMywiZHVtYmJlbGwiXSxbInM3NSIsIkRpZSBNYXNjaGluZSIsIkVpbiBTYXR6IG1pdCA3NSBCdXJwZWVzLiIsInNldCIsNzUsNCwiZHVtYmJlbGwiXSxbInMxMDAiLCJTYXR6IGRlcyBKYWhyaHVuZGVydHMiLCJFaW4gU2F0eiBtaXQgMTAwIEJ1cnBlZXMgYW0gU3TDvGNrLiIsInNldCIsMTAwLDQsImR1bWJiZWxsIl0sWyJrMiIsIlp3ZWkgVGFnZSwga2VpbiBadWZhbGwiLCIyIFRhZ2UgaW4gRm9sZ2UgdHJhaW5pZXJ0LiIsInN0ciIsMiwwLCJmbGFtZSJdLFsiazMiLCJEcmVpZXJwYWNrIiwiMyBUYWdlIGluIEZvbGdlIHRyYWluaWVydC4iLCJzdHIiLDMsMCwiZmxhbWUiXSxbIms3IiwiRWluZSBnYW56ZSBXb2NoZSEiLCI3IFRhZ2UgaW4gRm9sZ2UgdHJhaW5pZXJ0LiIsInN0ciIsNywxLCJmbGFtZSJdLFsiazE0IiwiWndlaSBXb2NoZW4gRGlzemlwbGluIiwiMTQgVGFnZSBpbiBGb2xnZSB0cmFpbmllcnQuIiwic3RyIiwxNCwyLCJmbGFtZSJdLFsiazIxIiwiR2V3b2huaGVpdHN0aWVyIiwiMjEgVGFnZSBpbiBGb2xnZS4gSmV0enQgaXN0IGVzIGVpbmUgR2V3b2huaGVpdC4iLCJzdHIiLDIxLDIsImZsYW1lIl0sWyJrMzAiLCJNb25hdHNtb25zdGVyIiwiMzAgVGFnZSBpbiBGb2xnZSB0cmFpbmllcnQuIiwic3RyIiwzMCwzLCJmbGFtZSJdLFsiazUwIiwiRsO8bmZ6aWcgU29ubmVuYXVmZ8OkbmdlIiwiNTAgVGFnZSBpbiBGb2xnZSB0cmFpbmllcnQuIiwic3RyIiw1MCwzLCJmbGFtZSJdLFsiazc1IiwiVW5rYXB1dHRiYXIiLCI3NSBUYWdlIGluIEZvbGdlIHRyYWluaWVydC4iLCJzdHIiLDc1LDMsImZsYW1lIl0sWyJrMTAwIiwiSHVuZGVydCBUYWdlIFdhaG5zaW5uIiwiMTAwIFRhZ2UgaW4gRm9sZ2UgdHJhaW5pZXJ0LiIsInN0ciIsMTAwLDQsImZsYW1lIl0sWyJrMjAwIiwiWndlaWh1bmRlcnQuIFRhZ2UuIEFtLiBTdMO8Y2suIiwiMjAwIFRhZ2UgaW4gRm9sZ2UgdHJhaW5pZXJ0LiIsInN0ciIsMjAwLDQsImZsYW1lIl0sWyJrMzY1IiwiRWluIEphaHIuIFdpcmtsaWNoLiIsIjM2NSBUYWdlIGluIEZvbGdlLiBEdSBiaXN0IGVpbiBNeXRob3MuIiwic3RyIiwzNjUsNCwiZmxhbWUiXSxbImM1IiwiRsO8bmYtVGFnZS1GaWViZXIiLCI1IFRyYWluaW5nc3RhZ2UgaW5zZ2VzYW10LiIsImNudCIsNSwwLCJjYWxlbmRhciJdLFsiYzEwIiwiWndlaXN0ZWxsaWciLCIxMCBUcmFpbmluZ3N0YWdlIGluc2dlc2FtdC4iLCJjbnQiLDEwLDAsImNhbGVuZGFyIl0sWyJjMjUiLCJTdGFtbWdhc3QgYXVmIGRlciBNYXR0ZSIsIjI1IFRyYWluaW5nc3RhZ2UgaW5zZ2VzYW10LiIsImNudCIsMjUsMSwiY2FsZW5kYXIiXSxbImM1MCIsIkhhbGJlcyBIdW5kZXJ0IFRhZ2UiLCI1MCBUcmFpbmluZ3N0YWdlIGluc2dlc2FtdC4iLCJjbnQiLDUwLDIsImNhbGVuZGFyIl0sWyJjMTAwIiwiSHVuZGVydCBUYWdlIFNjaHdlacOfIiwiMTAwIFRyYWluaW5nc3RhZ2UgaW5zZ2VzYW10LiIsImNudCIsMTAwLDMsImNhbGVuZGFyIl0sWyJjMjAwIiwiWndlaWh1bmRlcnQgTWFsIMO8YmVyd3VuZGVuIiwiMjAwIFRyYWluaW5nc3RhZ2UgaW5zZ2VzYW10LiIsImNudCIsMjAwLDMsImNhbGVuZGFyIl0sWyJjMzY1IiwiRWluIEphaHIgdm9sbGVyIFRhZ2UiLCIzNjUgVHJhaW5pbmdzdGFnZSBpbnNnZXNhbXQuIiwiY250IiwzNjUsNCwiY2FsZW5kYXIiXSxbImcxIiwiWmllbCBpbSBWaXNpZXIiLCJadW0gZXJzdGVuIE1hbCBkYXMgVGFnZXN6aWVsIGdlc2NoYWZmdC4iLCJnb2wiLDEsMCwidGFyZ2V0Il0sWyJnNyIsIlNpZWJlbiBWb2xsdHJlZmZlciIsIjctbWFsIGRhcyBUYWdlc3ppZWwgZ2VzY2hhZmZ0LiIsImdvbCIsNywxLCJ0YXJnZXQiXSxbImczMCIsIlNjaGFyZnNjaMO8dHplIiwiMzAtbWFsIGRhcyBUYWdlc3ppZWwgZ2VzY2hhZmZ0LiIsImdvbCIsMzAsMiwidGFyZ2V0Il0sWyJnMTAwIiwiWmllbHdhc3NlciBpbSBCbHV0IiwiMTAwLW1hbCBkYXMgVGFnZXN6aWVsIGdlc2NoYWZmdC4iLCJnb2wiLDEwMCw0LCJ0YXJnZXQiXSxbImdnIiwiRG9wcGVsdCBow6RsdCBiZXNzZXIiLCJEb3BwZWx0IHNvIHZpZWxlIEJ1cnBlZXMgd2llIGRlaW4gVGFnZXN6aWVsIGFuIGVpbmVtIFRhZy4iLCJnb2wyIiwxLDIsInRhcmdldCJdLFsidzE1MCIsIldvY2hlbndlcmsiLCIxNTAgQnVycGVlcyBpbiBlaW5lciBXb2NoZS4iLCJ3ayIsMTUwLDAsImJhcnMiXSxbInczMDAiLCJEcmVpaHVuZGVydC1Xb2NoZSIsIjMwMCBCdXJwZWVzIGluIGVpbmVyIFdvY2hlLiIsIndrIiwzMDAsMSwiYmFycyJdLFsidzUwMCIsIkbDvG5maHVuZGVydC1Xb2NoZSIsIjUwMCBCdXJwZWVzIGluIGVpbmVyIFdvY2hlLiIsIndrIiw1MDAsMiwiYmFycyJdLFsidzEwMDAiLCJUYXVzZW5kLVdvY2hlIiwiMS4wMDAgQnVycGVlcyBpbiBlaW5lciBXb2NoZS4iLCJ3ayIsMTAwMCwzLCJiYXJzIl0sWyJ3MjAwMCIsIkRpZSBXb2NoZSwgw7xiZXIgZGllIG1hbiBzcHJpY2h0IiwiMi4wMDAgQnVycGVlcyBpbiBlaW5lciBXb2NoZS4iLCJ3ayIsMjAwMCw0LCJiYXJzIl0sWyJyMSIsIlJla29yZGJyZWNoZXIiLCJEZWluZW4gYmlzaGVyaWdlbiBUYWdlc3Jla29yZCBnZWJyb2NoZW4uIiwicmVjIiwxLDAsInRyZW5kIl0sWyJyNSIsIlJla29yZGrDpGdlciIsIjUtbWFsIGRlbiBUYWdlc3Jla29yZCBnZWJyb2NoZW4uIiwicmVjIiw1LDEsInRyZW5kIl0sWyJyMTUiLCJSZWtvcmRzw7xjaHRpZyIsIjE1LW1hbCBkZW4gVGFnZXNyZWtvcmQgZ2Vicm9jaGVuLiIsInJlYyIsMTUsMywidHJlbmQiXSxbInVwMyIsIkF1ZnfDpHJ0c3NwaXJhbGUiLCIzIFRyYWluaW5nc3RhZ2UgaW4gRm9sZ2UsIGplZGVyIGJlc3NlciBhbHMgZGVyIGRhdm9yLiIsInVwIiwzLDEsInRyZW5kIl0sWyJ1cDUiLCJSYWtldGVuc3RhcnQiLCI1IFRyYWluaW5nc3RhZ2UgaW4gRm9sZ2UsIGplZGVyIGJlc3NlciBhbHMgZGVyIGRhdm9yLiIsInVwIiw1LDMsInRyZW5kIl0sWyJkYmwiLCJWZXJkb3BwbGVyIiwiRG9wcGVsdCBzbyB2aWVsZSBCdXJwZWVzIHdpZSBhbSBUcmFpbmluZ3N0YWcgZGF2b3IuIiwiZGJsIiwxLDEsInRyZW5kIl0sWyJqMSIsIkduYWRlbm1hcmtlIiwiRGVpbmUgZXJzdGUgR25hZGVubWFya2UgdmVyZGllbnQuIiwiam9rIiwxLDEsInNoaWVsZCJdLFsiajUiLCJTYW1tbGVyIGRlciBHbmFkZSIsIjUgR25hZGVubWFya2VuIHZlcmRpZW50LiIsImpvayIsNSwzLCJzaGllbGQiXSxbInNjaCIsIlNjaG5hcHN6YWhsIiwiRWluZW4gVGFnIG1pdCAxMTEsIDIyMiwgMzMzIOKApiBCdXJwZWVzIGJlZW5kZXQuIiwic2NoIiwxLDIsInN0YXIiXSxbImQ0MiIsIkRpZSBBbnR3b3J0IGF1ZiBhbGxlcyIsIkdlbmF1IDQyIEJ1cnBlZXMgYW4gZWluZW0gVGFnLiIsImVxNDIiLDEsMSwic3RhciJdLFsiYTUiLCJGw7xuZi1Hw6RuZ2UtTWVuw7wiLCJBbGxlIGbDvG5mIFPDpHR6ZSBhbiBlaW5lbSBUYWcgZ2VudXR6dC4iLCJhbGw1IiwxLDAsInN0YXIiXSxbImVxIiwiU2Nod2VpemVyIFVocndlcmsiLCJNaW5kZXN0ZW5zIGRyZWkgU8OkdHplLCBhbGxlIGV4YWt0IGdsZWljaC4iLCJlcSIsMSwxLCJzdGFyIl0sWyJhc2MiLCJUcmVwcGUgbmFjaCBvYmVuIiwiTWluZGVzdGVucyBkcmVpIFPDpHR6ZSwgamVkZXIgZ3LDtsOfZXIgYWxzIGRlciBkYXZvci4iLCJhc2MiLDEsMSwic3RhciJdLFsiZHNjIiwiTGFuZ3NhbSBzY2hsYXBwIiwiTWluZGVzdGVucyBkcmVpIFPDpHR6ZSwgamVkZXIga2xlaW5lciBhbHMgZGVyIGRhdm9yLiBFaHJsaWNoLiIsImRzYyIsMSwwLCJzdGFyIl0sWyJweXIiLCJQeXJhbWlkZW5iYXVlciIsIkbDvG5mIFPDpHR6ZTogZXJzdCByYXVmLCBkYW5uIHJ1bnRlci4iLCJweXIiLDEsMiwic3RhciJdLFsibW81IiwiTW9udGFnc23DtnJkZXIiLCJBbiA1IE1vbnRhZ2VuIHRyYWluaWVydC4iLCJtb24iLDUsMSwiY2FsZW5kYXIiXSxbIm1vMjUiLCJEZXIgTW9udGFnIGbDvHJjaHRldCBkaWNoIiwiQW4gMjUgTW9udGFnZW4gdHJhaW5pZXJ0LiIsIm1vbiIsMjUsMywiY2FsZW5kYXIiXSxbIndlIiwiV29jaGVuZW5kLUtyaWVnZXIiLCJTYW1zdGFnIHVuZCBTb25udGFnIGFtIHNlbGJlbiBXb2NoZW5lbmRlIHRyYWluaWVydC4iLCJ3a2VuZCIsMSwwLCJjYWxlbmRhciJdLFsicHciLCJQZXJmZWt0ZSBXb2NoZSIsIk1vbnRhZyBiaXMgU29ubnRhZywgamVkZW4gZWluemVsbmVuIFRhZy4iLCJwZXJmIiwxLDIsImNhbGVuZGFyIl0sWyJtMjAiLCJNb25hdHNtYXNjaGluZSIsIkFuIDIwIFRhZ2VuIGVpbmVzIEthbGVuZGVybW9uYXRzIHRyYWluaWVydC4iLCJtb250aCIsMjAsMywiY2FsZW5kYXIiXSxbImNiMyIsIldpZWRlcmF1ZmVyc3RhbmRlbiIsIk5hY2ggMyBvZGVyIG1laHIgZmF1bGVuIFRhZ2VuIHp1csO8Y2tnZWtvbW1lbi4iLCJjYiIsMywwLCJzdGFyIl0sWyJjYjciLCJQaMO2bml4IGF1cyBkZXIgQ291Y2giLCJOYWNoIGVpbmVyIFdvY2hlIG9kZXIgbWVociBQYXVzZSB6dXLDvGNrZ2Vrb21tZW4uIiwiY2IiLDcsMSwic3RhciJdLFsibmVnIiwiVGllZnB1bmt0IiwiVW50ZXIgbnVsbCBQdW5rdGUgZ2VmYWxsZW4uIERhcyBwYXNzaWVydCBkZW4gQmVzdGVuLiBVbmQgZGlyLiIsIm5lZyIsMSwwLCJza3VsbCJdLFsib3V0IiwiQXVzIGRlbSBLZWxsZXIiLCJBdXMgZGVtIE1pbnVzIHdpZWRlciBpbnMgUGx1cyBnZWvDpG1wZnQuIiwib3V0IiwxLDIsInN0YXIiXSxbImJwIiwiWm9ybiBkZXIgR8O2dHRlciIsIkFuIGVpbmVtIGVpbnppZ2VuIFRhZyAxNjAgb2RlciBtZWhyIFN0cmFmcHVua3RlIGthc3NpZXJ0LiIsImJpZ3BlbiIsMTYwLDAsInNrdWxsIl0sWyJwdCIsIlN0YW1tZ2FzdCBpbSBTdHJhZmJ1Y2giLCJJbnNnZXNhbXQgMS4wMDAgU3RyYWZwdW5rdGUga2Fzc2llcnQuIiwicGVudG90IiwxMDAwLDAsInNrdWxsIl0sWyJ4bWFzIiwiV2VpaG5hY2h0cy1CdXJwZWVzIiwiQW4gSGVpbGlnYWJlbmQgb2RlciBXZWlobmFjaHRlbiB0cmFpbmllcnQuIiwiZGF0ZSIsIjEyLTI0LDEyLTI1LDEyLTI2IiwyLCJnaWZ0Il0sWyJueSIsIlZvcnNhdHogYW0gMS4gZ2VoYWx0ZW4iLCJBbSBOZXVqYWhyc3RhZyB0cmFpbmllcnQuIiwiZGF0ZSIsIjAxLTAxIiwyLCJnaWZ0Il0sWyJueWUiLCJTaWx2ZXN0ZXItU3ByaW50ZXIiLCJBbiBTaWx2ZXN0ZXIgdHJhaW5pZXJ0LiIsImRhdGUiLCIxMi0zMSIsMiwiZ2lmdCJdLFsiZjEzIiwiRnJlaXRhZyBkZXIgRHJlaXplaG50ZSIsIkFuIGVpbmVtIEZyZWl0YWcsIGRlbSAxMy4sIHRyYWluaWVydC4gTXV0aWcuIiwiZjEzIiwxLDIsImdpZnQiXSxbImxlYXAiLCJTY2hhbHRqYWhyZXMtU3ByaW5nZXIiLCJBbSAyOS4gRmVicnVhciB0cmFpbmllcnQuIiwiZGF0ZSIsIjAyLTI5Iiw0LCJnaWZ0Il0sWyJlYXJseSIsIkZyw7xoYXVmc3RlaGVyLUZyb3NjaCIsIkVpbmVuIFRhZyB2b3IgNyBVaHIgbW9yZ2VucyBnZXNwZWljaGVydC4iLCJlYXJseSIsNywxLCJzdGFyIl0sWyJuaWdodCIsIk5hY2h0ZXVsZSIsIkVpbmVuIFRhZyBuYWNoIDIyIFVociBnZXNwZWljaGVydC4iLCJuaWdodCIsMjIsMSwic3RhciJdLFsicDFrIiwiVGF1c2VuZCBhdWYgZGVtIEtvbnRvIiwiWnVtIGVyc3RlbiBNYWwgMS4wMDAgUHVua3RlIGdsZWljaHplaXRpZyBiZXNlc3Nlbi4iLCJwZWFrIiwxMDAwLDEsInRyZW5kIl0sWyJwMTBrIiwiUHVua3RlLU1hZ25hdCIsIlp1bSBlcnN0ZW4gTWFsIDEwLjAwMCBQdW5rdGUgZ2xlaWNoemVpdGlnIGJlc2Vzc2VuLiIsInBlYWsiLDEwMDAwLDMsInRyZW5kIl0sWyJwNTBrIiwiUHVua3RlLURyYWNoZSIsIlp1bSBlcnN0ZW4gTWFsIDUwLjAwMCBQdW5rdGUgZ2xlaWNoemVpdGlnIGJlc2Vzc2VuLiIsInBlYWsiLDUwMDAwLDQsInRyZW5kIl0sWyJybjEiLCJIYW1zdGVyIGltIFJhZCIsIkRlaW4gZXJzdGVyIExhdWYgYXVmIGRlbSBMYXVmYmFuZC4iLCJybiIsMSwwLCJzaG9lIl0sWyJybjUiLCJTdGFtbWhhbXN0ZXIiLCI1IEzDpHVmZSBpbnNnZXNhbXQuIiwicm4iLDUsMCwic2hvZSJdLFsicm4yNSIsIkJhbmRtaXRnbGllZCIsIjI1IEzDpHVmZSBpbnNnZXNhbXQuIiwicm4iLDI1LDEsInNob2UiXSxbInJuNTAiLCJEYXMgTGF1ZmJhbmQga2VubnQgZGVpbmVuIE5hbWVuIiwiNTAgTMOkdWZlIGluc2dlc2FtdC4iLCJybiIsNTAsMiwic2hvZSJdLFsicm4xMDAiLCJQZXJwZXR1dW0gbW9iaWxlIiwiMTAwIEzDpHVmZSBpbnNnZXNhbXQuIiwicm4iLDEwMCwzLCJzaG9lIl0sWyJydzMiLCJEYXVlcmthcnRlIGbDvHJzIEJhbmQiLCIzIEzDpHVmZSBpbiBlaW5lciBXb2NoZS4iLCJyd2siLDMsMSwic2hvZSJdLFsicmYzIiwiRWlubWFsIEJyw7Z0Y2hlbiBob2xlbiIsIjMga20gaW4gZWluZW0gTGF1Zi4iLCJyZmFyIiwzLDAsInNob2UiXSxbInJmNSIsIkbDvG5mIEtpbG9tZXRlciBSaWNodHVuZyBXYW5kIiwiNSBrbSBpbiBlaW5lbSBMYXVmLiIsInJmYXIiLDUsMSwic2hvZSJdLFsicmYxMCIsIlplaG4gS2lsb21ldGVyLCBudWxsIE1ldGVyIHdlaXRlciIsIjEwIGttIGluIGVpbmVtIExhdWYuIiwicmZhciIsMTAsMywic2hvZSJdLFsicmYyMSIsIkhhbGJtYXJhdGhvbiBtaXQgV2FuZGJsaWNrIiwiMjEsMSBrbSBpbiBlaW5lbSBMYXVmLiIsInJmYXIiLDIxLjA5NzUsNCwic2hvZSJdLFsicm0zMCIsIkhhbGJlIFN0dW5kZSBhdWYgZGVyIEZsdWNodCIsIjMwIE1pbnV0ZW4gYW0gU3TDvGNrIGdlbGF1ZmVuLiIsInJtaW4iLDMwLDAsInNob2UiXSxbInJtNDUiLCJEcmVpdmllcnRlbHN0dW5kZSBGZXJud2VoIiwiNDUgTWludXRlbiBhbSBTdMO8Y2sgZ2VsYXVmZW4uIiwicm1pbiIsNDUsMSwic2hvZSJdLFsicm02MCIsIlp3aXNjaGVuZ2VnbmVyIiwiNjAgTWludXRlbiBhbSBTdMO8Y2sgZ2VsYXVmZW4uIiwicm1pbiIsNjAsMiwic2hvZSJdLFsicmIxIiwiRW5kZ2VnbmVyIiwiWndlaW1hbCA2MCBNaW51dGVuIExhdWZiYW5kIGluIGVpbmVyIFdvY2hlLiBEYXMgTGF1ZmJhbmQgaGF0IGF1ZmdlZ2ViZW4uIiwicmJvc3MiLDIsNCwic2hvZSJdLFsicmI0IiwiRW5kZ2VnbmVyLCB6d2VpdGUgUGhhc2UiLCI0IFdvY2hlbiBpbiBGb2xnZSBqZSB6d2VpbWFsIDYwIE1pbnV0ZW4uIEVzIGdpYnQga2VpbmUgZHJpdHRlIFBoYXNlLiBPZGVyPyIsInJib3Nzcm93Iiw0LDQsInNob2UiXSxbInJrNDIiLCJNYXJhdGhvbiBhdWYgUmF0ZW4iLCI0MiwyIGttIGluc2dlc2FtdCBnZWxhdWZlbi4iLCJya20iLDQyLjE5NSwxLCJzaG9lIl0sWyJyazEwMCIsIkh1bmRlcnQgS2lsb21ldGVyIFN0aWxsc3RhbmQiLCIxMDAga20gaW5zZ2VzYW10IGdlbGF1ZmVuLiIsInJrbSIsMTAwLDIsInNob2UiXSxbInJrNTAwIiwiRmFzdCBpbiBQYXJpcywgbm9jaCBpbSBTdHVkaW8iLCI1MDAga20gaW5zZ2VzYW10IGdlbGF1ZmVuLiIsInJrbSIsNTAwLDMsInNob2UiXSxbInJrMWsiLCJUYXVzZW5kIEtpbG9tZXRlciBHdW1taSIsIjEuMDAwIGttIGluc2dlc2FtdCBnZWxhdWZlbi4iLCJya20iLDEwMDAsNCwic2hvZSJdLFsicnUxayIsIkdpcGZlbCBvaG5lIEF1c3NpY2h0IiwiMS4wMDAgSMO2aGVubWV0ZXIgYXVmIGRlbSBMYXVmYmFuZC4iLCJydXAiLDEwMDAsMiwic2hvZSJdLFsicnU4ayIsIkV2ZXJlc3QgaW0gRml0bmVzc3N0dWRpbyIsIjguODQ5IEjDtmhlbm1ldGVyIGF1ZiBkZW0gTGF1ZmJhbmQuIiwicnVwIiw4ODQ5LDQsInNob2UiXSxbInJ2MTAiLCJEYXMgQmFuZCBnbMO8aHQiLCJNaW5kZXN0ZW5zIDIwIE1pbnV0ZW4gbWl0IDEwIGttL2ggb2RlciBtZWhyLiIsInJmYXN0IiwxMCwyLCJzaG9lIl0sWyJyZHVvIiwiRG9wcGVsc2NoaWNodCIsIkJ1cnBlZXMgdW5kIExhdWZiYW5kIGFtIHNlbGJlbiBUYWcuIiwicmR1byIsMSwxLCJzaG9lIl1dfQ=="), c => c.charCodeAt(0))));
const RANKS = S.r, ACH = S.a, ZERO = RANKS.findIndex(r => r[0] === 0);
const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const rankOf = (p) => { let i = 0; for (let j = 0; j < RANKS.length; j++) if (RANKS[j][0] <= p) i = j; return i; };
const penFor = (m) => Math.min(500, 20 * 2 ** (m - 1));
const signed = (v) => (v > 0 ? "+" : v < 0 ? "−" : "±") + nf.format(Math.abs(v));

let seen = null, lastPts = null, uid = 0;
const shown = new Set();

/* ---------- Simulation: siehe points.js (getestet) ---------- */
const sim = () => simPoints(train(), goal(), todayKey());

/* ---------- Trophäen ---------- */
function facts(s) {
  const f = { tot: 0, day: 0, set: 0, cnt: 0, gol: 0, gol2: false, wk: 0, sch: false, eq42: false, all5: false, eq: false, asc: false, dsc: false, pyr: false,
    mon: 0, wkend: false, perf: false, month: 0, md: new Set(), f13: false, early: false, night: false };
  const weeks = {}, months = {}, tr = train();
  // Trainingstage und Tagesziele zählen mit Läufen, alles mit „Burpees“ im Namen nur echte Burpees (e.b)
  for (const [k, e] of Object.entries(tr)) {
    const d = fromKey(k), g = e.g || goal(), nz = e.sets.filter(Boolean);
    f.tot += e.b; f.cnt++; f.day = Math.max(f.day, e.b); f.set = Math.max(f.set, ...e.sets);
    if (g > 0 && e.total >= g) f.gol++;
    if (g > 0 && e.b >= 2 * g) f.gol2 = true;
    if (e.b > 0 && e.b % 111 === 0 && e.b <= 999) f.sch = true;
    if (e.b === 42) f.eq42 = true;
    if (nz.length === 5 && e.sets.every(Boolean)) f.all5 = true;
    if (nz.length >= 3) {
      if (nz.every(x => x === nz[0])) f.eq = true;
      if (nz.every((x, i) => !i || x > nz[i - 1])) f.asc = true;
      if (nz.every((x, i) => !i || x < nz[i - 1])) f.dsc = true;
    }
    const s5 = e.sets; if (s5.every(Boolean) && s5[0] < s5[1] && s5[1] < s5[2] && s5[2] > s5[3] && s5[3] > s5[4]) f.pyr = true;
    if (d.getDay() === 1) f.mon++;
    if (d.getDay() === 6 && tr[keyOf(addDays(d, 1))]) f.wkend = true;
    if (d.getDay() === 1 && [1, 2, 3, 4, 5, 6].every(i => tr[keyOf(addDays(d, i))])) f.perf = true;
    const mon = keyOf(addDays(d, -((d.getDay() + 6) % 7)));
    weeks[mon] = (weeks[mon] || 0) + e.b;
    months[k.slice(0, 7)] = (months[k.slice(0, 7)] || 0) + 1;
    f.md.add(k.slice(5));
    if (d.getDay() === 5 && d.getDate() === 13) f.f13 = true;
    if (e.u) { const h = new Date(e.u).getHours(); if (h < 7) f.early = true; if (h >= 22) f.night = true; }
  }
  f.wk = Math.max(0, ...Object.values(weeks)); f.month = Math.max(0, ...Object.values(months));
  return f;
}
function unlocked(s) {
  if (!s.any) return [];
  const f = facts(s), r = Runs.facts(runList(), days());
  const t = {
    tot: n => f.tot >= n, day: n => f.day >= n, set: n => f.set >= n, str: n => s.bestStreak >= n, cnt: n => f.cnt >= n,
    gol: n => f.gol >= n, gol2: () => f.gol2, wk: n => f.wk >= n, rec: n => s.rec >= n, up: n => s.maxUp >= n, dbl: () => s.dbl,
    jok: n => s.jokEarned >= n, sch: () => f.sch, eq42: () => f.eq42, all5: () => f.all5, eq: () => f.eq, asc: () => f.asc, dsc: () => f.dsc,
    pyr: () => f.pyr, mon: n => f.mon >= n, wkend: () => f.wkend, perf: () => f.perf, month: n => f.month >= n, cb: n => s.cbMax >= n,
    neg: () => s.wasNeg, out: () => s.out, bigpen: n => s.maxPen >= n, pentot: n => s.pen >= n,
    date: n => String(n).split(",").some(x => f.md.has(x)), f13: () => f.f13, early: () => f.early, night: () => f.night,
    rn: n => r.n >= n, rwk: n => r.week >= n, rfar: n => r.far >= n, rmin: n => r.min >= n, rboss: n => r.boss >= n, rbossrow: n => r.bossRow >= n,
    rkm: n => r.km >= n, rup: n => r.up >= n, rfast: n => r.fast >= n, rduo: () => r.duo, peak: n => s.peak >= n,
  };
  return ACH.filter(a => t[a[3]] && t[a[3]](a[4])).map(a => a[0]);
}

/* ---------- Grafiken ---------- */
const ICON = {
  shoe: "M2 7l3 1c1 1.5 3 1.5 4 0l1-2 5 6c1 1 3 1.3 5 1.8 1.5.4 2 1.2 2 2.2v1H2zM2 18.5h20V20H2z",
  mountain: "M2 20L9 7l4 7 3-4 6 10z", bolt: "M13 2L4 14h7l-1 8 9-12h-7z",
  dumbbell: "M1 10h2V7h3v10H3v-3H1zM23 10h-2V7h-3v10h3v-3h2zM6 11h12v2H6z",
  flame: "M12 2c1 3.5-1.5 5-1.5 7.5 0 1.4 1 2.5 2.3 2.5 1.6 0 2.4-1.3 2.2-3 2.3 1.7 3.5 4.3 3.5 6.6C18.5 19.4 15.6 22 12 22s-6.5-2.6-6.5-6.4C5.5 10.8 10.4 7.9 12 2z",
  calendar: "M4 5h16a1 1 0 011 1v14a1 1 0 01-1 1H4a1 1 0 01-1-1V6a1 1 0 011-1zm1 5v9h14v-9zM7 2h2v4H7zm8 0h2v4h-2z",
  target: "M12 2a10 10 0 100 20 10 10 0 000-20zm0 3a7 7 0 110 14 7 7 0 010-14zm0 3a4 4 0 100 8 4 4 0 000-8zm0 2.5a1.5 1.5 0 110 3 1.5 1.5 0 010-3z",
  bars: "M3 20v-8h4v8zm7 0V5h4v15zm7 0V9h4v11z",
  star: "M12 2l3 7h7l-5.5 4.5L18.5 21 12 16.5 5.5 21l2-7.5L2 9h7z",
  skull: "M12 2C7 2 4 5.5 4 10c0 2.6 1.2 4.3 3 5.3V19h2v-2h2v2h2v-2h2v2h2v-3.7c1.8-1 3-2.7 3-5.3 0-4.5-3-8-8-8zM9 9a2 2 0 110 4 2 2 0 010-4zm6 0a2 2 0 110 4 2 2 0 010-4z",
  gift: "M3 8h18v5H3zm2 5h14v8H5zm6-5h2v13h-2zm1 0c-3 0-5-2-3.5-3.5S12 6 12 8c0-2 2-5 3.5-3.5S15 8 12 8z",
  shield: "M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z",
  trend: "M3 17l6-6 4 4 6-6-2-2h6v6l-2-2-8 8-4-4-4.6 4.6z",
};
const TIER = [["#d08a4a", "#7c4a1e"], ["#e2e8f0", "#64748b"], ["#fcd34d", "#b45309"], ["#67e8f9", "#0e7490"], ["#e9a8ff", "#7e22ce"]];
function medal(a, on, size) {
  const id = "m" + (++uid);
  if (!on) return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true"><circle cx="50" cy="50" r="42" fill="#1c2b2c" stroke="#5a7271" stroke-width="3" stroke-dasharray="6 5"/><text x="50" y="64" text-anchor="middle" font-size="42" font-weight="800" fill="#7d9492">?</text></svg>`;
  const shame = a[6] === "skull", [hi, lo] = shame ? ["#94a3b8", "#334155"] : TIER[a[5]];
  const burst = a[5] >= 3 && !shame ? `<polygon points="${Array.from({ length: 24 }, (_, i) => { const r = i % 2 ? 40 : 49, t = (i / 24) * Math.PI * 2; return `${50 + r * Math.cos(t)},${50 + r * Math.sin(t)}`; }).join(" ")}" fill="${hi}" opacity=".55"/>` : "";
  const crack = shame ? `<path d="M30 20l10 18-6 10 12 14-4 16" fill="none" stroke="#0b1220" stroke-width="3"/>` : "";
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true"><defs><radialGradient id="${id}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".25" stop-color="${hi}"/><stop offset="1" stop-color="${lo}"/></radialGradient></defs>${burst}<circle cx="50" cy="50" r="40" fill="url(#${id})"/><circle cx="50" cy="50" r="32" fill="none" stroke="#0b1220" stroke-opacity=".25" stroke-width="3"/>${crack}<g transform="translate(26 26) scale(2)"><path d="${ICON[a[6]] || ICON.star}" fill="#0b1220" fill-opacity=".8" fill-rule="evenodd"/></g></svg>`;
}

// Burpi, der Bär. Kopf nach der Wachsmalzeichnung, aus der auch das App-Icon stammt (KOPF rechnet in deren Koordinaten).
// st <0 = Couch-Elend (Tiefe), 0..4 = immer heroischer. mood: ok | tired | lazy
const WAX = { paper: "#182526", teal: "#5cc0b6", red: "#f0684d", lila: "#b99be0", gelb: "#f0b63a", blau: "#7cc0e6", gruen: "#9cc065" }; // paper = --surface
function bearHead(mood, st) {
  const { paper, teal, red, gelb } = WAX, ok = mood === "ok";
  const eye = (x, y) => mood === "lazy" ? `<path d="M${x - 44} ${y}Q${x} ${y + 44} ${x + 44} ${y}"/>`
    : `<ellipse cx="${x}" cy="${y}" rx="44" ry="69" stroke-width="16"/><ellipse cx="${x + 10}" cy="${y + (ok ? -4 : 22)}" rx="13" ry="${ok ? 34 : 20}" stroke-width="12" fill="${teal}"/>` + (ok ? "" : `<path d="M${x - 48} ${y - 6}H${x + 48}M${x - 36} ${y - 32}H${x + 36}" stroke-width="24"/>`);
  const jaw = `<path d="M200 1085Q270 1285 432 1290Q600 1280 665 1125"/>`;
  const mouth = ok ? `<path d="M188 1085Q300 1188 430 1194Q560 1190 655 1118Q600 1236 440 1290Q330 1302 262 1240Q205 1180 188 1085z" stroke="${red}" stroke-width="28"/><path d="M262 1140L236 1172M300 1162L268 1206M346 1182L304 1232M396 1196L350 1262M448 1198L396 1270M500 1194L452 1262M548 1180L512 1232" stroke-width="20"/>`
    : jaw + (mood === "tired" ? `<path d="M350 1222Q395 1196 440 1222T530 1218" stroke="${red}" stroke-width="26"/>` : `<path d="M352 1244Q440 1176 528 1240" stroke="${red}" stroke-width="26"/>`);
  let o = `<path fill="${paper}" d="M137 935Q120 800 230 745Q270 745 306 776Q340 748 440 748Q570 750 640 800Q690 748 750 790Q795 830 757 965Q735 1060 660 1125Q600 1290 432 1296Q240 1290 190 1085Q160 1040 137 935z"/><g filter="url(#WAXk)" fill="none" stroke="${teal}" stroke-width="22" stroke-linecap="round" stroke-linejoin="round">`;
  o += `<path d="M310 775Q330 748 440 748Q570 750 640 812M147 955Q165 1040 200 1085M745 965Q735 1060 665 1125M240 800Q190 830 212 905M695 855Q738 885 725 935"/>`;
  o += `<path d="M137 935Q120 800 230 745Q270 745 298 788M632 800Q690 748 750 790Q795 830 765 960" stroke="${red}"/>`;
  o += eye(370, 932) + eye(570, 942) + `<path d="M335 1165Q335 1022 440 1018Q545 1025 542 1165M437 1120V1185"/><ellipse cx="437" cy="1085" rx="52" ry="30" fill="${teal}"/>` + mouth;
  if (st >= 1) o += `<path d="M205 838Q440 762 688 838" stroke="${red}" stroke-width="40"/><path d="M700 836L800 790M704 846L806 862" stroke="${red}" stroke-width="28"/>`;
  if (st >= 4) o += `<path d="M322 752L300 610L380 682L440 586L502 682L584 612L560 752z" stroke="${gelb}" stroke-width="28" fill="${gelb}" fill-opacity=".55"/>`;
  return o + "</g>";
}
// Wachsmalstrich: leicht verzittert und mit Papierlöchern. k = Maßstab der Gruppe, damit die Körnung überall gleich grob ist
const crayon = (id, k) => `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="${.035 * k}" numOctaves="2" seed="4" result="w"/><feDisplacementMap in="SourceGraphic" in2="w" scale="${3.5 / k}" xChannelSelector="R" yChannelSelector="G" result="d"/><feTurbulence type="fractalNoise" baseFrequency="${.42 * k}" numOctaves="2" seed="9"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -6 0 0 0 4.4" result="h"/><feComposite in="d" in2="h" operator="in"/></filter>`;
function burpi(st, mood, size, cls) {
  const f = "wax" + (++uid), { paper, teal, red, lila, gelb, blau, gruen } = WAX;
  const wax = (inner, w = 4) => `<g filter="url(#WAX)" fill="none" stroke="${teal}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${inner}</g>`;
  const head = (m, s, x, y, k, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k}) translate(-452 -1020)">${bearHead(m, s)}</g>`;
  const web = wax(`<path d="M4 4L58 42M4 4L36 60M4 4L62 14M4 4L14 62M18 12Q20 20 12 20M32 21Q34 32 20 30M45 30Q48 45 28 44" stroke="${lila}" stroke-opacity=".7"/>`, 1.6);
  const zzz = (x, y) => `<g class="zzz">${wax(`<path d="M${x} ${y}h11l-11 13h11M${x + 16} ${y - 13}h8l-8 9h8M${x + 28} ${y - 23}h5l-5 6h5" stroke="${lila}"/>`, 2.8)}</g>`;
  let o = `<svg class="burpi ${cls || ""}" viewBox="0 0 200 200" width="${size}" height="${size}" role="img" aria-label="Dein Bären-Maskottchen"><defs>${crayon(f, 1)}${crayon(f + "k", .156)}</defs>`;
  o += `<rect x="0" y="0" width="200" height="200" rx="24" fill="${paper}"/>`;
  if (st < 0) {
    const depth = -st, rnd = (i) => (Math.sin(i * 99.7) + 1) / 2;
    // Fenster, Sofa, Bär unter der Decke, Chips
    o += wax(`<path d="M148 16h38v46h-38zM167 16v46M148 39h38" stroke="${blau}"/><path d="M6 184H194" stroke="${lila}" stroke-opacity=".6"/>`, 3);
    o += wax(`<path d="M28 126V88Q30 76 44 76H156Q170 76 172 88V126M14 180V126Q14 114 26 114Q38 114 38 126V146H162V126Q162 114 174 114Q186 114 186 126V180zM38 146V180M162 146V180" stroke="${lila}"/><path d="M48 84L40 104M62 84L46 122M140 84L128 112M156 84L136 128M44 152L40 174M160 152L152 176" stroke="${lila}" stroke-opacity=".45"/>`, 5);
    o += head("lazy", 0, 96, 98, .125, -7);
    o += `<path d="M46 142Q70 120 100 134T156 138L160 172H42z" fill="${paper}"/>` + wax(`<path d="M46 142Q70 122 100 135T156 138L160 172Q100 178 42 172z" stroke="${red}"/><path d="M62 138L56 172M82 134L78 174M104 138L102 175M126 140L126 174M146 140L148 172M44 158Q100 150 158 156" stroke="${red}" stroke-opacity=".5"/>`, 4);
    o += `<g transform="rotate(12 172 164)"><path d="M158 146h27l-2 38h-24z" fill="${paper}"/>${wax(`<path d="M158 146h27l-2 38h-24zM160 152h24" stroke="${gelb}"/><path d="M165 160L178 176M178 160L165 176" stroke="${red}"/>`, 3.5)}</g>`;
    o += wax(`<path d="M146 188l4 1M134 190l3-2M122 189l4 1M62 190l3-2" stroke="${gelb}"/>`, 5);
    let mold = ""; for (let i = 0; i < depth * 5; i++) { const x = 20 + rnd(i) * 160, y = 78 + rnd(i + 7) * 100; mold += `<path d="M${x} ${y}q3-4 5 0t-3 4"/>`; }
    o += wax(`<g stroke="${gruen}">${mold}</g>`, 4);
    for (let i = 0; i < Math.min(5, depth + 1); i++) { const x = 44 + rnd(i + 20) * 90, y = 26 + rnd(i + 30) * 34; o += `<g class="fly" style="animation-delay:${i * .37}s" fill="none" stroke="#c9d0c8" stroke-width="1.8" stroke-linecap="round"><ellipse cx="${x - 3}" cy="${y - 3}" rx="3.5" ry="2"/><ellipse cx="${x + 3}" cy="${y - 3}" rx="3.5" ry="2"/><circle cx="${x}" cy="${y}" r="2" fill="#c9d0c8"/></g>`; }
    return (o + web + zzz(128, 66) + "</svg>").replaceAll("#WAX", "#" + f);
  }
  const up = mood === "ok", heavy = st >= 2 && up, shoe = (x, d) => `<path d="M${x} 176v9h${17 * d}q0-7 ${-8 * d}-8z" stroke="${red}" fill="${red}" fill-opacity=".5"/>`;
  if (st >= 4) o += `<g class="aura">${wax(Array.from({ length: 14 }, (_, i) => { const c = Math.cos(i * Math.PI / 7), s = Math.sin(i * Math.PI / 7); return `<path d="M${100 + 78 * c} ${112 + 78 * s}L${100 + 104 * c} ${112 + 104 * s}" stroke="${gelb}"/>`; }).join(""), 7)}</g>`;
  o += wax(`<path d="M44 190Q100 185 158 190M58 194Q100 191 140 194" stroke="${lila}" stroke-opacity=".5"/>`, 3);
  o += `<g class="${up ? "hop" : ""}">`;
  if (st >= 3) { const c = st >= 4 ? lila : red; o += wax(`<path d="M74 122Q56 150 46 180Q100 170 154 180Q144 150 126 122z" stroke="${c}" fill="${c}" fill-opacity=".3"/><path d="M70 134L56 174M78 146L68 174M130 134L144 174M122 146L132 174" stroke="${c}"/>`, 5); }
  // Beine, Rumpf, Arme
  o += wax(`<path d="M88 168V178M112 168V178"/>` + shoe(92, -1) + shoe(108, 1));
  o += `<ellipse cx="100" cy="146" rx="29" ry="27" fill="${paper}"/>` + wax(`<ellipse cx="100" cy="146" rx="29" ry="27"/><path d="M84 150Q100 172 116 150" stroke="${red}" stroke-opacity=".7"/><path d="M88 158L94 148M95 162L102 149M103 162L110 149" stroke="${red}" stroke-opacity=".45"/>`);
  const aw = 5 + st * .8, muskel = heavy ? `<path d="M56 134Q44 ${134 - st * 4} 42 122M144 134Q156 ${134 - st * 4} 158 122"/>` : "";
  o += wax(up ? `<path d="M74 138Q44 144 32 106M126 138Q156 144 168 106"/>` + muskel : `<path d="M74 136Q56 146 58 166M126 136Q144 146 142 166"/>`, aw);
  if (heavy) o += wax([32, 168].map((x) => `<path d="M${x - 13} 98h26" stroke="${lila}"/><path d="M${x - 14} 89v18M${x + 14} 89v18" stroke="${lila}" stroke-width="${5 + st}"/>`).join(""), 4);
  o += [up ? 32 : 58, up ? 168 : 142].map((x) => `<circle cx="${x}" cy="${up ? 100 : 169}" r="6.5" fill="${paper}"/>`).join("") + wax([up ? 32 : 58, up ? 168 : 142].map((x) => `<circle cx="${x}" cy="${up ? 100 : 169}" r="6.5"/>`).join(""), 3.5);
  o += head(mood, st, 100, 80, .156) + "</g>";
  if (st <= 1 || !up) o += wax(`<path d="M170 50q7 11 0 15q-7-4 0-15zM30 42q6 9 0 13q-6-4 0-13z" stroke="${blau}" fill="${blau}" fill-opacity=".4"/>`, 2.5);
  if (st >= 3 && up) o += wax(`<path d="M182 34l-10 18h9l-7 16M20 34l10 18h-9l7 16" stroke="${gelb}"/>`, 5);
  if (!up) o += web + zzz(150, 40);
  return (o + "</svg>").replaceAll("#WAX", "#" + f);
}
const stageOf = (ri) => (ri < ZERO ? ri - ZERO : Math.min(4, Math.floor((ri - ZERO) / 5)));
function moodOf(s) { if (!s.any || train()[todayKey()]) return "ok"; return s.miss >= 3 ? "lazy" : s.miss >= 1 ? "tired" : "ok"; }

function hourglass(f) {
  const id = "hg" + (++uid), h = 55 * f;
  return `<svg viewBox="0 0 80 140" width="80" height="140" role="img" aria-label="Punkte-Sanduhr, ${Math.round(f * 100)} Prozent deines Höchststands">
  <defs><pattern id="${id}p" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#2f8d86"/><path d="M4 0l4 4-4 4-4-4z" fill="#8fdcd2"/></pattern>
  <clipPath id="${id}t"><path d="M15 15h50L42 70h-4z"/></clipPath><clipPath id="${id}b"><path d="M38 70h4l23 55H15z"/></clipPath></defs>
  <rect x="8" y="6" width="64" height="9" rx="3" fill="#f0b63a"/><rect x="8" y="125" width="64" height="9" rx="3" fill="#f0b63a"/>
  <rect x="15" y="${15 + 55 * f}" width="50" height="${55 * (1 - f)}" fill="#2c4143" clip-path="url(#${id}t)"/>
  <rect x="15" y="${125 - h}" width="50" height="${h}" fill="url(#${id}p)" clip-path="url(#${id}b)"/>
  ${f > 0 && f < 1 ? `<path d="M40 70v${55 - h}" stroke="#8fdcd2" stroke-width="2" stroke-dasharray="3 3" class="trickle"/>` : ""}
  <path d="M15 15h50L42 70l23 55H15l23-55z" fill="none" stroke="#f3eadc" stroke-opacity=".7" stroke-width="2.5"/></svg>`;
}

/* ---------- Texte ---------- */
const ROAST = ["Die Couch hat gewonnen. Diesmal.", "Deine Muskeln haben eine Vermisstenanzeige aufgegeben.", "Sogar die Yogamatte schämt sich für dich.",
  "Irgendwo weint ein Personal Trainer.", "Dein Schweiß ist eingetrocknet. Er wartet.", "Die Schwerkraft lacht dich aus.", "Deine Sneaker überlegen, auszuziehen.",
  "Das Sofa hat deinen Abdruck gespeichert.", "Faulheit kostet. Und zwar dich."];
const HYPE = ["Der Boden zittert vor dir.", "Die Couch hat Angst.", "Deine Nachbarn hören das Stampfen und nicken respektvoll.", "Schweiß ist nur Ehrgeiz, der rausläuft."];
const pick = (arr, seed) => arr[Math.abs(Math.floor(seed)) % arr.length];
const daySeed = () => { const t = todayKey(); return +t.replace(/-/g, "") % 9973; };
function hint(s, ri) {
  if (ri === RANKS.length - 1) return "Ganz oben. Mehr gibt es nicht. Oder doch?";
  if (ri === 0) return "Tiefer geht es nicht. Nur noch nach oben.";
  const lo = RANKS[ri][0], hi = RANKS[ri + 1][0], fr = (s.pts - lo) / (hi - lo);
  return fr < .25 ? "Der nächste Rang liegt noch im Nebel …" : fr < .55 ? "Man munkelt von einem neuen Titel …" : fr < .85 ? "Es liegt Schweiß in der Luft. Der nächste Rang wittert dich." : "Gleich passiert's. Du spürst es in den Knien.";
}
function threat(s, ri) {
  if (!s.any) return "Trag dein erstes Training ein und finde heraus, was passiert.";
  if (train()[todayKey()]) return "Heute erledigt. " + pick(HYPE, daySeed());
  if (s.next === 0) return "Heute noch nichts. Eine Gnadenmarke würde dich morgen retten, einmal.";
  const drop = s.pts - s.next < RANKS[ri][0];
  return `Heute noch nichts. Morgen kostet dich das <b>${nf.format(s.next)} Punkte</b>${drop ? " und du <b>steigst ab</b>" : ""}.`;
}

/* ---------- Überraschungen ---------- */
let queue = [], open = false;
function confetti(el, bad) {
  const cols = bad ? ["#a9b5ae", "#d8cbb5", "#7cc0e6"] : ["#5cc0b6", "#f0b63a", "#b99be0", "#f0684d", "#9cc065", "#7cc0e6"];
  el.innerHTML = Array.from({ length: bad ? 40 : 70 }, (_, i) => `<i class="${bad ? "drop" : "conf"}" style="left:${(i * 37) % 100}%;background:${cols[i % cols.length]};animation-delay:${((i * 53) % 100) / 60}s;animation-duration:${bad ? .9 + (i % 5) * .15 : 2.2 + (i % 7) * .3}s"></i>`).join("");
}
function showNext() {
  const m = $("gm"); if (open || !queue.length) return;
  const q = queue.shift(); open = true;
  let art = "", kick = "", title = "", text = "", bad = false;
  if (q.kind === "up") { art = burpi(stageOf(q.ri), "ok", 180); kick = q.again ? "Rang zurückerobert" : "Neuer Rang erreicht"; title = RANKS[q.ri][1]; text = RANKS[q.ri][2]; }
  if (q.kind === "down") { bad = true; art = burpi(stageOf(q.ri), "lazy", 180); kick = "Abstieg"; title = RANKS[q.ri][1]; text = `${q.tax ? `Faulheitssteuer seit deinem letzten Besuch: <b>−${nf.format(q.tax)}</b> Punkte. ` : ""}${esc(RANKS[q.ri][2])}<br><em>${pick(ROAST, q.tax + q.ri)}</em>`; }
  if (q.kind === "tax") { bad = true; art = burpi(stageOf(q.ri), "tired", 180); kick = "Faulheitssteuer"; title = `−${nf.format(q.v)} Punkte`; text = `<em>${pick(ROAST, q.v)}</em><br>Trainier heute, sonst wird es morgen noch teurer.`; }
  if (q.kind === "ach") { const a = ACH.find(x => x[0] === q.id); art = medal(a, true, 170); kick = a[6] === "skull" ? "Schandmal erhalten" : "Trophäe freigeschaltet"; bad = a[6] === "skull"; title = a[1]; text = esc(a[2]); }
  if (q.kind === "achs") { art = `<div class="mgrid">${q.ids.map(id => medal(ACH.find(x => x[0] === id), true, 64)).join("")}</div>`; kick = `${q.ids.length} Trophäen auf einmal`; title = "Trophäenregen!"; text = q.ids.map(id => esc(ACH.find(x => x[0] === id)[1])).join(" · "); }
  m.className = "gm show" + (bad ? " bad" : "");
  $("gmArt").innerHTML = art; $("gmKick").textContent = kick; $("gmTitle").textContent = title; $("gmText").innerHTML = text;
  confetti($("gmFx"), bad);
  $("gmIcon").hidden = !(q.kind === "up" || q.kind === "down");
  $("gmBtn").textContent = queue.length ? `Weiter (${queue.length} mehr)` : bad ? "Ich gelobe Besserung" : "Weiter";
  setTimeout(() => $("gmBtn").focus(), 50);
}
function closeModal() { $("gm").className = "gm"; $("gmFx").textContent = ""; open = false; setTimeout(showNext, 250); }

function check(s) {
  if (dirty || (cfg && !store.lastSync)) return; // erst nach dem ersten Sync, sonst doppelte Popups auf neuen Geräten
  const ri = rankOf(s.pts), un = unlocked(s);
  const base = seen && Number.isInteger(seen.rank) ? seen : { rank: ZERO, peak: ZERO, ach: [], pen: 0 };
  const known = new Set(Array.isArray(base.ach) ? base.ach.map(String) : []);
  const taxNew = Math.max(0, s.pen - (Number(base.pen) || 0));
  const q = [];
  if (ri < base.rank && !shown.has("d" + ri)) { q.push({ kind: "down", ri, tax: taxNew }); shown.add("d" + ri); }
  else if (taxNew > 0 && !shown.has("t" + s.pen)) { q.push({ kind: "tax", v: taxNew, ri }); shown.add("t" + s.pen); }
  if (ri > base.rank && !shown.has("u" + ri)) { q.push({ kind: "up", ri, again: ri <= (base.peak ?? ZERO) }); shown.add("u" + ri); }
  const fresh = un.filter(id => !known.has(id) && !shown.has("a" + id));
  fresh.forEach(id => shown.add("a" + id));
  if (fresh.length > 3) q.push({ kind: "achs", ids: fresh }); else fresh.forEach(id => q.push({ kind: "ach", id }));
  if (lastPts !== null && s.pts > lastPts) floatGain(s.pts - lastPts);
  lastPts = s.pts;
  const changed = ri !== base.rank || fresh.length || s.pen !== base.pen;
  if (changed) {
    seen = { rank: ri, peak: Math.max(base.peak ?? ZERO, ri), ach: [...new Set([...known, ...un])], pen: s.pen };
    setSetting("seen", seen);
  }
  if (q.length) { queue.push(...q); showNext(); }
}
function floatGain(v) {
  const el = document.createElement("div"); el.className = "gain"; el.textContent = `+${nf.format(v)} Punkte`;
  document.body.append(el); setTimeout(() => el.remove(), 2200);
}

/* ---------- Darstellung ---------- */
function chart(s) {
  const el = $("ptsChart"); if (!el || !el.clientWidth) return;
  const data = s.series, W = el.clientWidth, H = 200, m = { t: 12, r: 10, b: 24, l: 44 };
  if (data.length < 2) { el.innerHTML = `<div class="gempty">Der Punkteverlauf erscheint nach deinem zweiten Tag.</div>`; return; }
  const lo = Math.min(0, ...data.map(d => d.v)), hi = Math.max(10, ...data.map(d => d.v)), iw = W - m.l - m.r, ih = H - m.t - m.b;
  const x = (i) => m.l + (i / (data.length - 1)) * iw, y = (v) => m.t + ih - ((v - lo) / (hi - lo)) * ih;
  let o = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="Punkteverlauf">`;
  [lo, (lo + hi) / 2, hi].forEach(v => { o += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" class="grid" stroke-dasharray="3 3"/><text class="axis" x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end">${nf.format(Math.round(v))}</text>`; });
  if (lo < 0) o += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(0)}" y2="${y(0)}" stroke="#f0684d" stroke-width="1.5"/><text class="axis" x="${W - m.r}" y="${y(0) - 5}" text-anchor="end" fill="#f0684d">null</text>`;
  const pts = data.map((d, i) => `${x(i)},${y(d.v)}`).join(" ");
  o += `<polygon points="${m.l},${y(Math.max(lo, 0))} ${pts} ${x(data.length - 1)},${y(Math.max(lo, 0))}" fill="#5cc0b6" opacity=".12"/><polyline points="${pts}" fill="none" stroke="#5cc0b6" stroke-width="2.5" stroke-linejoin="round"/>`;
  let maxR = rankOf(0);
  data.forEach((d, i) => {
    if (i && d.v < data[i - 1].v) o += `<circle cx="${x(i)}" cy="${y(d.v)}" r="3.5" fill="#f0684d"/>`;
    const r = rankOf(d.v); if (r > maxR) { maxR = r; o += `<path d="M${x(i)} ${y(d.v) - 12}l3 6h6l-5 4 2 6-6-4-6 4 2-6-5-4h6z" fill="#f0b63a"><title>${esc(RANKS[r][1])}</title></path>`; }
  });
  [0, data.length - 1].forEach(i => { o += `<text class="axis" x="${x(i)}" y="${H - 6}" text-anchor="${i ? "end" : "start"}">${fmtShort(fromKey(data[i].k))}</text>`; });
  el.innerHTML = o + "</svg>";
}
let last = null;
function render() {
  loadSeen();
  const s = sim(); last = s;
  const ri = rankOf(s.pts), st = stageOf(ri), mood = moodOf(s), r = RANKS[ri];
  $("ptsN").textContent = nf.format(s.pts); $("ptsPill").classList.toggle("neg", s.pts < 0);
  $("miniArt").innerHTML = burpi(st, mood, 76);
  $("miniRank").textContent = r[1]; $("miniPts").textContent = `${signed(s.pts)} Punkte`; $("miniPts").classList.toggle("neg", s.pts < 0);
  $("miniThreat").innerHTML = threat(s, ri);
  if (!$("panel-ruhm").hidden) {
    $("heroArt").innerHTML = burpi(st, mood, 220, "big");
    $("heroRank").textContent = r[1]; $("heroFlavor").textContent = r[2];
    $("heroPts").textContent = nf.format(s.pts); $("heroPts").classList.toggle("neg", s.pts < 0);
    $("heroHint").textContent = hint(s, ri); $("heroThreat").innerHTML = threat(s, ri);
    $("hgArt").innerHTML = hourglass(s.peak > 0 ? Math.max(0, Math.min(1, s.pts / s.peak)) : 0);
    $("gPeak").textContent = nf.format(s.peak); $("gJok").textContent = s.jok; $("gPen").textContent = s.pen ? "−" + nf.format(s.pen) : "0";
    $("gStreak").textContent = s.bestStreak;
    chart(s);
    // Trophäen
    const un = new Set(unlocked(s)), list = [...ACH.filter(a => un.has(a[0])), ...ACH.filter(a => !un.has(a[0]))];
    $("achCount").textContent = `${un.size} freigeschaltet · ${ACH.length - un.size} verborgen`;
    $("achGrid").innerHTML = list.map(a => { const on = un.has(a[0]); return `<div class="ach${on ? "" : " off"}${a[6] === "skull" ? " shame" : ""}">${medal(a, on, 58)}<b>${on ? esc(a[1]) : "???"}</b><small>${on ? esc(a[2]) : "Geheim"}</small></div>`; }).join("");
    // Ruhmesleiter
    const top = Math.max(rankOf(s.peak), seen && Number.isInteger(seen.peak) ? seen.peak : 0, ri), bottom = Math.min(rankOf(s.low), ri, ZERO);
    let lad = top < RANKS.length - 1 ? `<li class="unk">??? <small>noch unentdeckt</small></li>` : "";
    for (let i = top; i >= bottom; i--) lad += `<li class="${i === ri ? "cur" : ""}${i < ZERO ? " low" : ""}">${esc(RANKS[i][1])}${i === ri ? " <small>du bist hier</small>" : ""}</li>`;
    if (bottom > 0) lad += `<li class="unk low">??? <small>Abgründe, die du nicht kennen willst</small></li>`;
    $("ladder").innerHTML = lad;
    // Punktebuch
    const ev = s.ev.slice(-30).reverse();
    $("plog").innerHTML = ev.length ? ev.map(e => `<li><span>${fmtShort(fromKey(e.k))}</span><span>${esc(e.t)}</span><b class="${e.v < 0 ? "minus" : e.v > 0 ? "plus" : ""}">${e.v ? signed(e.v) : "·"}</b></li>`).join("") : `<li class="gempty">Noch keine Einträge im Punktebuch.</li>`;
  }
  check(s);
}

/* ---------- Icon speichern (Browser: PNG-Download; Android-App: siehe native.js) ---------- */
function iconSvg() {
  const s = last || sim(), ri = rankOf(s.pts);
  return burpi(stageOf(ri), moodOf(s), 512).replace('rx="24"', 'rx="0"').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
}
async function saveIcon(btn) {
  const old = btn.textContent; btn.disabled = true; btn.textContent = "Erzeuge Icon …";
  try {
    const img = new Image();
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(iconSvg()); });
    const c = document.createElement("canvas"); c.width = c.height = 512;
    const g = c.getContext("2d"); g.fillStyle = WAX.paper; g.fillRect(0, 0, 512, 512); g.drawImage(img, 0, 0, 512, 512);
    const blob = await new Promise(r => c.toBlob(r, "image/png"));
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "baeren-icon.png";
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast("Icon gespeichert.");
  } catch (e) { toast("Icon konnte nicht erzeugt werden."); }
  finally { btn.disabled = false; btn.textContent = old; }
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-icon-save]"); if (b) saveIcon(b); });
window.renderGlory = render;
window.gloryState = () => { const s = last || sim(); return { s, ri: rankOf(s.pts), stage: stageOf(rankOf(s.pts)), mood: moodOf(s), zero: ZERO }; };
// Für die Abend-Nachricht (native.js). Den Namen des nächsten Rangs nur, wenn er schon einmal erreicht war.
window.gloryNext = () => {
  const s = sim(), ri = rankOf(s.pts), n = RANKS[ri + 1], seen = Math.max(s.peak, 0);
  return { pts: s.pts, streak: s.streak, rank: RANKS[ri][1], target: n ? n[0] : null, known: n && n[0] <= seen ? n[1] : "" };
};
window.burpiSvg = burpi;
function loadSeen() {
  const v = getSetting("seen", null);
  seen = v && typeof v === "object" ? { rank: Number(v.rank), peak: Number(v.peak), ach: Array.isArray(v.ach) ? v.ach.map(String) : [], pen: Number(v.pen) || 0 } : null;
}
$("gmBtn").onclick = closeModal;
$("gm").addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });
$("miniCard").onclick = () => showTab("ruhm");
new ResizeObserver(() => { if (last && !$("panel-ruhm").hidden) chart(last); }).observe($("panel-ruhm"));
if (location.hash === "#ruhm") showTab("ruhm", null, true);
render();
}
