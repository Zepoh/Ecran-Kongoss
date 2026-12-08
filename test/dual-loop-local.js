import assert from "node:assert/strict";
import dgram from "node:dgram";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

// This is the fast, deterministic loop. It uses two isolated agent processes
// on one portable loopback address, with separate HTTP and UDP ports. It verifies
// LAN-like discovery and signaling,
// but deliberately does not claim to validate real browser WebRTC media.
const rootPath = fileURLToPath(new URL("..", import.meta.url));
const serverPath = fileURLToPath(new URL("../src/server.js", import.meta.url));
const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "ecran-kongoss-dual-loop-"));
const configurations = [
  { name: "Loop-PC-A", host: "127.0.0.1", httpPort: 48240, discoveryPort: 48250 },
  { name: "Loop-PC-B", host: "127.0.0.1", httpPort: 48241, discoveryPort: 48251 },
];
const children = new Map();

const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

function request(host, port, pathname, method = "GET", body) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? null : JSON.stringify(body);
    const requestOptions = {
      hostname: host,
      port,
      path: pathname,
      method,
      timeout: 3000,
      headers: payload ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) } : {},
    };
    const requestObject = http.request(requestOptions, (response) => {
      let text = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => { text += chunk; });
      response.on("end", () => {
        let parsed = {};
        try { parsed = text ? JSON.parse(text) : {}; } catch { parsed = { text }; }
        resolve({ status: response.statusCode, body: parsed });
      });
    });
    requestObject.on("timeout", () => requestObject.destroy(new Error("request timeout")));
    requestObject.on("error", reject);
    if (payload) requestObject.write(payload);
    requestObject.end();
  });
}

function waitForListening(child, label) {
  return new Promise((resolve, reject) => {
    let output = "";
    const timer = setTimeout(() => reject(new Error(`${label} did not start: ${output}`)), 8000);
    child.stdout.on("data", (chunk) => {
      output += chunk;
      if (output.includes("Écran-Kongoss PoC:")) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.stderr.on("data", (chunk) => { output += chunk; });
    child.on("exit", (code) => {
      if (code !== null && code !== 0) reject(new Error(`${label} exited with ${code}: ${output}`));
    });
  });
}

async function startAgent(config) {
  const stateDirectory = path.join(temporaryDirectory, config.name);
  fs.mkdirSync(stateDirectory, { recursive: true });
  const child = spawn(process.execPath, [serverPath], {
    cwd: rootPath,
    env: {
      ...process.env,
      EK_HOST: config.host,
      EK_PORT: String(config.httpPort),
      EK_DISCOVERY_PORT: String(config.discoveryPort),
      EK_PROFILE_PATH: path.join(stateDirectory, "profile.json"),
      EK_IDENTITY_KEY_PATH: path.join(stateDirectory, "identity-key.json"),
      EK_LOG_DIR: path.join(stateDirectory, "logs"),
      EK_PEER_NAME: config.name,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  children.set(config.name, child);
  await waitForListening(child, config.name);
  return child;
}

async function stopAgent(config) {
  const child = children.get(config.name);
  if (!child || child.exitCode !== null) return;
  child.kill("SIGTERM");
  await new Promise((resolve) => {
    const timer = setTimeout(resolve, 1500);
    child.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
  });
  if (child.exitCode === null) child.kill("SIGKILL");
  children.delete(config.name);
}

function readIdentity(config) {
  return JSON.parse(fs.readFileSync(path.join(temporaryDirectory, config.name, "identity-key.json"), "utf8"));
}

function sendAnnouncement(target, source, sourceInfo, sourceIdentity, casting = false) {
  return new Promise((resolve, reject) => {
    const socket = dgram.createSocket("udp4");
    const payload = Buffer.from(JSON.stringify({
      kind: "ecran-kongoss/peer",
      id: sourceInfo.id,
      name: sourceInfo.name,
      host: source.host,
      port: source.httpPort,
      publicKey: sourceIdentity.publicKey,
      appVersion: sourceInfo.version,
      protocolVersion: sourceInfo.protocolVersion,
      minProtocolVersion: sourceInfo.minProtocolVersion,
      maxProtocolVersion: sourceInfo.maxProtocolVersion,
      capabilities: sourceInfo.capabilities,
      casting,
      castSource: casting ? "Boucle locale déterministe" : null,
    }));
    socket.send(payload, target.discoveryPort, "127.0.0.1", (error) => {
      socket.close();
      if (error) reject(error); else resolve();
    });
  });
}

async function waitForPeer(config, peerId, predicate = () => true) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const response = await request(config.host, config.httpPort, "/api/peers");
    if (response.body.peers?.some((peer) => peer.id === peerId && predicate(peer))) return response.body.peers;
    await delay(100);
  }
  throw new Error(`peer ${peerId} was not observed on ${config.name}`);
}

async function waitForSignal(config, predicate) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const response = await request(config.host, config.httpPort, "/api/signals");
    const message = response.body.messages?.find(predicate);
    if (message) return message;
    await delay(100);
  }
  throw new Error(`signal was not observed on ${config.name}`);
}

async function postSignal(source, target, sessionId, type, payload = {}) {
  return request(source.host, source.httpPort, "/api/signal", "POST", {
    toPeerId: target.id,
    fromPeerId: "browser-body-is-rewritten-by-agent",
    sessionId,
    type,
    payload,
  });
}

try {
  const [agentA, agentB] = await Promise.all(configurations.map(startAgent));
  assert.ok(agentA.pid);
  assert.ok(agentB.pid);

  const infoA = (await request(configurations[0].host, configurations[0].httpPort, "/api/info")).body;
  const infoB = (await request(configurations[1].host, configurations[1].httpPort, "/api/info")).body;
  assert.equal(infoA.host, configurations[0].host);
  assert.equal(infoB.host, configurations[1].host);
  assert.equal(infoA.protocolVersion, 1);
  assert.equal(infoB.minProtocolVersion, 1);
  assert.ok(infoA.capabilities.includes("webrtc-video"));

  const identityA = readIdentity(configurations[0]);
  const identityB = readIdentity(configurations[1]);
  await sendAnnouncement(configurations[1], configurations[0], infoA, identityA);
  await sendAnnouncement(configurations[0], configurations[1], infoB, identityB);
  await waitForPeer(configurations[0], infoB.id, (peer) => peer.host === configurations[1].host);
  await waitForPeer(configurations[1], infoA.id, (peer) => peer.host === configurations[0].host);

  assert.equal((await request(configurations[0].host, configurations[0].httpPort, "/api/peer-trust", "POST", { peerId: infoB.id, action: "authorize" })).status, 200);
  assert.equal((await request(configurations[1].host, configurations[1].httpPort, "/api/peer-trust", "POST", { peerId: infoA.id, action: "authorize" })).status, 200);

  assert.equal((await request(configurations[0].host, configurations[0].httpPort, "/api/cast-state", "POST", { active: true, source: "Boucle locale déterministe" })).status, 200);
  await sendAnnouncement(configurations[1], configurations[0], infoA, identityA, true);
  await waitForPeer(configurations[1], infoA.id, (peer) => peer.casting === true && peer.castSource === "Boucle locale déterministe");

  const sessionId = "dual-loop-session-1";
  assert.equal((await postSignal(configurations[1], infoA, sessionId, "stream-request", { requestedAt: Date.now() })).status, 202);
  const requestAtA = await waitForSignal(configurations[0], (message) => message.sessionId === sessionId && message.type === "stream-request");
  assert.equal(requestAtA.fromPeerId, infoB.id);
  assert.equal(requestAtA.protocolVersion, 1);
  assert.equal(typeof requestAtA.signature, "string");

  assert.equal((await postSignal(configurations[0], infoB, sessionId, "stream-request-accepted", { acceptedAt: Date.now() })).status, 202);
  const acceptedAtB = await waitForSignal(configurations[1], (message) => message.sessionId === sessionId && message.type === "stream-request-accepted");
  assert.equal(acceptedAtB.fromPeerId, infoA.id);

  assert.equal((await request(configurations[1].host, configurations[1].httpPort, "/api/peer-trust", "POST", { peerId: infoA.id, action: "revoke" })).status, 200);
  assert.equal((await postSignal(configurations[1], infoA, "dual-loop-unauthorized", "stream-request")).status, 403);
  assert.equal((await request(configurations[1].host, configurations[1].httpPort, "/api/peer-trust", "POST", { peerId: infoA.id, action: "authorize" })).status, 200);

  await stopAgent(configurations[0]);
  assert.equal((await postSignal(configurations[1], infoA, "dual-loop-unavailable", "stream-request")).status, 502);

  await startAgent(configurations[0]);
  const restartedInfoA = (await request(configurations[0].host, configurations[0].httpPort, "/api/info")).body;
  assert.equal(restartedInfoA.id, infoA.id, "installation identity must survive the restart");
  const restartedIdentityA = readIdentity(configurations[0]);
  await sendAnnouncement(configurations[1], configurations[0], restartedInfoA, restartedIdentityA, true);
  await sendAnnouncement(configurations[0], configurations[1], infoB, identityB);
  await waitForPeer(configurations[1], restartedInfoA.id, (peer) => peer.casting === true);
  await waitForPeer(configurations[0], infoB.id);
  assert.equal((await request(configurations[0].host, configurations[0].httpPort, "/api/peer-trust", "POST", { peerId: infoB.id, action: "authorize" })).status, 200);
  assert.equal((await postSignal(configurations[1], restartedInfoA, "dual-loop-recovery", "stream-request", { recovered: true })).status, 202);
  const recovered = await waitForSignal(configurations[0], (message) => message.sessionId === "dual-loop-recovery");
  assert.equal(recovered.payload.recovered, true);

  console.log("Dual local loop OK: two isolated agents, LAN-like discovery, metadata, authorization, signaling, failure and recovery verified. Real WebRTC media remains an external validation gate.");
} finally {
  await Promise.all(configurations.map(stopAgent));
  fs.rmSync(temporaryDirectory, { recursive: true, force: true });
}
