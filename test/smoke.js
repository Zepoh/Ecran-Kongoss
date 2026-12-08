import assert from "node:assert/strict";
import dgram from "node:dgram";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = new URL("..", import.meta.url);
const rootPath = fileURLToPath(root);
const httpPort = Number(process.env.EK_TEST_HTTP_PORT || 48090);
const discoveryPort = Number(process.env.EK_TEST_DISCOVERY_PORT || 48091);
const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "ecran-kongoss-smoke-"));

function request(port, pathname) {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: "127.0.0.1", port, path: pathname }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => { body += chunk; });
      res.on("end", () => {
        if (res.headers["content-type"]?.includes("application/json")) {
          try { resolve({ status: res.statusCode, body: JSON.parse(body) }); }
          catch (error) { reject(error); }
        } else {
          resolve({ status: res.statusCode, body });
        }
      });
    });
    req.setTimeout(10000, () => req.destroy(new Error("request timeout")));
    req.on("error", reject);
  });
}

function postJson(port, pathname, body) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);
    const req = http.request({ host: "127.0.0.1", port, path: pathname, method: "POST", headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) } }, (res) => {
      let responseBody = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => { responseBody += chunk; });
      res.on("end", () => resolve({ status: res.statusCode, body: JSON.parse(responseBody) }));
    });
    req.setTimeout(10000, () => req.destroy(new Error("request timeout")));
    req.on("error", reject);
    req.end(payload);
  });
}

function waitForListening(child) {
  return new Promise((resolve, reject) => {
    let output = "";
    let errorOutput = "";
    const timer = setTimeout(() => reject(new Error(`server did not start: ${output}`)), 5000);
    child.stdout.on("data", (chunk) => {
      output += chunk;
      if (output.includes("Écran-Kongoss PoC:")) { clearTimeout(timer); resolve(); }
    });
    child.stderr.on("data", (chunk) => { errorOutput += chunk; });
    child.on("exit", (code) => { if (code !== null && code !== 0) reject(new Error(`server exited with ${code}: ${output}${errorOutput}`)); });
  });
}

function sendDiscoveryAnnouncement() {
  return new Promise((resolve, reject) => {
    const socket = dgram.createSocket("udp4");
    const payload = Buffer.from(JSON.stringify({ kind: "ecran-kongoss/peer", id: "smoke-peer", name: "Smoke-Peer", host: "127.0.0.1", port: 47992, publicKey: "smoke-public-key", casting: true, castSource: "Écran de test" }));
    socket.send(payload, discoveryPort, "127.0.0.1", (error) => {
      socket.close();
      if (error) reject(error); else resolve();
    });
  });
}

const children = [spawn(process.execPath, [fileURLToPath(new URL("src/server.js", root))], {
  cwd: rootPath,
  env: { ...process.env, EK_PORT: String(httpPort), EK_DISCOVERY_PORT: String(discoveryPort), EK_PROFILE_PATH: path.join(temporaryDirectory, "profile.json"), EK_IDENTITY_KEY_PATH: path.join(temporaryDirectory, "identity-key.json"), EK_PEER_NAME: "Smoke-A" },
  stdio: ["ignore", "pipe", "pipe"],
})];

try {
  await Promise.all(children.map(waitForListening));
  const page = await request(httpPort, "/");
  assert.equal(page.status, 200);
  const diagnostics = await request(httpPort, "/api/diagnostics");
  assert.equal(diagnostics.status, 200);
  assert.equal(diagnostics.body.transport.internetRequired, false);
  assert.ok(Array.isArray(diagnostics.body.interfaces));
  assert.ok(["wifi", "ethernet", "unknown"].includes(diagnostics.body.network.linkType));
  assert.ok(Array.isArray(diagnostics.body.steps));
  assert.deepEqual(diagnostics.body.steps.map((step) => step.id), ["local-agent", "local-network", "udp-discovery", "identity", "authorization", "tcp", "webrtc"]);
  assert.equal(typeof diagnostics.body.discovery.bound, "boolean");
  assert.ok(["automatic", "manual", "automatic-fallback", "environment"].includes(diagnostics.body.interfaceSelection.mode));
  assert.ok(Array.isArray(diagnostics.body.interfaces));
  assert.ok(diagnostics.body.interfaces.every((candidate) => Object.hasOwn(candidate, "routeMetric")));
  const selectableInterface = diagnostics.body.interfaces.find((candidate) => candidate.score > -1000);
  if (selectableInterface) {
    const selectedAddress = selectableInterface.address;
    const manualSelection = await postJson(httpPort, "/api/network-interface", { address: selectedAddress });
    assert.equal(manualSelection.status, 200);
    assert.equal(manualSelection.body.interfaceSelection.mode, "manual");
    const automaticSelection = await postJson(httpPort, "/api/network-interface", { address: "auto" });
    assert.equal(automaticSelection.status, 200);
    assert.ok(["automatic", "automatic-fallback"].includes(automaticSelection.body.interfaceSelection.mode));
  }
  await sendDiscoveryAnnouncement();
  await new Promise((resolve) => setTimeout(resolve, 250));
  const discovered = await request(httpPort, "/api/peers");
  assert.equal(discovered.status, 200);
  assert.ok(discovered.body.peers.some((peer) => peer.name === "Smoke-Peer" && peer.casting === true && peer.castSource === "Écran de test"), JSON.stringify(discovered.body));
  const castState = await request(httpPort, "/api/cast-state");
  assert.equal(castState.status, 404);
  const castStateResponse = await new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port: httpPort, path: "/api/cast-state", method: "POST", headers: { "Content-Type": "application/json" } }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => { body += chunk; });
      res.on("end", () => resolve({ status: res.statusCode, body: JSON.parse(body) }));
    });
    req.on("error", reject);
    req.end(JSON.stringify({ active: true, source: "Source locale de test" }));
  });
  assert.equal(castStateResponse.status, 200);
  assert.equal((await request(httpPort, "/api/peers")).body.peers.find((peer) => peer.self)?.casting, true);
  const castStopResponse = await new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port: httpPort, path: "/api/cast-state", method: "POST", headers: { "Content-Type": "application/json" } }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => { body += chunk; });
      res.on("end", () => resolve({ status: res.statusCode, body: JSON.parse(body) }));
    });
    req.on("error", reject);
    req.end(JSON.stringify({ active: false }));
  });
  assert.equal(castStopResponse.status, 200);
  assert.equal((await request(httpPort, "/api/peers")).body.peers.find((peer) => peer.self)?.casting, false);
  await new Promise((resolve) => setTimeout(resolve, 7000));
  const expired = await request(httpPort, "/api/peers");
  assert.equal(expired.status, 200);
  assert.ok(!expired.body.peers.some((peer) => peer.name === "Smoke-Peer"), JSON.stringify(expired.body));
  console.log("Smoke OK: serveur HTTP, découverte UDP et expiration vérifiés.");
} finally {
  for (const child of children) child.kill();
  fs.rmSync(temporaryDirectory, { recursive: true, force: true });
}
