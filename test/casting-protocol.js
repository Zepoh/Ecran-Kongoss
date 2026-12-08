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
  { name: "Casting-C", httpPort: 47997, discoveryPort: 47998 },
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
  const infos = await Promise.all(configurations.map(async (config) => ({ config, info: (await request(config.httpPort, "/api/info")).body })));
  for (const target of configurations) {
    for (const source of identities) {
      if (source.httpPort !== target.httpPort) await announce(target.discoveryPort, source, source);
    }
  }
  for (const target of infos) {
    for (const source of infos) {
      if (source.info.id !== target.info.id) await waitForPeer(target.config.httpPort, source.info.id);
    }
  }
  const infoA = infos[0].info;
  const infoB = infos[1].info;
  const infoC = infos[2].info;

  for (const peer of [infoB, infoC]) assert.equal((await request(configurations[0].httpPort, "/api/peer-trust", "POST", { peerId: peer.id, action: "authorize" })).status, 200);
  assert.equal((await request(configurations[1].httpPort, "/api/peer-trust", "POST", { peerId: infoA.id, action: "authorize" })).status, 200);
  assert.equal((await request(configurations[2].httpPort, "/api/peer-trust", "POST", { peerId: infoA.id, action: "authorize" })).status, 200);

  assert.equal((await request(configurations[0].httpPort, "/api/cast-state", "POST", { active: true, source: "Source de test" })).status, 200);
  for (const target of configurations.slice(1)) await announce(target.discoveryPort, identities[0], configurations[0], true);
  for (const target of configurations.slice(1)) {
    const peers = await waitForPeer(target.httpPort, infoA.id, (peer) => peer.casting === true);
    assert.equal(peers.find((peer) => peer.id === infoA.id)?.castSource, "Source de test");
  }

  const sessionB = "casting-protocol-session-b";
  const sessionC = "casting-protocol-session-c";
  assert.equal((await request(configurations[1].httpPort, "/api/signal", "POST", {
    toPeerId: infoA.id,
    fromPeerId: infoB.id,
    sessionId: sessionB,
    type: "stream-request",
    payload: { requestedAt: Date.now() },
  })).status, 202);
  assert.equal((await request(configurations[2].httpPort, "/api/signal", "POST", {
    toPeerId: infoA.id,
    fromPeerId: infoC.id,
    sessionId: sessionC,
    type: "stream-request",
    payload: { requestedAt: Date.now() },
  })).status, 202);
  const received = await request(configurations[0].httpPort, "/api/signals");
  const requests = received.body.messages.filter((message) => message.type === "stream-request");
  assert.deepEqual(new Set(requests.map((message) => message.sessionId)), new Set([sessionB, sessionC]));

  assert.equal((await request(configurations[0].httpPort, "/api/signal", "POST", {
    toPeerId: infoB.id,
    fromPeerId: infoA.id,
    sessionId: sessionB,
    type: "stream-request-rejected",
    payload: { reason: "test" },
  })).status, 202);
  assert.equal((await request(configurations[0].httpPort, "/api/signal", "POST", {
    toPeerId: infoC.id,
    fromPeerId: infoA.id,
    sessionId: sessionC,
    type: "stream-request-rejected",
    payload: { reason: "test" },
  })).status, 202);
  assert.equal((await request(configurations[1].httpPort, "/api/signals")).body.messages[0]?.type, "stream-request-rejected");
  assert.equal((await request(configurations[2].httpPort, "/api/signals")).body.messages[0]?.type, "stream-request-rejected");

  assert.equal((await request(configurations[0].httpPort, "/api/cast-state", "POST", { active: false })).status, 200);
  for (const target of configurations.slice(1)) {
    await announce(target.discoveryPort, identities[0], configurations[0], false);
    await waitForPeer(target.httpPort, infoA.id, (peer) => peer.casting === false);
  }
  console.log("Casting protocol OK: discovery, authorization, availability and two independent viewer requests verified.");
} finally {
  for (const child of children) child.kill();
  fs.rmSync(temporaryDirectory, { recursive: true, force: true });
}
