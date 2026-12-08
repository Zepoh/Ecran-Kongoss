import assert from "node:assert/strict";
import dgram from "node:dgram";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const rootPath = fileURLToPath(new URL("..", import.meta.url));
const serverPath = fileURLToPath(new URL("../src/server.js", import.meta.url));
const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "ecran-kongoss-compatibility-"));
const httpPort = 47983;
const discoveryPort = 47985;
let child;

function request(pathname, method = "GET", body) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? null : JSON.stringify(body);
    const req = http.request({ host: "127.0.0.1", port: httpPort, path: pathname, method, headers: payload ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) } : {} }, (response) => {
      let text = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => { text += chunk; });
      response.on("end", () => resolve({ status: response.statusCode, body: text ? JSON.parse(text) : {} }));
    });
    req.setTimeout(3000, () => req.destroy(new Error("request timeout")));
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function waitForListening() {
  return new Promise((resolve, reject) => {
    let output = "";
    const timer = setTimeout(() => reject(new Error(`agent did not start: ${output}`)), 5000);
    child.stdout.on("data", (chunk) => {
      output += chunk;
      if (output.includes("Écran-Kongoss PoC:")) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.stderr.on("data", (chunk) => { output += chunk; });
    child.on("exit", (code) => {
      if (code !== null && code !== 0) reject(new Error(`agent exited with ${code}: ${output}`));
    });
  });
}

function announce(message) {
  return new Promise((resolve, reject) => {
    const socket = dgram.createSocket("udp4");
    const payload = Buffer.from(JSON.stringify({ kind: "ecran-kongoss/peer", host: "127.0.0.1", port: 47990, publicKey: Buffer.from(message.id).toString("base64"), ...message }));
    socket.send(payload, discoveryPort, "127.0.0.1", (error) => {
      socket.close();
      if (error) reject(error); else resolve();
    });
  });
}

async function waitForPeer(peerId) {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const response = await request("/api/peers");
    const peer = response.body.peers?.find((candidate) => candidate.id === peerId);
    if (peer) return peer;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`peer ${peerId} was not observed`);
}

try {
  child = spawn(process.execPath, [serverPath], {
    cwd: rootPath,
    env: {
      ...process.env,
      EK_PORT: String(httpPort),
      EK_DISCOVERY_PORT: String(discoveryPort),
      EK_HOST: "127.0.0.1",
      EK_PROFILE_PATH: path.join(temporaryDirectory, "profile.json"),
      EK_IDENTITY_KEY_PATH: path.join(temporaryDirectory, "identity-key.json"),
      EK_PEER_NAME: "Compatibility-local",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  await waitForListening();

  const localInfo = (await request("/api/info")).body;
  assert.equal(localInfo.protocolVersion, 1);
  assert.equal(localInfo.minProtocolVersion, 1);
  assert.equal(localInfo.maxProtocolVersion, 1);
  assert.ok(localInfo.capabilities.includes("discovery"));

  await announce({ id: "peer-compatible", name: "Compatible 0.6.0", appVersion: "0.6.0", protocolVersion: 1, minProtocolVersion: 1, maxProtocolVersion: 1, capabilities: ["discovery", "signal-http", "webrtc-video", "ice-candidates", "casting-sessions", "multi-viewers"] });
  await announce({ id: "peer-current", name: "Compatible 0.7.0", appVersion: "0.7.0", protocolVersion: 1, minProtocolVersion: 1, maxProtocolVersion: 1, capabilities: ["discovery", "signal-http", "webrtc-video", "ice-candidates", "casting-sessions", "multi-viewers"] });
  await announce({ id: "peer-limited", name: "Limited", appVersion: "0.5.6", protocolVersion: 1, minProtocolVersion: 1, maxProtocolVersion: 1, capabilities: ["discovery", "signal-http", "webrtc-video"] });
  await announce({ id: "peer-incompatible", name: "Incompatible", appVersion: "1.0.0", protocolVersion: 2, minProtocolVersion: 2, maxProtocolVersion: 2, capabilities: ["discovery", "signal-http", "webrtc-video", "ice-candidates", "casting-sessions", "multi-viewers"] });
  await announce({ id: "peer-legacy", name: "Legacy", appVersion: "0.5.5" });

  const compatible = await waitForPeer("peer-compatible");
  const current = await waitForPeer("peer-current");
  const limited = await waitForPeer("peer-limited");
  const incompatible = await waitForPeer("peer-incompatible");
  const legacy = await waitForPeer("peer-legacy");
  assert.equal(compatible.compatibility.status, "compatible");
  assert.equal(compatible.compatibility.usable, true);
  assert.equal(current.appVersion, "0.7.0");
  assert.equal(current.compatibility.status, "compatible");
  assert.equal(current.compatibility.negotiatedProtocolVersion, 1);
  assert.equal(limited.compatibility.status, "limited");
  assert.equal(limited.compatibility.usable, true);
  assert.equal(incompatible.compatibility.status, "incompatible");
  assert.equal(incompatible.compatibility.usable, false);
  assert.equal(legacy.compatibility.status, "update-recommended");
  assert.equal(legacy.compatibility.usable, true);
  assert.equal((await request("/api/peer-trust", "POST", { peerId: "peer-incompatible", action: "authorize" })).status, 200);
  const rejectedSignal = await request("/api/signal", "POST", { toPeerId: "peer-incompatible", fromPeerId: "ignored", sessionId: "incompatible-session", type: "stream-request", payload: { requestedAt: Date.now() } });
  assert.equal(rejectedSignal.status, 426);
  console.log("Version compatibility OK: metadata, legacy, limited and incompatible peers classified.");
} finally {
  child?.kill();
  fs.rmSync(temporaryDirectory, { recursive: true, force: true });
}
