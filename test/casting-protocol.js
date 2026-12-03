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
const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "ecran-kongoss-casting-"));
const configurations = [
  { name: "Casting-A", httpPort: 47993, discoveryPort: 47995 },
  { name: "Casting-B", httpPort: 47994, discoveryPort: 47996 },
];
const children = [];

function request(port, pathname, method = "GET", body) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? null : JSON.stringify(body);
    const req = http.request({
      host: "127.0.0.1",
      port,
      path: pathname,
      method,
      headers: payload ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) } : {},
    }, (response) => {
      let text = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => { text += chunk; });
      response.on("end", () => {
        let parsed = {};
        try { parsed = text ? JSON.parse(text) : {}; } catch { parsed = { text }; }
        resolve({ status: response.statusCode, body: parsed });
      });
    });
    req.setTimeout(3000, () => req.destroy(new Error("request timeout")));
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function waitForListening(child) {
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

function announce(targetPort, identity, peer, casting = false) {
  return new Promise((resolve, reject) => {
    const socket = dgram.createSocket("udp4");
    const payload = Buffer.from(JSON.stringify({
      kind: "ecran-kongoss/peer",
      id: identity.peerId,
      name: identity.name,
      host: "127.0.0.1",
      port: peer.httpPort,
      publicKey: identity.publicKey,
      casting,
      castSource: casting ? "Source de test" : null,
    }));
    socket.send(payload, targetPort, "127.0.0.1", (error) => {
      socket.close();
      if (error) reject(error); else resolve();
    });
  });
}

async function waitForPeer(port, peerId, predicate = () => true) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const response = await request(port, "/api/peers");
    if (response.body.peers?.some((peer) => peer.id === peerId && predicate(peer))) return response.body.peers;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`peer ${peerId} was not observed on port ${port}`);
}

try {
  for (const config of configurations) {
    const stateDirectory = path.join(temporaryDirectory, config.name);
    fs.mkdirSync(stateDirectory, { recursive: true });
    children.push(spawn(process.execPath, [serverPath], {
      cwd: rootPath,
      env: {
        ...process.env,
        EK_PORT: String(config.httpPort),
        EK_DISCOVERY_PORT: String(config.discoveryPort),
        EK_HOST: "127.0.0.1",
        EK_PROFILE_PATH: path.join(stateDirectory, "profile.json"),
        EK_IDENTITY_KEY_PATH: path.join(stateDirectory, "identity-key.json"),
        EK_PEER_NAME: config.name,
      },
      stdio: ["ignore", "pipe", "pipe"],
    }));
  }
  await Promise.all(children.map(waitForListening));

  const identities = configurations.map((config) => ({
    ...config,
    ...JSON.parse(fs.readFileSync(path.join(temporaryDirectory, config.name, "identity-key.json"), "utf8")),
  }));
  const infoA = (await request(configurations[0].httpPort, "/api/info")).body;
  const infoB = (await request(configurations[1].httpPort, "/api/info")).body;
  await announce(configurations[0].discoveryPort, identities[1], configurations[1]);
  await announce(configurations[1].discoveryPort, identities[0], configurations[0]);
  await waitForPeer(configurations[0].httpPort, infoB.id);
  await waitForPeer(configurations[1].httpPort, infoA.id);

  assert.equal((await request(configurations[0].httpPort, "/api/peer-trust", "POST", { peerId: infoB.id, action: "authorize" })).status, 200);
  assert.equal((await request(configurations[1].httpPort, "/api/peer-trust", "POST", { peerId: infoA.id, action: "authorize" })).status, 200);

  assert.equal((await request(configurations[0].httpPort, "/api/cast-state", "POST", { active: true, source: "Source de test" })).status, 200);
  await announce(configurations[1].discoveryPort, identities[0], configurations[0], true);
  const peersB = await waitForPeer(configurations[1].httpPort, infoA.id, (peer) => peer.casting === true);
  assert.equal(peersB.find((peer) => peer.id === infoA.id)?.castSource, "Source de test");

  const sessionId = "casting-protocol-session";
  assert.equal((await request(configurations[1].httpPort, "/api/signal", "POST", {
    toPeerId: infoA.id,
    fromPeerId: infoB.id,
    sessionId,
    type: "stream-request",
    payload: { requestedAt: Date.now() },
  })).status, 202);
  const received = await request(configurations[0].httpPort, "/api/signals");
  assert.equal(received.body.messages[0]?.type, "stream-request");
  assert.equal(received.body.messages[0]?.sessionId, sessionId);

  assert.equal((await request(configurations[0].httpPort, "/api/signal", "POST", {
    toPeerId: infoB.id,
    fromPeerId: infoA.id,
    sessionId,
    type: "stream-request-rejected",
    payload: { reason: "test" },
  })).status, 202);
  const rejected = await request(configurations[1].httpPort, "/api/signals");
  assert.equal(rejected.body.messages[0]?.type, "stream-request-rejected");

  assert.equal((await request(configurations[0].httpPort, "/api/cast-state", "POST", { active: false })).status, 200);
  await announce(configurations[1].discoveryPort, identities[0], configurations[0], false);
  await waitForPeer(configurations[1].httpPort, infoA.id, (peer) => peer.casting === false);
  console.log("Casting protocol OK: discovery, authorization, cast availability and request/rejection verified.");
} finally {
  for (const child of children) child.kill();
  fs.rmSync(temporaryDirectory, { recursive: true, force: true });
}
