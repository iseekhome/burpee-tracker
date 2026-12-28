// Prüft, dass die Android-App alle Dateien der Web-App bekommt.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

test("build:web kopiert alle Dateien, die index.html lädt", () => {
  execFileSync(process.execPath, ["scripts/build-web.mjs"]);
  const html = readFileSync("index.html", "utf8");
  const refs = [...html.matchAll(/(?:src|href)="([^"#:]+)"/g)].map(m => m[1]).filter(r => !r.startsWith("http"));
  assert.ok(refs.includes("native.js"));
  for (const r of refs) assert.ok(existsSync("www/" + r), `fehlt in www/: ${r}`);
});

test("Service-Worker cached alle eigenen Skripte", () => {
  const sw = readFileSync("sw.js", "utf8");
  for (const f of ["app.js", "native.js", "points.js", "weight.js", "weight-ui.js", "runs.js", "runs-ui.js", "glory.js", "glory.css", "vendor/qrcode.js"]) assert.ok(sw.includes(`./${f}`), f);
});
