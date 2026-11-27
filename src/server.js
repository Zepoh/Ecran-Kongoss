import http from "node:http";
import os from "node:os";
import crypto from "node:crypto";
import dgram from "node:dgram";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, "public");

function defaultProfilePath() {
  const configDirectory = process.platform === "win32"
    ? process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming")
    : process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config");
  return path.join(configDirectory, "Ecran-Kongoss", "profile.json");
}

const profilePath = process.env.EK_PROFILE_PATH || defaultProfilePath();
const legacyProfilePath = path.join(__dirname, "..", "work", "profile.json");
const HTTP_PORT = Number(process.env.EK_PORT || 47890);
const DISCOVERY_PORT = Number(process.env.EK_DISCOVERY_PORT || 47891);
const DISCOVERY_INTERVAL_MS = 2000;
const PEER_TTL_MS = 6500;
const peerId = process.env.EK_PEER_ID || crypto.randomUUID();
const peers = new Map();
const signalQueues = [];

function validPeerName(value) {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 80) : null;
}

function readSavedPeerName(filePath) {
  try {
    const profile = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return validPeerName(profile.name);
  } catch {
    return null;
  }
}

function savePeerName(name) {
  fs.mkdirSync(path.dirname(profilePath), { recursive: true });
  fs.writeFileSync(profilePath, `${JSON.stringify({ name }, null, 2)}\n`, "utf8");
}

function loadSavedPeerName() {
  const savedName = readSavedPeerName(profilePath);
  if (savedName) return savedName;

  // Preserve profiles created by versions that stored them inside the repository.
  const legacyName = profilePath === legacyProfilePath ? null : readSavedPeerName(legacyProfilePath);
  if (legacyName) {
    savePeerName(legacyName);
    return legacyName;
  }
  return null;
}

const peerNameFromEnvironment = validPeerName(process.env.EK_PEER_NAME);
const savedPeerName = loadSavedPeerName();
const forceEnvironmentName = process.env.EK_FORCE_PEER_NAME === "1" || process.env.EK_FORCE_PEER_NAME === "true";
let peerName = forceEnvironmentName
  ? peerNameFromEnvironment || savedPeerName || os.hostname()
  : savedPeerName || peerNameFromEnvironment || os.hostname();

function localHost() {
  if (process.env.EK_HOST) return process.env.EK_HOST;
  for (const interfaces of Object.values(os.networkInterfaces())) {
    for (const address of interfaces || []) {
      if (address.family === "IPv4" && !address.internal) return address.address;
    }
  }
  return "127.0.0.1";
}

const advertisedHost = localHost();

function ipv4Broadcast(address, netmask) {
  const addressParts = address.split(".").map(Number);
  const maskParts = netmask.split(".").map(Number);
  if (addressParts.length !== 4 || maskParts.length !== 4 || [...addressParts, ...maskParts].some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return null;
  return addressParts.map((part, index) => (part | (255 ^ maskParts[index]))).join(".");
}

function discoveryTargets() {
  const targets = new Set(["255.255.255.255"]);
  for (const interfaces of Object.values(os.networkInterfaces())) {
    for (const address of interfaces || []) {
      if (address.family !== "IPv4" || address.internal) continue;
      if (address.address !== advertisedHost && process.env.EK_HOST) continue;
      const broadcast = ipv4Broadcast(address.address, address.netmask);
      if (broadcast) targets.add(broadcast);
    }
  }
  return [...targets];
}

function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
  });
  res.end(payload);
}

function notFound(res) {
  json(res, 404, { error: "Not found" });
}

function requestBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => {
      data += chunk;
      if (data.length > 1_000_000) req.destroy(new Error("Request too large"));
    });
    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function cleanPeers() {
  const now = Date.now();
  for (const [id, peer] of peers) {
    if (now - peer.lastSeen > PEER_TTL_MS) peers.delete(id);
  }
}

function publicPeers() {
  cleanPeers();
  return [
    { id: peerId, name: peerName, host: advertisedHost, port: HTTP_PORT, self: true, lastSeen: Date.now() },
    ...Array.from(peers.values()).map((peer) => ({ ...peer, self: false })),
  ];
}

function enqueueSignal(message) {
  signalQueues.push({ ...message, queuedAt: Date.now() });
}

function postJson(host, port, pathname, body) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);
    const request = http.request({
      host,
      port,
      path: pathname,
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(payload),
      },
      timeout: 2000,
    }, (response) => {
      response.resume();
      response.on("end", () => resolve(response.statusCode >= 200 && response.statusCode < 300));
    });
    request.on("timeout", () => request.destroy(new Error("Peer request timed out")));
    request.on("error", reject);
    request.write(payload);
    request.end();
  });
}

async function routeSignal(body, res) {
  const required = ["toPeerId", "fromPeerId", "sessionId", "type", "payload"];
  if (!required.every((key) => body && body[key])) return json(res, 400, { error: "Missing signal field" });
  if (body.toPeerId === peerId) {
    enqueueSignal(body);
    return json(res, 202, { delivered: "local" });
  }
  const target = peers.get(body.toPeerId);
  if (!target) return json(res, 404, { error: "Peer not discovered" });
  try {
    await postJson(target.host, target.port, "/internal/signal", body);
    return json(res, 202, { delivered: "remote" });
  } catch {
    return json(res, 502, { error: "Peer unavailable" });
  }
}

function serveStatic(req, res) {
  const pathname = new URL(req.url, `http://${req.headers.host || "localhost"}`).pathname;
  const relative = pathname === "/" ? "index.html" : pathname.replace(/^\//, "");
  const filePath = path.resolve(publicDir, relative);
  if (!filePath.startsWith(publicDir) || !fs.existsSync(filePath)) return notFound(res);
  const contentTypes = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };
  res.writeHead(200, { "Content-Type": contentTypes[path.extname(filePath)] || "application/octet-stream", "Cache-Control": "no-store" });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  try {
    if (req.method === "GET" && url.pathname === "/api/info") return json(res, 200, { id: peerId, name: peerName, host: advertisedHost, port: HTTP_PORT });
    if (req.method === "GET" && url.pathname === "/api/peers") return json(res, 200, { peers: publicPeers() });
    if (req.method === "POST" && url.pathname === "/api/profile") {
      const body = await requestBody(req);
      const nextName = validPeerName(body.name);
      if (nextName) {
        peerName = nextName;
        savePeerName(peerName);
      }
      return json(res, 200, { id: peerId, name: peerName });
    }
    if (req.method === "POST" && url.pathname === "/api/signal") return routeSignal(await requestBody(req), res);
    if (req.method === "POST" && url.pathname === "/internal/signal") {
      const body = await requestBody(req);
      if (body.toPeerId !== peerId) return json(res, 403, { error: "Wrong target" });
      enqueueSignal(body);
      return json(res, 202, { delivered: "local" });
    }
    if (req.method === "GET" && url.pathname === "/api/signals") {
      const messages = signalQueues.splice(0, signalQueues.length).filter((message) => message.toPeerId === peerId);
      return json(res, 200, { messages });
    }
    if (req.method === "GET") return serveStatic(req, res);
    return notFound(res);
  } catch (error) {
    json(res, 400, { error: error.message || "Request failed" });
  }
});

const discovery = dgram.createSocket({ type: "udp4", reuseAddr: true });
discovery.on("error", (error) => console.error(`[discovery] ${error.message}`));
discovery.on("message", (buffer, rinfo) => {
  try {
    const message = JSON.parse(buffer.toString("utf8"));
    if (message.kind !== "ecran-kongoss/peer" || message.id === peerId) return;
    if (!message.host || !message.port) return;
    peers.set(message.id, { id: message.id, name: message.name || message.id, host: message.host, port: Number(message.port), lastSeen: Date.now() });
  } catch {
    // Ignore unrelated UDP traffic on the discovery port.
  }
});
discovery.bind(DISCOVERY_PORT, "0.0.0.0", () => {
  discovery.setBroadcast(true);
});

function announce() {
  const payload = Buffer.from(JSON.stringify({ kind: "ecran-kongoss/peer", id: peerId, name: peerName, host: advertisedHost, port: HTTP_PORT }));
  for (const target of discoveryTargets()) discovery.send(payload, 0, payload.length, DISCOVERY_PORT, target);
  cleanPeers();
}

server.listen(HTTP_PORT, "0.0.0.0", () => {
  console.log(`Écran-Kongoss PoC: http://${advertisedHost}:${HTTP_PORT}`);
  console.log(`Participant: ${peerName} (${peerId})`);
  announce();
  setInterval(announce, DISCOVERY_INTERVAL_MS);
});

function shutdown() {
  discovery.close();
  server.close(() => process.exit(0));
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
