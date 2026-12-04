import assert from "node:assert/strict";
import fs from "node:fs";

const app = fs.readFileSync(new URL("../src/public/app.js", import.meta.url), "utf8");
const html = fs.readFileSync(new URL("../src/public/index.html", import.meta.url), "utf8");

assert.match(app, /fullscreen-fallback/);
assert.match(app, /webkitRequestFullscreen/);
assert.match(app, /toggleFullscreen\(video, wrapper\)/);
assert.match(app, /stream-playback-paused/);
assert.match(app, /data-pause/);
assert.match(app, /fullscreen-entered-native/);
assert.match(app, /network-diagnostics-requested/);
assert.match(app, /startCasting/);
assert.match(app, /stream-request/);
assert.match(app, /acceptCastRequest/);
assert.match(app, /stopCasting/);
assert.match(app, /castTopologyEl/);
assert.match(app, /automaticConnectivityTested/);
assert.match(app, /testConnectivity\(peer\.id, \{ automatic: true, refreshBefore: false \}\)/);
assert.match(app, /Test automatique/);
assert.match(app, /Actualisation globale en cours/);
assert.match(html, /\.stream\.fullscreen-fallback/);
assert.match(html, /Afficher les détails réseau/);
assert.match(html, /id="refresh-network"/);
assert.match(html, /id="diagnostic-steps"/);
assert.match(html, /id="interface-select"/);
assert.match(app, /applyInterfaceSelection/);
assert.match(html, /Démarrer une diffusion/);
assert.match(html, /cast-overview/);
assert.match(html, /diagnostic-local/);
assert.match(html, /Recherche des participants/);
assert.match(html, /Comment autoriser un partage/);
assert.match(html, /Participants découverts sur le LAN/);
assert.match(html, /data-flow-step="configuration"/);
assert.match(html, /data-flow-step="discovery"/);
assert.match(html, /data-flow-step="sharing"/);

console.log("UI behavior checks passed: Figma-inspired shell, diagnostic panel and fullscreen are wired.");
