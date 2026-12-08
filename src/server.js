import http from "node:http";
import os from "node:os";
import crypto from "node:crypto";
import { execFile, execFileSync } from "node:child_process";
import dgram from "node:dgram";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { parseNetshWifiInterfaces, parseWindowsDefaultRoutes } from "./network-diagnostics.js";

const execFileAsync = promisify(execFile);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, "public");
const packageInfo = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8"));
const APP_VERSION = packageInfo.version;
const PROTOCOL_VERSION = 1;
const MIN_SUPPORTED_PROTOCOL_VERSION = 1;
const MAX_SUPPORTED_PROTOCOL_VERSION = 1;
const REQUIRED_PROTOCOL_CAPABILITIES = Object.freeze(["discovery", "signal-http", "webrtc-video"]);
const OPTIONAL_PROTOCOL_CAPABILITIES = Object.freeze(["ice-candidates", "casting-sessions", "multi-viewers"]);
const PROTOCOL_CAPABILITIES = Object.freeze([...REQUIRED_PROTOCOL_CAPABILITIES, ...OPTIONAL_PROTOCOL_CAPABILITIES]);

function normalizeCapabilities(value) {
  return Array.isArray(value)
    ? [...new Set(value.filter((item) => typeof item === "string" && /^[a-z][a-z0-9-]{1,40}$/.test(item)).slice(0, 20))]
    : [];
}

function protocolInteger(value) {
  return Number.isInteger(value) && value >= 0 && value <= 1000 ? value : null;
}

function hasProtocolMetadata(peer) {
  if (peer?.protocolMetadataAdvertised === false) return false;
  if (peer?.protocolMetadataAdvertised === true) return true;
  return protocolInteger(peer?.protocolVersion) !== null
    || protocolInteger(peer?.minProtocolVersion) !== null
    || protocolInteger(peer?.maxProtocolVersion) !== null
    || Array.isArray(peer?.capabilities);
}

function compatibilityForPeer(peer) {
  if (!hasProtocolMetadata(peer)) {
    return {
      status: "update-recommended",
      label: "Mise à jour recommandée",
      usable: true,
      advertised: false,
      reason: "legacy-peer",
      negotiatedProtocolVersion: MIN_SUPPORTED_PROTOCOL_VERSION,
      sharedCapabilities: [...REQUIRED_PROTOCOL_CAPABILITIES],
      missingCapabilities: [...OPTIONAL_PROTOCOL_CAPABILITIES],
    };
  }
  const advertisedVersion = protocolInteger(peer.protocolVersion);
  const peerMin = protocolInteger(peer.minProtocolVersion) ?? advertisedVersion;
  const peerMax = protocolInteger(peer.maxProtocolVersion) ?? advertisedVersion;
  const peerCapabilities = normalizeCapabilities(peer.capabilities);
  if (peerMin === null || peerMax === null || peerMin > peerMax) {
    return { status: "incompatible", label: "Incompatible", usable: false, advertised: true, reason: "invalid-protocol-range", negotiatedProtocolVersion: null, sharedCapabilities: [], missingCapabilities: [...REQUIRED_PROTOCOL_CAPABILITIES] };
  }
  const negotiatedProtocolVersion = Math.min(peerMax, MAX_SUPPORTED_PROTOCOL_VERSION);
  const minimumCommonVersion = Math.max(peerMin, MIN_SUPPORTED_PROTOCOL_VERSION);
  if (negotiatedProtocolVersion < minimumCommonVersion) {
    return { status: "incompatible", label: "Incompatible", usable: false, advertised: true, reason: "no-common-protocol", negotiatedProtocolVersion: null, sharedCapabilities: [], missingCapabilities: [...REQUIRED_PROTOCOL_CAPABILITIES] };
  }
  const sharedCapabilities = PROTOCOL_CAPABILITIES.filter((capability) => peerCapabilities.includes(capability));
  const missingCapabilities = PROTOCOL_CAPABILITIES.filter((capability) => !peerCapabilities.includes(capability));
  const missingRequired = REQUIRED_PROTOCOL_CAPABILITIES.filter((capability) => !peerCapabilities.includes(capability));
  if (missingRequired.length) {
    return { status: "incompatible", label: "Incompatible", usable: false, advertised: true, reason: "missing-required-capability", negotiatedProtocolVersion, sharedCapabilities, missingCapabilities };
  }
  if (OPTIONAL_PROTOCOL_CAPABILITIES.some((capability) => !peerCapabilities.includes(capability))) {
    return { status: "limited", label: "Compatible avec limites", usable: true, advertised: true, reason: "optional-capability-missing", negotiatedProtocolVersion, sharedCapabilities, missingCapabilities };
  }
  return { status: "compatible", label: "Compatible", usable: true, advertised: true, reason: null, negotiatedProtocolVersion, sharedCapabilities, missingCapabilities: [] };
}

function localProtocolMetadata() {
  return {
    appVersion: APP_VERSION,
    protocolVersion: PROTOCOL_VERSION,
    minProtocolVersion: MIN_SUPPORTED_PROTOCOL_VERSION,
    maxProtocolVersion: MAX_SUPPORTED_PROTOCOL_VERSION,
    capabilities: [...PROTOCOL_CAPABILITIES],
  };
}

function defaultProfilePath() {
  const configDirectory = process.platform === "win32"
    ? process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming")
    : process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config");
  return path.join(configDirectory, "Ecran-Kongoss", "profile.json");
}

const profilePath = process.env.EK_PROFILE_PATH || defaultProfilePath();
const legacyProfilePath = path.join(__dirname, "..", "work", "profile.json");

function defaultLogDirectory() {
  const stateDirectory = process.platform === "win32"
    ? process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local")
    : process.env.XDG_STATE_HOME || path.join(os.homedir(), ".local", "state");
  return path.join(stateDirectory, "Ecran-Kongoss", "logs");
}

const logDirectory = process.env.EK_LOG_DIR || defaultLogDirectory();
const LOG_RETENTION_MS = 24 * 60 * 60 * 1000;
const LOG_CLEANUP_INTERVAL_MS = 15 * 60 * 1000;
const HTTP_PORT = Number(process.env.EK_PORT || 47890);
const DISCOVERY_PORT = Number(process.env.EK_DISCOVERY_PORT || 47891);
const DISCOVERY_INTERVAL_MS = 2000;
const NETWORK_REFRESH_INTERVAL_MS = 2000;
const WIFI_SSID_CACHE_MS = 2000;
const ROUTE_CACHE_MS = 2000;
const PEER_TTL_MS = 6500;
const SIGNAL_TTL_MS = 30 * 1000;
const peers = new Map();
const signalQueues = [];
const discoveryState = {
  bound: false,
  bindError: null,
  lastError: null,
  lastReceivedAt: null,
  lastSentAt: null,
  receivedCount: 0,
  sentCount: 0,
};
let wifiContextCache = { expiresAt: 0, interfaceName: null, value: null };
let routeCache = { expiresAt: 0, byInterfaceAddress: new Map() };
let manualInterfaceAddress = null;
let manualSelectionUnavailable = false;
let castState = { active: false, source: null };

function safeLogDetails(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const details = {};
  for (const [key, item] of Object.entries(value).slice(0, 40)) {
    if (!/^[a-zA-Z0-9_.-]{1,50}$/.test(key)) continue;
    if (["string", "number", "boolean"].includes(typeof item) || item === null) details[key] = typeof item === "string" ? item.slice(0, 500) : item;
  }
  return details;
}

function logFilePath(timestamp = new Date()) {
  const hour = timestamp.toISOString().slice(0, 13).replace("T", "-");
  return path.join(logDirectory, `activity-${hour}.jsonl`);
}

function appendActivityLog(event, details = {}, source = "agent") {
  try {
    const timestamp = new Date();
    fs.mkdirSync(logDirectory, { recursive: true });
    fs.appendFileSync(logFilePath(timestamp), `${JSON.stringify({
      timestamp: timestamp.toISOString(),
      source,
      event,
      peerId,
      peerName,
      details: safeLogDetails(details),
    })}\n`, "utf8");
  } catch (error) {
    console.error(`[logs] ${error.message}`);
  }
}

function cleanupActivityLogs() {
  try {
    if (!fs.existsSync(logDirectory)) return;
    const cutoff = Date.now() - LOG_RETENTION_MS;
    for (const filename of fs.readdirSync(logDirectory)) {
      if (!/^activity-\d{4}-\d{2}-\d{2}-\d{2}\.jsonl$/.test(filename)) continue;
      const filePath = path.join(logDirectory, filename);
      const lines = fs.readFileSync(filePath, "utf8").split("\n").filter(Boolean);
      const recentLines = lines.filter((line) => {
        try { return Date.parse(JSON.parse(line).timestamp) >= cutoff; } catch { return false; }
      });
      if (recentLines.length) fs.writeFileSync(filePath, `${recentLines.join("\n")}\n`, "utf8");
      else fs.unlinkSync(filePath);
    }
  } catch (error) {
    console.error(`[logs] nettoyage impossible : ${error.message}`);
  }
}

function readRecentActivityLogs() {
  cleanupActivityLogs();
  const cutoff = Date.now() - LOG_RETENTION_MS;
  const entries = [];
  try {
    if (!fs.existsSync(logDirectory)) return entries;
    for (const filename of fs.readdirSync(logDirectory)) {
      if (!/^activity-\d{4}-\d{2}-\d{2}-\d{2}\.jsonl$/.test(filename)) continue;
      for (const line of fs.readFileSync(path.join(logDirectory, filename), "utf8").split("\n").filter(Boolean)) {
        try {
          const entry = JSON.parse(line);
          if (Date.parse(entry.timestamp) >= cutoff) entries.push(entry);
        } catch {
          // Ignore a partial or corrupted line while exporting diagnostics.
        }
      }
    }
  } catch (error) {
    console.error(`[logs] lecture impossible : ${error.message}`);
  }
  return entries.sort((left, right) => Date.parse(left.timestamp) - Date.parse(right.timestamp));
}

function validPeerName(value) {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 80) : null;
}

function validSourceDescription(value) {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 180) : null;
}

function readSavedProfile(filePath) {
  try {
    const profile = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return profile && typeof profile === "object" ? profile : {};
  } catch {
    return {};
  }
}

function readSavedPeerName(filePath) {
  return validPeerName(readSavedProfile(filePath).name);
}

function normalizeTrustedPeer(value) {
  if (!value || typeof value !== "object") return null;
  const id = typeof value.id === "string" ? value.id : null;
  const name = validPeerName(value.name) || id;
  const publicKey = typeof value.publicKey === "string" ? value.publicKey : null;
  return id && publicKey ? { id, name, publicKey } : null;
}

function readSavedTrustedPeers(filePath) {
  const trusted = readSavedProfile(filePath).trustedPeers;
  return Array.isArray(trusted) ? trusted.map(normalizeTrustedPeer).filter(Boolean) : [];
}

function saveProfile(name, trustedPeerRecords = []) {
  fs.mkdirSync(path.dirname(profilePath), { recursive: true });
  fs.writeFileSync(profilePath, `${JSON.stringify({ name, trustedPeers: trustedPeerRecords }, null, 2)}\n`, "utf8");
}

function savePeerName(name) {
  saveProfile(name, readSavedTrustedPeers(profilePath));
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

const identityKeyPath = process.env.EK_IDENTITY_KEY_PATH || path.join(path.dirname(profilePath), "identity-key.json");

function loadOrCreateIdentity() {
  try {
    const saved = JSON.parse(fs.readFileSync(identityKeyPath, "utf8"));
    if (saved.peerId && saved.publicKey && saved.privateKey) {
      return {
        peerId: saved.peerId,
        publicKey: saved.publicKey,
        privateKey: crypto.createPrivateKey({ key: Buffer.from(saved.privateKey, "base64"), format: "der", type: "pkcs8" }),
      };
    }
  } catch {
    // Generate the installation identity below.
  }

  const generated = crypto.generateKeyPairSync("ed25519");
  const identity = {
    peerId: crypto.randomUUID(),
    publicKey: generated.publicKey.export({ type: "spki", format: "der" }).toString("base64"),
    privateKey: generated.privateKey.export({ type: "pkcs8", format: "der" }).toString("base64"),
  };
  fs.mkdirSync(path.dirname(identityKeyPath), { recursive: true });
  fs.writeFileSync(identityKeyPath, `${JSON.stringify(identity, null, 2)}\n`, "utf8");
  return {
    peerId: identity.peerId,
    publicKey: identity.publicKey,
    privateKey: generated.privateKey,
  };
}

const localIdentity = loadOrCreateIdentity();
const peerId = process.env.EK_PEER_ID || localIdentity.peerId;
const publicKey = localIdentity.publicKey;
const privateKey = localIdentity.privateKey;

const peerNameFromEnvironment = validPeerName(process.env.EK_PEER_NAME);
const savedPeerName = loadSavedPeerName();
const forceEnvironmentName = process.env.EK_FORCE_PEER_NAME === "1" || process.env.EK_FORCE_PEER_NAME === "true";
let peerName = forceEnvironmentName
  ? peerNameFromEnvironment || savedPeerName || os.hostname()
  : savedPeerName || peerNameFromEnvironment || os.hostname();
const trustedPeers = new Map(readSavedTrustedPeers(profilePath).map((peer) => [peer.id, peer]));

function peerFingerprint(key) {
  return crypto.createHash("sha256").update(key || "").digest("hex").slice(0, 16).match(/.{1,4}/g)?.join(":") || "inconnue";
}

function isPeerTrusted(peer) {
  const trusted = peer && trustedPeers.get(peer.id);
  return Boolean(trusted && trusted.publicKey === peer.publicKey);
}

function persistTrustedPeers() {
  saveProfile(peerName, [...trustedPeers.values()]);
}

function authorizePeer(peer) {
  if (!peer?.id || !peer.publicKey) return false;
  trustedPeers.set(peer.id, { id: peer.id, name: peer.name || peer.id, publicKey: peer.publicKey });
  persistTrustedPeers();
  appendActivityLog("peer-authorized", { peerId: peer.id, peerName: peer.name, fingerprint: peerFingerprint(peer.publicKey) });
  return true;
}

function revokePeer(peerIdToRevoke) {
  const removed = trustedPeers.delete(peerIdToRevoke);
  if (removed) {
    persistTrustedPeers();
    appendActivityLog("peer-revoked", { peerId: peerIdToRevoke });
  }
  return removed;
}

function isPrivateIPv4(address) {
  const parts = address.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  return parts[0] === 10 || (parts[0] === 192 && parts[1] === 168) || (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31);
}

function interfaceScore(interfaceName, address) {
  const name = interfaceName.toLowerCase();
  if (/radmin|hamachi|openvpn|vpn|tap|wsl|hyper-v|virtual|default switch|bluetooth|loopback/.test(name)) return -1000;
  let score = 0;
  if (/wi-?fi|wlan|wireless|ethernet|^eth|^en/.test(name)) score += 100;
  if (isPrivateIPv4(address.address)) score += 40;
  if (address.address.startsWith("169.254.")) score -= 500;
  return score;
}

function readDefaultRoutes() {
  if (routeCache.expiresAt > Date.now()) return routeCache.byInterfaceAddress;
  const byInterfaceAddress = new Map();
  if (process.platform === "win32") {
    try {
      const output = execFileSync("route", ["print", "-4"], { encoding: "utf8", timeout: 1500, windowsHide: true, maxBuffer: 256 * 1024 });
      for (const route of parseWindowsDefaultRoutes(output)) {
        const previous = byInterfaceAddress.get(route.interfaceAddress);
        if (!previous || route.metric < previous.metric) byInterfaceAddress.set(route.interfaceAddress, route);
      }
    } catch (error) {
      console.error(`[network] route read failed: ${error.message}`);
    }
  }
  routeCache = { expiresAt: Date.now() + ROUTE_CACHE_MS, byInterfaceAddress };
  return byInterfaceAddress;
}

function networkInterfaces() {
  return Object.entries(os.networkInterfaces()).flatMap(([interfaceName, addresses]) => (addresses || [])
    .filter((address) => address.family === "IPv4" && !address.internal && address.address !== "0.0.0.0" && !address.address.startsWith("169.254."))
    .map((address) => {
      const route = readDefaultRoutes().get(address.address) || null;
      return {
        ...address,
        interfaceName,
        routeMetric: route?.metric ?? null,
        defaultGateway: route?.gateway ?? null,
        score: interfaceScore(interfaceName, address),
      };
    }));
}

function sortInterfaceCandidates(candidates) {
  return candidates.sort((left, right) => {
    if (left.routeMetric !== null && right.routeMetric === null) return -1;
    if (left.routeMetric === null && right.routeMetric !== null) return 1;
    if (left.routeMetric !== null && right.routeMetric !== null && left.routeMetric !== right.routeMetric) return left.routeMetric - right.routeMetric;
    return right.score - left.score;
  });
}

function selectAdvertisedInterface() {
  const candidates = networkInterfaces();
  if (process.env.EK_HOST) {
    const overridden = candidates.find((candidate) => candidate.address === process.env.EK_HOST);
    return overridden || { address: process.env.EK_HOST, netmask: "255.255.255.0", interfaceName: "EK_HOST override", score: 0 };
  }
  const available = candidates.filter((candidate) => candidate.score > -1000);
  if (manualInterfaceAddress) {
    const manual = available.find((candidate) => candidate.address === manualInterfaceAddress);
    if (manual) {
      manualSelectionUnavailable = false;
      return manual;
    }
    manualSelectionUnavailable = true;
  }
  return sortInterfaceCandidates(available)[0]
    || { address: "127.0.0.1", netmask: "255.0.0.0", interfaceName: "loopback", score: 0 };
}

function isWifiInterface(interfaceName) {
  return /wi-?fi|wlan|wireless/i.test(interfaceName || "");
}

async function readWindowsNetworkProfile(interfaceName) {
  const unavailable = { networkProfileAvailable: false, networkProfileName: null, networkCategory: null, ipv4Connectivity: null };
  if (process.platform !== "win32") return unavailable;
  try {
    const command = "$ErrorActionPreference = 'Stop'; Get-NetConnectionProfile | ForEach-Object { [pscustomobject]@{ Name = [string]$_.Name; InterfaceAlias = [string]$_.InterfaceAlias; IPv4Connectivity = [string]$_.IPv4Connectivity; NetworkCategory = [string]$_.NetworkCategory } } | ConvertTo-Json -Compress";
    const { stdout } = await execFileAsync("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", command], { timeout: 2500, windowsHide: true, maxBuffer: 256 * 1024 });
    const parsed = JSON.parse(String(stdout || "null"));
    const profiles = (Array.isArray(parsed) ? parsed : parsed ? [parsed] : []).filter((profile) => profile && typeof profile === "object");
    const selected = profiles.find((profile) => String(profile.InterfaceAlias || "").trim().toLowerCase() === String(interfaceName || "").trim().toLowerCase());
    if (!selected) return unavailable;
    return {
      networkProfileAvailable: true,
      networkProfileName: typeof selected.Name === "string" ? selected.Name.trim() : null,
      networkCategory: typeof selected.NetworkCategory === "string" ? selected.NetworkCategory.trim() : null,
      ipv4Connectivity: typeof selected.IPv4Connectivity === "string" ? selected.IPv4Connectivity.trim() : null,
    };
  } catch (error) {
    return { ...unavailable, networkProfileError: error.code === "ENOENT" ? "powershell-unavailable" : "profile-query-failed" };
  }
}

async function readWifiContext() {
  const interfaceName = selectedInterface.interfaceName;
  const linkType = isWifiInterface(interfaceName)
    ? "wifi"
    : interfaceName === "loopback" || selectedInterface.address === "127.0.0.1" ? "unknown" : "ethernet";
  if (wifiContextCache.value && wifiContextCache.interfaceName === interfaceName && wifiContextCache.expiresAt > Date.now()) return wifiContextCache.value;
  const networkProfile = await readWindowsNetworkProfile(interfaceName);

  const base = {
    linkType,
    ...networkProfile,
    ssid: null,
    ssidAvailable: false,
    ssidSource: "netsh",
    reason: null,
  };
  if (linkType !== "wifi") {
    const value = { ...base, reason: linkType === "ethernet" ? "ethernet" : "unsupported-interface" };
    wifiContextCache = { expiresAt: Date.now() + WIFI_SSID_CACHE_MS, interfaceName, value };
    return value;
  }
  if (process.platform !== "win32") {
    const value = { ...base, reason: "windows-only" };
    wifiContextCache = { expiresAt: Date.now() + WIFI_SSID_CACHE_MS, interfaceName, value };
    return value;
  }
  const failures = [];
  const cacheValue = (value) => {
    wifiContextCache = { expiresAt: Date.now() + WIFI_SSID_CACHE_MS, interfaceName, value };
    return value;
  };
  try {
    const systemRoot = process.env.SystemRoot || process.env.WINDIR || "C:\\Windows";
    const netshPath = path.join(systemRoot, "System32", "netsh.exe");
    const { stdout } = await execFileAsync(netshPath, ["wlan", "show", "interfaces"], { timeout: 2000, windowsHide: true, maxBuffer: 256 * 1024 });
    const entries = parseNetshWifiInterfaces(stdout);
    const selected = entries.find((entry) => String(entry.name || "").toLowerCase() === String(interfaceName).toLowerCase());
    if (selected) return cacheValue({ ...base, ssid: selected.ssid, ssidAvailable: true });
    failures.push("netsh-ssid-not-found");
  } catch (error) {
    failures.push(error.code === "ENOENT" ? "netsh-unavailable" : "netsh-failed");
  }
  if (linkType === "wifi" && networkProfile.networkProfileName && !/^disconnected$/i.test(networkProfile.ipv4Connectivity || "")) {
    return cacheValue({ ...base, ssid: networkProfile.networkProfileName, ssidAvailable: true, ssidSource: "powershell-netconnectionprofile" });
  }
  failures.push(networkProfile.networkProfileError || "powershell-ssid-not-found");
  return cacheValue({ ...base, reason: "ssid-unavailable", diagnostic: failures.join(",") });
}

let selectedInterface = selectAdvertisedInterface();
let advertisedHost = selectedInterface.address;

function refreshAdvertisedInterface() {
  if (process.env.EK_HOST) return false;
  const nextInterface = selectAdvertisedInterface();
  if (nextInterface.address === advertisedHost && nextInterface.interfaceName === selectedInterface.interfaceName) {
    selectedInterface = nextInterface;
    return false;
  }
  const previous = { interfaceName: selectedInterface.interfaceName, host: advertisedHost };
  selectedInterface = nextInterface;
  advertisedHost = nextInterface.address;
  wifiContextCache = { expiresAt: 0, interfaceName: null, value: null };
  appendActivityLog("network-interface-changed", {
    previousInterfaceName: previous.interfaceName,
    previousHost: previous.host,
    interfaceName: nextInterface.interfaceName,
    host: nextInterface.address,
    score: nextInterface.score,
  });
  return true;
}

function selectionMode() {
  if (process.env.EK_HOST) return "environment";
  if (manualInterfaceAddress && !manualSelectionUnavailable && selectedInterface.address === manualInterfaceAddress) return "manual";
  return manualInterfaceAddress ? "automatic-fallback" : "automatic";
}

function interfaceSelectionSummary() {
  return {
    mode: selectionMode(),
    manualAddress: manualInterfaceAddress,
    manualUnavailable: manualSelectionUnavailable,
    automaticRecommendation: selectedInterface.routeMetric !== null ? "default-route" : "candidate-score",
  };
}

function applyInterfaceSelection(address) {
  if (address === "auto") {
    manualInterfaceAddress = null;
    manualSelectionUnavailable = false;
  } else {
    const candidate = networkInterfaces().find((item) => item.address === address && item.score > -1000);
    if (!candidate) return { ok: false, error: "Cette interface n’est plus disponible sur ce PC." };
    manualInterfaceAddress = candidate.address;
    manualSelectionUnavailable = false;
  }
  refreshAdvertisedInterface();
  appendActivityLog("network-interface-selection-changed", { mode: selectionMode(), interfaceName: selectedInterface.interfaceName, host: selectedInterface.address });
  return { ok: true };
}

function ipv4Broadcast(address, netmask) {
  const addressParts = address.split(".").map(Number);
  const maskParts = netmask.split(".").map(Number);
  if (addressParts.length !== 4 || maskParts.length !== 4 || [...addressParts, ...maskParts].some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return null;
  return addressParts.map((part, index) => (part | (255 ^ maskParts[index]))).join(".");
}

function discoveryTargets() {
  const targets = new Set(["255.255.255.255"]);
  const broadcast = ipv4Broadcast(selectedInterface.address, selectedInterface.netmask);
  if (broadcast) targets.add(broadcast);
  return [...targets];
}

function diagnosticSteps(network) {
  const localReady = Boolean(server.listening && advertisedHost && HTTP_PORT && DISCOVERY_PORT);
  const networkReady = selectedInterface.address !== "127.0.0.1" && selectedInterface.score > -1000;
  const hasDiscoveredPeer = peers.size > 0;
  const trustedPeer = Array.from(peers.values()).some((peer) => isPeerTrusted(peer));
  const networkCause = network.reason === "ssid-unavailable" ? "Le SSID n’a pas pu être lu localement par Windows." : network.reason === "windows-only" ? "La lecture du SSID est disponible sur Windows uniquement." : network.reason || null;
  return [
    {
      id: "local-agent",
      label: "Agent local",
      status: localReady ? "ok" : "error",
      evidence: localReady ? `${advertisedHost} · TCP ${HTTP_PORT} · UDP ${DISCOVERY_PORT}` : "Agent ou ports locaux indisponibles",
      cause: localReady ? null : "Agent arrêté ou port local non disponible.",
    },
    {
      id: "local-network",
      label: "Réseau local",
      status: networkReady && (network.ssidAvailable || network.linkType !== "wifi") ? "ok" : networkReady ? "check" : "error",
      evidence: `${network.linkType} · ${selectedInterface.interfaceName} · ${selectedInterface.address}/${selectedInterface.netmask}${network.ssid ? ` · SSID ${network.ssid}` : ""}`,
      cause: networkReady ? networkCause : "Aucune interface locale exploitable n’est sélectionnée.",
    },
    {
      id: "udp-discovery",
      label: "Découverte UDP",
      status: discoveryState.bindError ? "error" : discoveryState.lastReceivedAt || hasDiscoveredPeer ? "ok" : discoveryState.bound ? "check" : "pending",
      evidence: `${discoveryState.sentCount} annonce(s) envoyée(s) · ${discoveryState.receivedCount} reçue(s) · ${hasDiscoveredPeer ? `${peers.size} pair(s)` : "aucun pair"}`,
      cause: discoveryState.bindError || (!discoveryState.lastReceivedAt ? "Aucune annonce UDP distante reçue : vérifier réseau commun, isolation Wi-Fi et pare-feu UDP." : null),
    },
    {
      id: "identity",
      label: "Identité distante",
      status: hasDiscoveredPeer ? "ok" : "pending",
      evidence: hasDiscoveredPeer ? `${peers.size} identité(s) reçue(s)` : "Aucune identité distante à comparer",
      cause: hasDiscoveredPeer ? null : "La vérification attend une découverte UDP.",
    },
    {
      id: "authorization",
      label: "Autorisation",
      status: trustedPeer ? "ok" : hasDiscoveredPeer ? "check" : "pending",
      evidence: trustedPeer ? "Au moins un pair autorisé" : hasDiscoveredPeer ? "Pair(s) découvert(s), aucun pair autorisé" : "Aucun pair découvert",
      cause: trustedPeer ? null : hasDiscoveredPeer ? "Autoriser la même identité sur les deux PC avant de demander un flux." : "La vérification attend une découverte UDP.",
    },
    {
      id: "tcp",
      label: "Disponibilité TCP",
      status: hasDiscoveredPeer ? "pending" : "pending",
      evidence: hasDiscoveredPeer ? "Test ciblé disponible sur chaque pair" : "Aucun pair à tester",
      cause: hasDiscoveredPeer ? "Le bouton de test TCP doit être lancé sur un pair précis." : "La découverte doit réussir avant le test TCP.",
    },
    {
      id: "webrtc",
      label: "WebRTC et première image",
      status: "pending",
      evidence: castState.active ? "Diffusion locale active ; aucune preuve de première image ici" : "Aucune session WebRTC active",
      cause: "Un test TCP réussi ne suffit pas à valider le transport vidéo.",
    },
  ];
}

function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
    "Cache-Control": "no-store",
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

function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map((item) => stableJson(item)).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(",")}}`;
  return JSON.stringify(value);
}

function signSignal(body) {
  return crypto.sign(null, Buffer.from(stableJson(body)), privateKey).toString("base64");
}

function verifySignal(body) {
  if (typeof body?.signature !== "string" || typeof body?.fromPeerPublicKey !== "string") return false;
  try {
    const unsignedBody = { ...body };
    delete unsignedBody.signature;
    const senderKey = crypto.createPublicKey({ key: Buffer.from(body.fromPeerPublicKey, "base64"), format: "der", type: "spki" });
    return crypto.verify(null, Buffer.from(stableJson(unsignedBody)), senderKey, Buffer.from(body.signature, "base64"));
  } catch {
    return false;
  }
}

function isLoopbackRequest(req) {
  const address = req.socket.remoteAddress || "";
  return address === "127.0.0.1" || address === "::1" || address === "::ffff:127.0.0.1";
}

function cleanPeers() {
  const now = Date.now();
  for (const [id, peer] of peers) {
    if (now - peer.lastSeen > PEER_TTL_MS) {
      peers.delete(id);
      appendActivityLog("peer-expired", { peerId: id, peerName: peer.name, host: peer.host, port: peer.port });
    }
  }
}

function rememberPeer(peer, event = "peer-learned") {
  if (!peer?.id || peer.id === peerId || !peer.host || !peer.port) return;
  const protocolMetadataAdvertised = hasProtocolMetadata(peer);
  const previous = peers.get(peer.id);
  if (previous?.publicKey && peer.publicKey && previous.publicKey !== peer.publicKey) {
    trustedPeers.delete(peer.id);
    persistTrustedPeers();
    appendActivityLog("peer-identity-changed", { peerId: peer.id, peerName: peer.name, fingerprint: peerFingerprint(peer.publicKey) });
  }
  const nextPeer = {
    id: peer.id,
    name: peer.name || peer.id,
    host: peer.host,
    port: Number(peer.port),
    appVersion: typeof peer.appVersion === "string" ? peer.appVersion.slice(0, 30) : null,
    protocolMetadataAdvertised,
    protocolVersion: protocolInteger(peer.protocolVersion),
    minProtocolVersion: protocolInteger(peer.minProtocolVersion),
    maxProtocolVersion: protocolInteger(peer.maxProtocolVersion),
    capabilities: normalizeCapabilities(peer.capabilities),
    publicKey: peer.publicKey || peers.get(peer.id)?.publicKey || null,
    casting: peer.casting === true,
    castSource: validSourceDescription(peer.castSource),
    lastSeen: Date.now(),
  };
  if (!peers.has(nextPeer.id)) appendActivityLog(event, { peerId: nextPeer.id, peerName: nextPeer.name, host: nextPeer.host, port: nextPeer.port, appVersion: nextPeer.appVersion, protocolVersion: nextPeer.protocolVersion, capabilities: nextPeer.capabilities.join(",") });
  peers.set(nextPeer.id, nextPeer);
}

function publicPeers() {
  cleanPeers();
  const localCompatibility = compatibilityForPeer(localProtocolMetadata());
  return [
    { id: peerId, name: peerName, host: advertisedHost, port: HTTP_PORT, self: true, ...localProtocolMetadata(), compatibility: localCompatibility, casting: castState.active, castSource: castState.source, lastSeen: Date.now() },
    ...Array.from(peers.values()).map((peer) => ({
      id: peer.id,
      name: peer.name,
      host: peer.host,
      port: peer.port,
      appVersion: peer.appVersion,
      protocolVersion: peer.protocolVersion,
      minProtocolVersion: peer.minProtocolVersion,
      maxProtocolVersion: peer.maxProtocolVersion,
      capabilities: peer.capabilities,
      compatibility: compatibilityForPeer(peer),
      self: false,
      trusted: isPeerTrusted(peer),
      fingerprint: peerFingerprint(peer.publicKey),
      casting: peer.casting === true,
      castSource: peer.castSource || null,
      lastSeen: peer.lastSeen,
    })),
  ];
}

function isFreshSignal(message) {
  return Number.isFinite(Number(message?.issuedAt)) && Math.abs(Date.now() - Number(message.issuedAt)) <= SIGNAL_TTL_MS;
}

function enqueueSignal(message) {
  if (!isFreshSignal(message)) return false;
  signalQueues.push({ ...message, queuedAt: Date.now() });
  return true;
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

function getJson(host, port, pathname) {
  return new Promise((resolve, reject) => {
    const request = http.get({ host, port, path: pathname, timeout: 2000 }, (response) => {
      let data = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => { data += chunk; });
      response.on("end", () => {
        try { resolve({ statusCode: response.statusCode, body: data ? JSON.parse(data) : {} }); }
        catch (error) { reject(error); }
      });
    });
    request.on("timeout", () => request.destroy(new Error("Peer request timed out")));
    request.on("error", reject);
  });
}

function summarizeIceCandidateForLog(payload) {
  const fields = String(payload?.candidate || "").trim().split(/\s+/);
  const typeIndex = fields.indexOf("typ");
  const relatedAddressIndex = fields.indexOf("raddr");
  const relatedPortIndex = fields.indexOf("rport");
  return {
    candidateType: fields[typeIndex + 1] || null,
    protocol: fields[2] || null,
    address: fields[4] || null,
    port: Number(fields[5]) || null,
    relatedAddress: relatedAddressIndex >= 0 ? fields[relatedAddressIndex + 1] : null,
    relatedPort: relatedPortIndex >= 0 ? Number(fields[relatedPortIndex + 1]) || null : null,
  };
}

async function routeSignal(body, res) {
  const required = ["toPeerId", "fromPeerId", "sessionId", "type", "payload"];
  if (!required.every((key) => body && body[key])) return json(res, 400, { error: "Missing signal field" });
  const { signature: ignoredSignature, fromPeerPublicKey: ignoredPublicKey, ...browserBody } = body;
  const unsignedBody = {
    ...browserBody,
    issuedAt: Date.now(),
    fromPeerId: peerId,
    fromPeerName: peerName,
    fromPeerHost: advertisedHost,
    fromPeerPort: HTTP_PORT,
    fromPeerPublicKey: publicKey,
    ...localProtocolMetadata(),
  };
  const routedBody = { ...unsignedBody, signature: signSignal(unsignedBody) };
  const candidateFields = body.type === "candidate" ? summarizeIceCandidateForLog(body.payload) : {};
  if (body.toPeerId === peerId) {
    enqueueSignal(routedBody);
    if (body.type !== "candidate") appendActivityLog("signal-received", { type: body.type, sessionId: body.sessionId, fromPeerId: peerId });
    else appendActivityLog("ice-candidate-relayed-local", { sessionId: body.sessionId, fromPeerId: peerId, ...candidateFields });
    return json(res, 202, { delivered: "local" });
  }
  const target = peers.get(body.toPeerId);
  if (!target) return json(res, 404, { error: "Peer not discovered" });
  if (!isPeerTrusted(target)) return json(res, 403, { error: "Pair non autorisé. Autorisez d’abord ce participant." });
  const targetCompatibility = compatibilityForPeer(target);
  if (!targetCompatibility.usable) {
    appendActivityLog("signal-rejected", { reason: "protocol-incompatible", type: body.type, sessionId: body.sessionId, toPeerId: body.toPeerId, peerProtocolVersion: target.protocolVersion, compatibility: targetCompatibility.status });
    return json(res, 426, { error: "Versions de protocole incompatibles.", compatibility: targetCompatibility });
  }
  try {
    await postJson(target.host, target.port, "/internal/signal", routedBody);
    if (body.type !== "candidate") appendActivityLog("signal-forwarded", { type: body.type, sessionId: body.sessionId, toPeerId: body.toPeerId });
    else appendActivityLog("ice-candidate-forwarded", { sessionId: body.sessionId, fromPeerId: peerId, toPeerId: body.toPeerId, localInterface: selectedInterface.interfaceName, localAddress: selectedInterface.address, remoteAddress: target.host, ...candidateFields });
    return json(res, 202, { delivered: "remote" });
  } catch (error) {
    appendActivityLog("signal-delivery-failed", { type: body.type, sessionId: body.sessionId, toPeerId: body.toPeerId, targetHost: target.host, targetPort: target.port, message: error.message || "Peer unavailable" });
    return json(res, 502, { error: "Peer unavailable" });
  }
}

function serveStatic(req, res) {
  const pathname = new URL(req.url, `http://${req.headers.host || "localhost"}`).pathname;
  const relative = pathname === "/" ? "index.html" : pathname.replace(/^\//, "");
  const filePath = path.resolve(publicDir, relative);
  if (!filePath.startsWith(publicDir) || !fs.existsSync(filePath)) return notFound(res);
  const contentTypes = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".ttf": "font/ttf", ".png": "image/png" };
  res.writeHead(200, { "Content-Type": contentTypes[path.extname(filePath)] || "application/octet-stream", "Cache-Control": "no-store" });
  fs.createReadStream(filePath).pipe(res);
}

const LOCAL_ONLY_PATHS = new Set([
  "/",
  "/app.js",
  "/api/peers",
  "/api/profile",
  "/api/logs",
  "/api/diagnostics",
  "/api/network-interface",
  "/api/connectivity-test",
  "/api/peer-trust",
  "/api/cast-state",
  "/api/signal",
  "/api/signals",
]);

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  try {
    if (LOCAL_ONLY_PATHS.has(url.pathname) && !isLoopbackRequest(req)) return json(res, 403, { error: "Cette ressource est disponible uniquement sur la machine locale." });
    if (req.method === "GET" && url.pathname === "/api/info") return json(res, 200, { id: peerId, name: peerName, version: APP_VERSION, ...localProtocolMetadata(), compatibility: compatibilityForPeer(localProtocolMetadata()), host: advertisedHost, port: HTTP_PORT, casting: castState.active, castSource: castState.source });
    if (req.method === "GET" && url.pathname === "/api/diagnostics") {
      refreshAdvertisedInterface();
      const network = await readWifiContext();
      const candidates = networkInterfaces();
      return json(res, 200, {
        generatedAt: new Date().toISOString(),
        local: { id: peerId, name: peerName, host: advertisedHost, port: HTTP_PORT, discoveryPort: DISCOVERY_PORT, ...localProtocolMetadata() },
        selectedInterface: { name: selectedInterface.interfaceName, address: selectedInterface.address, netmask: selectedInterface.netmask, score: selectedInterface.score, routeMetric: selectedInterface.routeMetric ?? null, defaultGateway: selectedInterface.defaultGateway ?? null, linkType: network.linkType, ssid: network.ssid },
        interfaceSelection: interfaceSelectionSummary(),
        network,
        interfaces: candidates.map((candidate) => ({ name: candidate.interfaceName, address: candidate.address, netmask: candidate.netmask, score: candidate.score, routeMetric: candidate.routeMetric, defaultGateway: candidate.defaultGateway, selectable: candidate.score > -1000, selected: candidate.address === selectedInterface.address })),
        peers: publicPeers().filter((peer) => !peer.self),
        discovery: { ...discoveryState, targets: discoveryTargets() },
        steps: diagnosticSteps(network),
        transport: { internetRequired: false, signaling: "LAN HTTP", media: "WebRTC host candidates", iceServers: 0, tcpConnectivityTest: "TCP agent port only" },
      });
    }
    if (req.method === "POST" && url.pathname === "/api/network-interface") {
      const body = await requestBody(req);
      const address = typeof body.address === "string" ? body.address.trim() : "";
      if (!address) return json(res, 400, { error: "Une adresse d’interface est requise." });
      const result = applyInterfaceSelection(address);
      if (!result.ok) return json(res, 400, { error: result.error });
      return json(res, 200, { selectedInterface: { name: selectedInterface.interfaceName, address: selectedInterface.address, netmask: selectedInterface.netmask }, interfaceSelection: interfaceSelectionSummary() });
    }
    if (req.method === "GET" && url.pathname === "/api/peers") return json(res, 200, { peers: publicPeers() });
    if (req.method === "POST" && url.pathname === "/api/profile") {
      const body = await requestBody(req);
      const nextName = validPeerName(body.name);
      if (nextName) {
        peerName = nextName;
        savePeerName(peerName);
        appendActivityLog("profile-name-saved", { name: peerName });
      }
      return json(res, 200, { id: peerId, name: peerName });
    }
    if (req.method === "POST" && url.pathname === "/api/cast-state") {
      const body = await requestBody(req);
      const active = body.active === true;
      castState = { active, source: active ? validSourceDescription(body.source) : null };
      appendActivityLog("cast-state-changed", { active, source: castState.source });
      announce();
      return json(res, 200, { active: castState.active, source: castState.source });
    }
    if (req.method === "POST" && url.pathname === "/api/peer-trust") {
      const body = await requestBody(req);
      const target = peers.get(body.peerId);
      if (!target) return json(res, 404, { error: "Participant non découvert actuellement." });
      if (body.action === "revoke") {
        revokePeer(target.id);
        return json(res, 200, { trusted: false, peerId: target.id });
      }
      authorizePeer(target);
      return json(res, 200, { trusted: true, peerId: target.id, fingerprint: peerFingerprint(target.publicKey) });
    }
    if (req.method === "POST" && url.pathname === "/api/logs") {
      const body = await requestBody(req);
      const event = typeof body.event === "string" ? body.event.trim().slice(0, 80) : "unknown-event";
      appendActivityLog(event || "unknown-event", body.details, "browser");
      return json(res, 202, { recorded: true });
    }
    if (req.method === "POST" && url.pathname === "/api/connectivity-test") {
      const body = await requestBody(req);
      const target = peers.get(body.peerId);
      if (!target) return json(res, 200, { ok: false, error: "Participant non découvert actuellement." });
      const startedAt = Date.now();
      try {
        const response = await getJson(target.host, target.port, "/api/info");
        const latencyMs = Date.now() - startedAt;
        const ok = response.statusCode >= 200 && response.statusCode < 300 && response.body?.id === target.id;
        appendActivityLog("connectivity-test", { peerId: target.id, peerName: target.name, host: target.host, port: target.port, ok, latencyMs });
        return json(res, 200, ok
          ? { ok: true, latencyMs, peer: { id: response.body.id, name: response.body.name, host: response.body.host, port: response.body.port } }
          : { ok: false, latencyMs, error: "Le service distant a répondu avec une identité différente." });
      } catch (error) {
        const latencyMs = Date.now() - startedAt;
        appendActivityLog("connectivity-test", { peerId: target.id, peerName: target.name, host: target.host, port: target.port, ok: false, latencyMs, error: error.message });
        return json(res, 200, { ok: false, latencyMs, error: error.message || "Participant inaccessible." });
      }
    }
    if (req.method === "GET" && url.pathname === "/api/logs") {
      const allEntries = readRecentActivityLogs();
      const entries = allEntries.filter((entry) => entry.event !== "network-diagnostics-requested" || entry.details?.manual === true);
      return json(res, 200, { text: entries.map((entry) => JSON.stringify(entry)).join("\n"), count: entries.length, omittedPeriodicDiagnostics: allEntries.length - entries.length, retentionHours: 24 });
    }
    if (req.method === "POST" && url.pathname === "/api/signal") return routeSignal(await requestBody(req), res);
    if (req.method === "POST" && url.pathname === "/internal/signal") {
      const body = await requestBody(req);
      if (body.toPeerId !== peerId) return json(res, 403, { error: "Wrong target" });
      if (!verifySignal(body)) {
        appendActivityLog("signal-rejected", { reason: "invalid-signature", fromPeerId: body.fromPeerId, sessionId: body.sessionId, type: body.type });
        return json(res, 401, { error: "Signal signature invalid" });
      }
      if (!isFreshSignal(body)) {
        appendActivityLog("signal-rejected", { reason: "expired-signal", fromPeerId: body.fromPeerId, sessionId: body.sessionId, type: body.type });
        return json(res, 408, { error: "Signal expired" });
      }
      const knownPeer = peers.get(body.fromPeerId);
      if (!knownPeer) {
        appendActivityLog("signal-rejected", { reason: "peer-not-discovered", fromPeerId: body.fromPeerId, sessionId: body.sessionId, type: body.type });
        return json(res, 403, { error: "Peer not discovered" });
      }
      if (knownPeer?.publicKey && knownPeer.publicKey !== body.fromPeerPublicKey) {
        appendActivityLog("signal-rejected", { reason: "identity-key-mismatch", fromPeerId: body.fromPeerId, sessionId: body.sessionId, type: body.type });
        return json(res, 403, { error: "Peer identity mismatch" });
      }
      if (!isPeerTrusted(knownPeer)) {
        appendActivityLog("signal-rejected", { reason: "untrusted-peer", fromPeerId: body.fromPeerId, sessionId: body.sessionId, type: body.type });
        return json(res, 403, { error: "Peer not authorized" });
      }
      const incomingCompatibility = compatibilityForPeer(body);
      if (!incomingCompatibility.usable) {
        appendActivityLog("signal-rejected", { reason: "protocol-incompatible", fromPeerId: body.fromPeerId, sessionId: body.sessionId, type: body.type, compatibility: incomingCompatibility.status });
        return json(res, 426, { error: "Versions de protocole incompatibles.", compatibility: incomingCompatibility });
      }
      rememberPeer({ id: body.fromPeerId, name: body.fromPeerName, host: body.fromPeerHost, port: body.fromPeerPort, publicKey: body.fromPeerPublicKey, appVersion: body.appVersion, protocolVersion: body.protocolVersion, minProtocolVersion: body.minProtocolVersion, maxProtocolVersion: body.maxProtocolVersion, capabilities: body.capabilities }, "peer-learned-from-signal");
      enqueueSignal(body);
      if (body.type === "candidate") appendActivityLog("ice-candidate-received", { sessionId: body.sessionId, fromPeerId: body.fromPeerId, remoteAddress: knownPeer.host, localInterface: selectedInterface.interfaceName, localAddress: selectedInterface.address, ...summarizeIceCandidateForLog(body.payload) });
      return json(res, 202, { delivered: "local" });
    }
    if (req.method === "GET" && url.pathname === "/api/signals") {
      const messages = signalQueues.splice(0, signalQueues.length).filter((message) => {
        if (message.toPeerId !== peerId) return false;
        if (isFreshSignal(message)) return true;
        if (message.type !== "candidate") appendActivityLog("signal-expired", { sessionId: message.sessionId, type: message.type, fromPeerId: message.fromPeerId });
        return false;
      });
      return json(res, 200, { messages });
    }
    if (req.method === "GET") return serveStatic(req, res);
    return notFound(res);
  } catch (error) {
    json(res, 400, { error: error.message || "Request failed" });
  }
});

const discovery = dgram.createSocket({ type: "udp4", reuseAddr: true });
discovery.on("error", (error) => {
  discoveryState.bound = false;
  discoveryState.lastError = error.message;
  console.error(`[discovery] ${error.message}`);
});
discovery.on("message", (buffer, rinfo) => {
  try {
    const message = JSON.parse(buffer.toString("utf8"));
    if (message.kind !== "ecran-kongoss/peer" || message.id === peerId) return;
    discoveryState.lastReceivedAt = new Date().toISOString();
    discoveryState.receivedCount += 1;
    if (!message.host || !message.port || !message.publicKey) return;
    rememberPeer({ id: message.id, name: message.name, host: message.host, port: message.port, publicKey: message.publicKey, appVersion: message.appVersion || message.version, protocolVersion: message.protocolVersion, minProtocolVersion: message.minProtocolVersion, maxProtocolVersion: message.maxProtocolVersion, capabilities: message.capabilities, casting: message.casting, castSource: message.castSource }, "peer-discovered");
  } catch {
    // Ignore unrelated UDP traffic on the discovery port.
  }
});
function announce() {
  refreshAdvertisedInterface();
  const payload = Buffer.from(JSON.stringify({ kind: "ecran-kongoss/peer", id: peerId, name: peerName, host: advertisedHost, port: HTTP_PORT, publicKey, ...localProtocolMetadata(), casting: castState.active, castSource: castState.source }));
  for (const target of discoveryTargets()) {
    discovery.send(payload, 0, payload.length, DISCOVERY_PORT, target, (error) => {
      if (error) {
        discoveryState.lastError = error.message;
        return;
      }
      discoveryState.sentCount += 1;
      discoveryState.lastSentAt = new Date().toISOString();
    });
  }
  cleanPeers();
}

let announceTimer;
let cleanupTimer;
let networkRefreshTimer;
let agentStarted = false;

function bindDiscovery() {
  return new Promise((resolve, reject) => {
    const onError = (error) => {
      discovery.off("error", onError);
      discoveryState.bound = false;
      discoveryState.bindError = error.message;
      discoveryState.lastError = error.message;
      if (error.code === "EADDRINUSE") {
        reject(new Error(`Le port UDP ${DISCOVERY_PORT} est déjà utilisé par un autre processus. Fermez l’application qui l’utilise ou choisissez un autre port avec EK_DISCOVERY_PORT.`));
        return;
      }
      reject(error);
    };
    discovery.once("error", onError);
    discovery.bind(DISCOVERY_PORT, "0.0.0.0", () => {
      discovery.off("error", onError);
      discovery.setBroadcast(true);
      discoveryState.bound = true;
      discoveryState.bindError = null;
      discoveryState.lastError = null;
      resolve();
    });
  });
}

function listenServer() {
  return new Promise((resolve, reject) => {
    const onError = (error) => {
      server.off("error", onError);
      if (error.code === "EADDRINUSE") {
        reject(new Error(`Le port TCP ${HTTP_PORT} est déjà utilisé par un autre processus. Fermez l’application qui l’utilise ou choisissez un autre port avec EK_PORT.`));
        return;
      }
      reject(error);
    };
    server.once("error", onError);
    server.listen(HTTP_PORT, "0.0.0.0", () => {
      server.off("error", onError);
      resolve();
    });
  });
}

function closeListeningResources() {
  return Promise.all([
    new Promise((resolve) => {
      if (!server.listening) return resolve();
      server.close(() => resolve());
    }),
    new Promise((resolve) => {
      try {
        discovery.address();
        discovery.close(() => {
          discoveryState.bound = false;
          resolve();
        });
      } catch {
        resolve();
      }
    }),
  ]);
}

export async function startAgent() {
  if (agentStarted) return { host: advertisedHost, port: HTTP_PORT };
  try {
    await Promise.all([bindDiscovery(), listenServer()]);
  } catch (error) {
    await closeListeningResources();
    throw error;
  }
  agentStarted = true;
  console.log(`Écran-Kongoss PoC: http://${advertisedHost}:${HTTP_PORT}`);
  console.log(`Participant: ${peerName} (${peerId})`);
  cleanupActivityLogs();
  appendActivityLog("network-interface-selected", { interfaceName: selectedInterface.interfaceName, host: advertisedHost, score: selectedInterface.score, override: Boolean(process.env.EK_HOST) });
  appendActivityLog("agent-started", { host: advertisedHost, port: HTTP_PORT, discoveryPort: DISCOVERY_PORT });
  announce();
  announceTimer = setInterval(announce, DISCOVERY_INTERVAL_MS);
  networkRefreshTimer = setInterval(refreshAdvertisedInterface, NETWORK_REFRESH_INTERVAL_MS);
  cleanupTimer = setInterval(cleanupActivityLogs, LOG_CLEANUP_INTERVAL_MS);
  return { host: advertisedHost, port: HTTP_PORT };
}

export async function stopAgent() {
  if (!agentStarted && !server.listening) return;
  clearInterval(announceTimer);
  clearInterval(networkRefreshTimer);
  clearInterval(cleanupTimer);
  announceTimer = undefined;
  networkRefreshTimer = undefined;
  cleanupTimer = undefined;
  appendActivityLog("agent-stopping");
  await closeListeningResources();
  agentStarted = false;
}

async function shutdown() {
  await stopAgent();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startAgent().catch((error) => {
    console.error(`[agent] ${error.message}`);
    process.exitCode = 1;
  });
}
