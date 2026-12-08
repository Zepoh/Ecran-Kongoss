import assert from "node:assert/strict";
import crypto from "node:crypto";
import dgram from "node:dgram";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = new URL("..", import.meta.url);
const rootPath = fileURLToPath(root);
const serverPath = fileURLToPath(new URL("src/server.js", root));
const httpPort = 47993;
const discoveryPort = 47994;
const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "ecran-kongoss-profile-"));
const profilePath = path.join(temporaryDirectory, "profile.json");
const logDirectory = path.join(temporaryDirectory, "logs");
let forwardedSignal;
const signalKeyPair = crypto.generateKeyPairSync("ed25519");
const signalPublicKey = signalKeyPair.publicKey.export({ type: "spki", format: "der" }).toString("base64");

function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map((item) => stableJson(item)).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(",")}}`;
  return JSON.stringify(value);
}

function signedSignal(body) {
  return {
    ...body,
    signature: crypto.sign(null, Buffer.from(stableJson(body)), signalKeyPair.privateKey).toString("base64"),
  };
}

const captureServer = http.createServer((req, res) => {
  if (req.method === "GET" && req.url === "/api/info") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ id: "signal-peer", name: "Signal-Peer", host: "127.0.0.1", port: 47995 }));
    return;
  }
  let body = "";
  req.on("data", (chunk) => { body += chunk; });
  req.on("end", () => {
    forwardedSignal = JSON.parse(body);
    res.writeHead(202, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ delivered: "test" }));
  });
});
await new Promise((resolve) => captureServer.listen(47995, "127.0.0.1", resolve));

function request(method, pathname, body) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request({
      host: "127.0.0.1",
      port: httpPort,
      path: pathname,
      method,
      headers: payload ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) } : {},
    }, (res) => {
      let responseBody = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => { responseBody += chunk; });
      res.on("end", () => resolve({ status: res.statusCode, body: responseBody ? JSON.parse(responseBody) : null }));
    });
    req.setTimeout(3000, () => req.destroy(new Error("request timeout")));
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function announceSignalPeer() {
  return new Promise((resolve, reject) => {
    const socket = dgram.createSocket("udp4");
    const payload = Buffer.from(JSON.stringify({ kind: "ecran-kongoss/peer", id: "signal-peer", name: "Signal-Peer", host: "127.0.0.1", port: 47995, publicKey: signalPublicKey }));
    socket.send(payload, discoveryPort, "127.0.0.1", (error) => {
      socket.close();
      if (error) reject(error); else resolve();
    });
  });
}

function waitForListening(child) {
  return new Promise((resolve, reject) => {
    let output = "";
    const timer = setTimeout(() => reject(new Error(`server did not start: ${output}`)), 5000);
    child.stdout.on("data", (chunk) => {
      output += chunk;
      if (output.includes("Écran-Kongoss PoC:")) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.stderr.on("data", (chunk) => { output += chunk; });
    child.on("exit", (code) => {
      if (code !== null && code !== 0) reject(new Error(`server exited with ${code}: ${output}`));
    });
  });
}

function startServer() {
  const env = { ...process.env, EK_HOST: "127.0.0.1", EK_PORT: String(httpPort), EK_DISCOVERY_PORT: String(discoveryPort), EK_PROFILE_PATH: profilePath, EK_LOG_DIR: logDirectory, EK_PEER_NAME: "PC-B" };
  delete env.EK_FORCE_PEER_NAME;
  return spawn(process.execPath, [serverPath], { cwd: rootPath, env, stdio: ["ignore", "pipe", "pipe"] });
}

function stopServer(child) {
  if (!child || child.exitCode !== null) return Promise.resolve();
  return new Promise((resolve) => {
    child.once("exit", resolve);
    child.kill();
  });
}

let child;
try {
  child = startServer();
  await waitForListening(child);
  assert.equal((await request("GET", "/api/info")).body.name, "PC-B");
  const localInfo = (await request("GET", "/api/info")).body;
  await announceSignalPeer();
  await new Promise((resolve) => setTimeout(resolve, 50));
  const authorization = await request("POST", "/api/peer-trust", { peerId: "signal-peer", action: "authorize" });
  assert.equal(authorization.status, 200);
  assert.equal(authorization.body.trusted, true);
  await request("POST", "/internal/signal", signedSignal({
    toPeerId: localInfo.id,
    fromPeerId: "signal-peer",
    fromPeerName: "Signal-Peer",
    fromPeerHost: "127.0.0.1",
    fromPeerPort: 47995,
    fromPeerPublicKey: signalPublicKey,
    sessionId: "signal-test",
    type: "offer",
    payload: { type: "offer", sdp: "test" },
  }));
  const learnedPeers = await request("GET", "/api/peers");
  assert.ok(learnedPeers.body.peers.some((peer) => peer.id === "signal-peer" && peer.host === "127.0.0.1"));
  assert.equal(learnedPeers.body.peers.find((peer) => peer.id === "signal-peer")?.trusted, true);
  const rejectedSignal = await request("POST", "/internal/signal", {
    toPeerId: localInfo.id,
    fromPeerId: "signal-peer",
    fromPeerName: "Signal-Peer",
    fromPeerHost: "127.0.0.1",
    fromPeerPort: 47995,
    fromPeerPublicKey: signalPublicKey,
    sessionId: "invalid-signature-test",
    type: "candidate",
    payload: { candidate: "invalid" },
    signature: "invalid",
  });
  assert.equal(rejectedSignal.status, 401);
  const expiredSignalBody = {
    toPeerId: localInfo.id,
    fromPeerId: "signal-peer",
    fromPeerName: "Signal-Peer",
    fromPeerHost: "127.0.0.1",
    fromPeerPort: 47995,
    fromPeerPublicKey: signalPublicKey,
    issuedAt: Date.now() - 31_000,
    sessionId: "expired-signal-test",
    type: "candidate",
    payload: { candidate: "expired" },
  };
  const expiredSignal = await request("POST", "/internal/signal", signedSignal(expiredSignalBody));
  assert.equal(expiredSignal.status, 408);
  const connectivity = await request("POST", "/api/connectivity-test", { peerId: "signal-peer" });
  assert.equal(connectivity.body.ok, true);
  assert.equal(connectivity.body.peer.id, "signal-peer");
  await request("POST", "/api/signal", {
    toPeerId: "signal-peer",
    fromPeerId: "stale-browser-id",
    fromPeerName: "Stale Browser",
    fromPeerHost: "172.21.253.2",
    fromPeerPort: 47890,
    sessionId: "authoritative-identity-test",
    type: "answer",
    payload: { type: "answer", sdp: "test" },
  });
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(forwardedSignal.fromPeerId, localInfo.id);
  assert.equal(forwardedSignal.fromPeerHost, "127.0.0.1");
  assert.equal(forwardedSignal.fromPeerPort, httpPort);
  const saved = await request("POST", "/api/profile", { name: "Benilde" });
  assert.equal(saved.body.name, "Benilde");
  await request("POST", "/api/logs", { event: "profile-test-event", details: { role: "receiver" } });
  await request("POST", "/api/logs", { event: "network-diagnostics-requested", details: { peerCount: 0 } });
  await request("POST", "/api/logs", { event: "network-diagnostics-requested", details: { peerCount: 0, manual: true } });
  fs.mkdirSync(logDirectory, { recursive: true });
  const oldLogPath = path.join(logDirectory, "activity-2000-01-01-00.jsonl");
  fs.writeFileSync(oldLogPath, `${JSON.stringify({ timestamp: "2000-01-01T00:00:00.000Z", event: "old-event" })}\n`, "utf8");
  const logs = await request("GET", "/api/logs");
  assert.match(logs.body.text, /profile-test-event/);
  assert.match(logs.body.text, /network-diagnostics-requested/);
  assert.equal((logs.body.text.match(/network-diagnostics-requested/g) || []).length, 1);
  assert.ok(logs.body.omittedPeriodicDiagnostics >= 1);
  assert.ok(!fs.existsSync(oldLogPath), "old logs should be deleted automatically");
  await stopServer(child);
  child = startServer();
  await waitForListening(child);
  const restartedInfo = (await request("GET", "/api/info")).body;
  assert.equal(restartedInfo.name, "Benilde");
  assert.equal(restartedInfo.id, localInfo.id);
  assert.equal(JSON.parse(fs.readFileSync(profilePath, "utf8")).name, "Benilde");
  assert.equal(JSON.parse(fs.readFileSync(profilePath, "utf8")).trustedPeers[0].id, "signal-peer");
  console.log("Profile and log retention OK: saved name wins and logs older than 24h are removed.");
} finally {
  await stopServer(child);
  await new Promise((resolve) => captureServer.close(resolve));
  fs.rmSync(temporaryDirectory, { recursive: true, force: true });
}
