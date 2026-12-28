// Kopiert die Web-App nach www/, damit Capacitor sie in die Android-App packt.
// Die Web-App selbst bleibt build-frei und läuft direkt aus dem Repo-Root (GitHub Pages).
import { cpSync, rmSync, mkdirSync } from "node:fs";

const FILES = ["index.html", "app.js", "native.js", "points.js", "weight.js", "weight-ui.js", "runs.js", "runs-ui.js", "glory.js", "glory.css", "manifest.webmanifest", "sw.js"];
const DIRS = ["vendor", "icons"];

rmSync("www", { recursive: true, force: true });
mkdirSync("www");
for (const f of FILES) cpSync(f, `www/${f}`);
for (const d of DIRS) cpSync(d, `www/${d}`, { recursive: true });
console.log("www/ aktualisiert");
