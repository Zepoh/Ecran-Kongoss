const statusEl = document.querySelector("#status");
const nameEl = document.querySelector("#name");
const peersEl = document.querySelector("#peers");
const requestsEl = document.querySelector("#requests");
const requestsSection = document.querySelector("#requests-section");
const streamsEl = document.querySelector("#streams");
const streamsSection = document.querySelector("#streams-section");
const castOverviewEl = document.querySelector("#cast-overview");
const castOverviewStatusEl = document.querySelector("#cast-overview-status");
const castOverviewSourceEl = document.querySelector("#cast-overview-source");
const castViewersEl = document.querySelector("#cast-viewers");
const castTopologyEl = document.querySelector("#cast-topology");
const castPreviewEl = document.querySelector("#cast-preview");
const castResolutionEl = document.querySelector("#cast-resolution");
const castFormatEl = document.querySelector("#cast-format");
const castFramerateEl = document.querySelector("#cast-framerate");
const castBitrateEl = document.querySelector("#cast-bitrate");
const castViewersCountEl = document.querySelector("#cast-viewers-count");
const startCastEl = document.querySelector("#start-cast");
const stopCastEl = document.querySelector("#stop-cast");
const stopCastPanelEl = document.querySelector("#stop-cast-panel");
const castStateEl = document.querySelector("#cast-state");
const roleEl = document.querySelector("#role");
const copyLogsEl = document.querySelector("#copy-logs");
const logsStatusEl = document.querySelector("#logs-status");
const helpPageEl = document.querySelector("#aide");
const helpBackEl = document.querySelector("#help-back");
const refreshNetworkEl = document.querySelector("#refresh-network");
const refreshNetworkSharingEl = document.querySelector("#refresh-network-sharing");
const networkRefreshStatusEl = document.querySelector("#network-refresh-status");
const debugToggleEl = document.querySelector("#debug-toggle");
const debugRefreshEl = document.querySelector("#debug-refresh");
const debugOutputEl = document.querySelector("#debug-output");
const debugDetailsEl = document.querySelector("#debug-details");
const networkLinkTypeEl = document.querySelector("#network-link-type");
const networkSsidEl = document.querySelector("#network-ssid");
const networkInterfaceIconEl = document.querySelector("#network-interface-icon");
const identityNameEl = document.querySelector("#identity-name");
const appVersionEl = document.querySelector("#app-version");
const flowTitleEl = document.querySelector("#flow-title");
const flowDescriptionEl = document.querySelector("#flow-description");
const flowEyebrowEl = document.querySelector("#flow-eyebrow");
const flowStepEls = [...document.querySelectorAll("[data-flow-step]")];
const flowSectionEls = [...document.querySelectorAll("[data-flow-section]")];
const peerSearchEl = document.querySelector("#peer-search");
const discoveryCountEl = document.querySelector("#discovery-count");
const localAddressEl = document.querySelector("#local-address");
const diagnosticSummaryEl = document.querySelector("#diagnostic-summary");
const availableCastsEl = document.querySelector("#available-casts");
const availableCastsCountEl = document.querySelector("#available-casts-count");
const diagnosticLocalEl = document.querySelector("#diagnostic-local");
const diagnosticInterfaceEl = document.querySelector("#diagnostic-interface");
const diagnosticPeersEl = document.querySelector("#diagnostic-peers");
const diagnosticNetworkEl = document.querySelector("#diagnostic-network");
const diagnosticDiscoveryEl = document.querySelector("#diagnostic-discovery");
const diagnosticStepsEl = document.querySelector("#diagnostic-steps");
const networkSituationEl = document.querySelector("#network-situation");
const networkSituationTitleEl = document.querySelector("#network-situation-title");
const networkSituationCopyEl = document.querySelector("#network-situation-copy");
const networkSituationStateEl = document.querySelector("#network-situation-state");
const discoveryToolbarEl = document.querySelector("#discovery-toolbar");
const discoverySummaryEl = document.querySelector("#discovery-summary");
const trustPanelEl = document.querySelector("#trust-panel");
const interfaceSelectEl = document.querySelector("#interface-select");
const interfaceApplyEl = document.querySelector("#interface-apply");
const interfaceSelectionStatusEl = document.querySelector("#interface-selection-status");
const connections = new Map();
const pendingCandidates = new Map();
const localCandidateFlushers = new Map();
const pendingViewerRequests = new Map();
const viewerSessions = new Map();
const viewerRetryTimers = new Map();
const requests = new Map();
const castRequests = new Map();
const approvedCastSessions = new Map();
const localShares = new Map();
const peerNames = new Map();
const peerRecords = new Map();
const connectivityResults = new Map();
const peerTcpEvidence = new Map();
const webRtcSessionEvidence = new Map();
const qualityMonitors = new Map();
const outboundMonitors = new Map();
const stoppingShares = new Set();
let debugTimer;
let identity;
let peerListSignature = "";
let activeCast = null;
let diagnosticSignature = "";
let refreshInFlight = false;
let diagnosticRefreshTimer;
let currentFlowView = "configuration";
let flowViewTouched = false;
let helpViewOpen = false;
let helpReturnFocus = null;
let helpReturnScroll = 0;
let lastDiagnosticReport = null;
const automaticConnectivityTested = new Set();
const STREAM_REQUEST_TTL_MS = 30_000;
const FIRST_FRAME_TIMEOUT_MS = 8_000;

const escapeHtml = (value) => String(value).replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[character]));

async function api(path, options) {
  const response = await fetch(path, options);
  const body = await response.json();
  if (!response.ok) {
    const error = new Error(body.error || `HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return body;
}

function logActivity(event, details = {}) {
  if (!identity) return;
  const includeNetwork = /^(stream-|share-|offer-|answer-|ice-|connection-|remote-video-|first-frame|video-|outbound-video-|connectivity-test|network-diagnostics-|network-interface-|cast-|capture-|local-video-|viewer-)/.test(event);
  const report = lastDiagnosticReport;
  const selected = report?.selectedInterface;
  const context = includeNetwork ? {
    localInterface: selected?.name || null,
    localAddress: selected?.address || identity.host || null,
    localNetmask: selected?.netmask || null,
    networkType: report?.network?.linkType || null,
    networkSsid: report?.network?.ssid || null,
    networkCategory: report?.network?.networkCategory || null,
    ipv4Connectivity: report?.network?.ipv4Connectivity || null,
    networkProfileAvailable: report?.network?.networkProfileAvailable ?? null,
    networkProfileError: report?.network?.networkProfileError || null,
    interfaceMode: report?.interfaceSelection?.mode || null,
    routeMetric: selected?.routeMetric ?? null,
    defaultGateway: selected?.defaultGateway || null,
    diagnosticAt: report?.generatedAt || null,
  } : {};
  fetch("/api/logs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    keepalive: true,
    body: JSON.stringify({ event, details: { ...details, ...context } }),
  }).catch(() => {});
}

function scheduleDiagnosticsRefresh() {
  clearTimeout(diagnosticRefreshTimer);
  diagnosticRefreshTimer = setTimeout(() => {
    diagnosticRefreshTimer = undefined;
    refreshDiagnostics();
  }, 220);
}

function recordPeerTcpEvidence(peerId, { ok, source, sessionId = null, latencyMs = null, error = null } = {}) {
  const peer = peerRecords.get(peerId) || lastDiagnosticReport?.peers?.find((item) => item.id === peerId);
  peerTcpEvidence.set(peerId, {
    ok: Boolean(ok),
    source: source || "signalisation TCP",
    sessionId,
    peerHost: peer?.host || null,
    peerPort: peer?.port ?? null,
    localAddress: lastDiagnosticReport?.selectedInterface?.address || identity?.host || null,
    latencyMs,
    error: error ? String(error).slice(0, 200) : null,
    measuredAt: Date.now(),
  });
  scheduleDiagnosticsRefresh();
}

function recordWebRtcSessionEvidence(sessionId, updates = {}) {
  const connection = connections.get(sessionId);
  const previous = webRtcSessionEvidence.get(sessionId) || {};
  webRtcSessionEvidence.set(sessionId, {
    ...previous,
    ...updates,
    iceState: connection?.iceConnectionState || updates.iceState || previous.iceState || "new",
    connectionState: connection?.connectionState || updates.connectionState || previous.connectionState || "new",
    updatedAt: Date.now(),
  });
  scheduleDiagnosticsRefresh();
}

function clearWebRtcSessionEvidence(sessionId, { preserveFailure = false } = {}) {
  const evidence = webRtcSessionEvidence.get(sessionId);
  if (preserveFailure && evidence && !evidence.firstFrameConfirmed) {
    webRtcSessionEvidence.set(sessionId, {
      ...evidence,
      phase: ["failed", "timeout"].includes(evidence.phase) ? evidence.phase : "failed",
      failure: evidence.failure || "Session terminée avant la première image",
      connectionState: "closed",
      updatedAt: Date.now(),
    });
  } else {
    webRtcSessionEvidence.delete(sessionId);
  }
  scheduleDiagnosticsRefresh();
}

function summarizeIceCandidate(candidate) {
  const fields = String(candidate?.candidate || "").trim().split(/\s+/);
  const typeIndex = fields.indexOf("typ");
  const tcpTypeIndex = fields.indexOf("tcptype");
  const relatedAddressIndex = fields.indexOf("raddr");
  const relatedPortIndex = fields.indexOf("rport");
  return {
    candidateType: candidate?.type || (typeIndex >= 0 ? fields[typeIndex + 1] : null),
    protocol: candidate?.protocol || fields[2] || null,
    address: candidate?.address || fields[4] || null,
    port: candidate?.port || (Number(fields[5]) || null),
    tcpType: candidate?.tcpType || (tcpTypeIndex >= 0 ? fields[tcpTypeIndex + 1] : null),
    relatedAddress: candidate?.relatedAddress || (relatedAddressIndex >= 0 ? fields[relatedAddressIndex + 1] : null),
    relatedPort: candidate?.relatedPort || (relatedPortIndex >= 0 ? Number(fields[relatedPortIndex + 1]) || null : null),
  };
}

function summarizeIceTransport(stats) {
  const pairs = [];
  stats?.forEach?.((stat) => {
    if (stat.type === "candidate-pair") pairs.push(stat);
  });
  const pair = pairs.find((item) => item.selected)
    || pairs.find((item) => item.nominated && item.state === "succeeded")
    || pairs.find((item) => item.state === "succeeded");
  if (!pair) return { candidatePairState: pairs.map((item) => item.state).filter(Boolean).join(",") || null };
  const local = stats.get(pair.localCandidateId);
  const remote = stats.get(pair.remoteCandidateId);
  return {
    candidatePairState: pair.state || null,
    candidatePairRttMs: pair.currentRoundTripTime != null ? Math.round(pair.currentRoundTripTime * 1000) : null,
    localCandidateType: local?.candidateType || null,
    localCandidateProtocol: local?.protocol || null,
    localCandidateAddress: local?.address || local?.ip || null,
    localCandidatePort: local?.port ?? null,
    remoteCandidateType: remote?.candidateType || null,
    remoteCandidateProtocol: remote?.protocol || null,
    remoteCandidateAddress: remote?.address || remote?.ip || null,
    remoteCandidatePort: remote?.port ?? null,
  };
}

function setStatus(message, error = false) {
  statusEl.textContent = message;
  statusEl.classList.toggle("error", error);
}

function fullscreenDetails(wrapper) {
  return { sessionId: wrapper.dataset.stream || null, peerId: wrapper.dataset.peerId || null };
}

function updateRole() {
  const sending = Boolean(activeCast);
  const receiving = streamsEl.querySelectorAll("[data-stream]").length > 0;
  const role = sending && receiving ? "ÉMETTEUR + RÉCEPTEUR" : sending ? "ÉMETTEUR · CAST" : receiving ? "RÉCEPTEUR · STREAM" : "AUCUN PARTAGE";
  const roleClass = sending && receiving ? "both" : sending ? "emitter" : receiving ? "receiver" : "none";
  roleEl.className = `role role-${roleClass}`;
  roleEl.textContent = `Rôle actuel : ${role}`;
}

function updateStreamsVisibility() {
  streamsSection.classList.toggle("hidden", !activeCast && streamsEl.children.length === 0);
}

function renderNetworkSituation({ peerCount = peerRecords.size, report = lastDiagnosticReport } = {}) {
  if (!networkSituationEl) return;
  const udpStep = report?.steps?.find((step) => step.id === "udp-discovery");
  const hasPeers = peerCount > 0;
  networkSituationEl.classList.toggle("ready", hasPeers || udpStep?.status === "ok");
  if (hasPeers) {
    networkSituationTitleEl.textContent = `${peerCount} participant${peerCount === 1 ? "" : "s"} découvert${peerCount === 1 ? "" : "s"} sur le réseau local`;
    networkSituationCopyEl.textContent = "La découverte a reçu des annonces. Vérifiez l’identité et la connectivité avant de partager.";
    networkSituationStateEl.textContent = "Participants détectés";
  } else if (udpStep?.status === "ok") {
    networkSituationTitleEl.textContent = "Le réseau local est prêt";
    networkSituationCopyEl.textContent = "Aucun participant n’est encore visible ; actualisez la découverte ou vérifiez le second PC.";
    networkSituationStateEl.textContent = "À vérifier";
  } else {
    networkSituationTitleEl.textContent = "Aucun participant découvert sur le réseau local";
    networkSituationCopyEl.textContent = "L’agent local fonctionne. Le réseau et la découverte UDP sont à vérifier.";
    networkSituationStateEl.textContent = "À vérifier";
  }
}

function renderNetworkContext(report) {
  const network = report?.network || {};
  const linkType = network.linkType === "wifi" ? "via le wifi" : network.linkType === "ethernet" ? "via Ethernet" : "via le réseau local";
  const label = network.ssid || (network.linkType === "ethernet" ? "Ethernet" : network.ssidAvailable === false ? "SSID indisponible" : "Réseau local");
  if (networkLinkTypeEl) networkLinkTypeEl.textContent = linkType;
  if (networkSsidEl) networkSsidEl.textContent = label;
  if (networkInterfaceIconEl) networkInterfaceIconEl.classList.toggle("hidden", network.linkType !== "wifi");
}

function setFlowView(view, fromUser = false) {
  const nextView = ["configuration", "discovery", "sharing"].includes(view) ? view : "configuration";
  currentFlowView = nextView;
  if (fromUser) {
    flowViewTouched = true;
    closeHelpPage(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  document.body.classList.toggle("sharing-view", nextView === "sharing");
  document.body.classList.toggle("casting-view", nextView === "sharing" && Boolean(activeCast));
  document.body.classList.toggle("stream-view", nextView === "sharing" && streamsEl.children.length > 0 && !activeCast);
  flowSectionEls.forEach((section) => section.classList.toggle("flow-hidden", section.dataset.flowSection !== nextView));
  flowStepEls.forEach((step) => {
    const active = step.dataset.flowStep === nextView;
    step.classList.toggle("active", active);
    step.setAttribute("aria-current", active ? "step" : "false");
  });
  const copy = {
    configuration: {
      eyebrow: "Étape 1 · Configuration réseau",
      title: "Configurons votre réseau.",
      description: "Identifiez votre PC, choisissez votre interface et vérifiez la connexion avant de continuer.",
    },
    discovery: {
      eyebrow: "Étape 2 · Découverte réseau",
      title: "Retrouvez vos collègues.",
      description: peerRecords.size ? "Choisissez le destinataire de votre partage sur le réseau local." : "Découvrez les participants disponibles sur votre réseau local.",
    },
    sharing: {
      eyebrow: "Étape 3 · Partage du flux vidéo",
      title: activeCast ? "Vous diffusez sur le réseau" : streamsEl.children.length ? "Lecture du flux distant" : "Partage vidéo",
      description: activeCast ? "Les autres PC du réseau local peuvent regarder votre diffusion." : streamsEl.children.length ? "La lecture du flux distant est en cours sur ce PC." : "Diffusez votre écran ou regardez un flux sur le réseau local.",
    },
  }[nextView];
  if (flowEyebrowEl) flowEyebrowEl.textContent = copy.eyebrow;
  if (flowTitleEl) flowTitleEl.textContent = copy.title;
  if (flowDescriptionEl) flowDescriptionEl.textContent = copy.description;
  const sharingVisible = nextView === "sharing";
  startCastEl.classList.toggle("hidden", !sharingVisible || Boolean(activeCast) || streamsEl.children.length > 0);
  if (nextView === "sharing" && activeCast) stopCastEl.classList.remove("hidden");
  updateFlowProgress({ peerCount: peerRecords.size });
}

function updateFlowProgress({ peerCount = 0 } = {}) {
  const configured = Boolean(lastDiagnosticReport?.steps?.find((step) => step.id === "local-network" && step.status === "ok"));
  const discovered = peerCount > 0;
  const sharing = Boolean(activeCast || streamsEl.children.length);
  const states = { configuration: configured, discovery: discovered, sharing };
  flowStepEls.forEach((step) => {
    const stepName = step.dataset.flowStep;
    step.classList.toggle("complete", Boolean(states[stepName]) && stepName !== currentFlowView);
    const number = step.querySelector(".flow-step-number");
    if (number) number.textContent = states[stepName] && stepName !== currentFlowView ? "✓" : String(["configuration", "discovery", "sharing"].indexOf(stepName) + 1);
    const status = step.querySelector("span:last-child span");
    if (status) status.textContent = stepName === currentFlowView ? "En cours" : states[stepName] ? "Terminée" : "À venir";
  });
}

function renderCastOverview() {
  const active = Boolean(activeCast);
  castOverviewEl.classList.toggle("hidden", !active);
  stopCastEl.classList.toggle("hidden", !active);
  startCastEl.classList.toggle("hidden", active);
  if (!active) {
    castStateEl.textContent = "Aucune diffusion locale active.";
    castViewersEl.innerHTML = "";
    castTopologyEl.innerHTML = "";
    if (castPreviewEl) castPreviewEl.srcObject = null;
    if (castResolutionEl) castResolutionEl.textContent = "En attente";
    if (castFormatEl) castFormatEl.textContent = "—";
    if (castFramerateEl) castFramerateEl.textContent = "En attente";
    if (castBitrateEl) castBitrateEl.textContent = "—";
    if (castViewersCountEl) castViewersCountEl.textContent = "0 spectateur";
    updateStreamsVisibility();
    updateRole();
    updateFlowProgress({ peerCount: peerRecords.size });
    setFlowView(currentFlowView);
    return;
  }

  const viewers = [...activeCast.viewers.values()];
  castStateEl.textContent = viewers.length
    ? `Diffusion disponible · ${viewers.length} spectateur(s) connecté(s).`
    : "Diffusion disponible · aucun spectateur connecté.";
  castOverviewStatusEl.textContent = viewers.length
    ? `${viewers.length} spectateur(s) connecté(s)`
    : "Aucun spectateur connecté";
  castOverviewSourceEl.textContent = `Source partagée : ${activeCast.sourceDescription}`;
  const titleInput = document.querySelector("#cast-title");
  if (document.activeElement !== titleInput) titleInput.value = activeCast.title || activeCast.sourceDescription;
  const settings = activeCast.stream.getVideoTracks()[0]?.getSettings?.() || {};
  if (castPreviewEl && castPreviewEl.srcObject !== activeCast.stream) castPreviewEl.srcObject = activeCast.stream;
  if (castResolutionEl) castResolutionEl.textContent = settings.width && settings.height ? `${settings.width} × ${settings.height} px` : "Non communiquée";
  if (castFormatEl) {
    const ratio = settings.width && settings.height ? settings.width / settings.height : 0;
    castFormatEl.textContent = ratio ? (Math.abs(ratio - 16 / 9) < 0.05 ? "16:9" : `${Math.round(ratio * 100) / 100}:1`) : "Non communiqué";
  }
  if (castFramerateEl) castFramerateEl.textContent = settings.frameRate ? `${Math.round(settings.frameRate)} images/s` : "Non communiquée";
  if (castBitrateEl) castBitrateEl.textContent = "Non communiqué";
  if (castViewersCountEl) castViewersCountEl.textContent = `${viewers.length} spectateur${viewers.length === 1 ? "" : "s"}`;
  castViewersEl.innerHTML = viewers.length
    ? viewers.map(({ peerId }) => `<li><img src="/assets/viewer.svg" alt="" /><strong>${escapeHtml(peerLabel(peerId))}</strong><span>${escapeHtml(peerRecords.get(peerId)?.host || "Adresse indisponible")}</span><span>Session active</span></li>`).join("")
    : "<li>En attente d’une demande de consultation.</li>";
  castTopologyEl.innerHTML = `<span class="topology-node emitter">${escapeHtml(identity?.name || "Ce PC")} · CAST</span>${viewers.map(({ peerId }) => `<span class="topology-arrow">→</span><span class="topology-node">${escapeHtml(peerLabel(peerId))} · STREAM</span>`).join("")}`;
  updateStreamsVisibility();
  updateRole();
  updateFlowProgress({ peerCount: peerRecords.size });
  if (!flowViewTouched) currentFlowView = "sharing";
  setFlowView(currentFlowView);
}

function signal(toPeerId, sessionId, type, payload, metadata = {}) {
  if (type !== "candidate") logActivity("signal-sent", { type, sessionId, toPeerId });
  return api("/api/signal", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ toPeerId, fromPeerId: identity.id, fromPeerName: identity.name, fromPeerHost: identity.host, fromPeerPort: identity.port, sessionId, type, payload, ...metadata }) })
    .then((result) => {
      if (type === "candidate") logActivity("ice-candidate-accepted-by-local-agent", { sessionId, toPeerId, delivery: result.delivered || null, ...summarizeIceCandidate(payload) });
      else if (result.delivered === "remote") recordPeerTcpEvidence(toPeerId, { ok: true, source: `Signal ${type} envoyée`, sessionId });
      return result;
    })
    .catch((error) => {
      if (type !== "candidate") recordPeerTcpEvidence(toPeerId, { ok: false, source: `Signal ${type}`, sessionId, error: error.message });
      throw error;
    });
}

function waitForIceGatheringComplete(connection, sessionId, peerId, role, timeoutMs = 3000) {
  if (connection.iceGatheringState === "complete") return Promise.resolve(true);
  return new Promise((resolve) => {
    let settled = false;
    const finish = (completed) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      connection.removeEventListener("icegatheringstatechange", onStateChange);
      if (!completed) logActivity("ice-gathering-wait-timeout", { role, sessionId, peerId, state: connection.iceGatheringState, timeoutMs });
      resolve(completed);
    };
    const onStateChange = () => {
      if (connection.iceGatheringState === "complete") finish(true);
    };
    const timer = setTimeout(() => finish(false), timeoutMs);
    connection.addEventListener("icegatheringstatechange", onStateChange);
  });
}

function describeCaptureSource(stream) {
  const track = stream.getVideoTracks()[0];
  const settings = track?.getSettings?.() || {};
  const surface = { monitor: "Écran", window: "Fenêtre", browser: "Onglet du navigateur" }[settings.displaySurface] || "Source vidéo";
  const label = track?.label?.trim();
  return label ? `${surface} — ${label.slice(0, 140)}` : `${surface} — libellé non fourni par le navigateur`;
}

function describeVideoTrack(track) {
  const settings = track?.getSettings?.() || {};
  return {
    trackState: track?.readyState || null,
    trackEnabled: track?.enabled ?? null,
    trackMuted: track?.muted ?? null,
    captureWidth: settings.width ?? null,
    captureHeight: settings.height ?? null,
    captureFrameRate: settings.frameRate ?? null,
    captureSurface: settings.displaySurface || null,
  };
}

function peerLabel(peerId) {
  return peerNames.get(peerId) || document.querySelector(`[data-peer-name="${CSS.escape(peerId)}"]`)?.textContent.trim() || peerId;
}

async function setCastState(active, source = null) {
  return api("/api/cast-state", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ active, source }),
  });
}

async function startCasting() {
  if (activeCast) return;
  setFlowView("sharing", true);
  const sessionId = crypto.randomUUID();
  try {
    if (!navigator.mediaDevices?.getDisplayMedia) throw new Error("La capture d’écran n’est pas disponible dans cette application.");
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
    const sourceDescription = describeCaptureSource(stream);
    activeCast = { sessionId, stream, sourceDescription, viewers: new Map(), stopping: false };
    await setCastState(true, sourceDescription);
    scheduleDiagnosticsRefresh();
    const track = stream.getVideoTracks()[0];
    logActivity("cast-started", { role: "emitter", sessionId, source: sourceDescription, videoTrackCount: stream.getVideoTracks().length, ...describeVideoTrack(track) });
    for (const eventName of ["mute", "unmute", "ended"]) track?.addEventListener(eventName, () => {
      logActivity("capture-track-state", { role: "emitter", sessionId, change: eventName, ...describeVideoTrack(track) });
      if (eventName === "ended") stopCasting("native-browser-stop");
    }, { once: eventName === "ended" });
    renderCastOverview();
    await refreshPeers();
    setStatus("Diffusion disponible. En attente de demandes de consultation.");
  } catch (error) {
    activeCast?.stream.getTracks().forEach((track) => track.stop());
    activeCast = null;
    scheduleDiagnosticsRefresh();
    renderCastOverview();
    logActivity("cast-start-failed", { role: "emitter", sessionId, message: error.message || "Partage annulé" });
    setStatus(error.message || "Diffusion annulée", true);
  }
}

async function stopCasting(reason = "user") {
  const cast = activeCast;
  if (!cast || cast.stopping) return;
  cast.stopping = true;
  for (const sessionId of [...cast.viewers.keys()]) stopLocalShare(sessionId, `cast-${reason}`);
  approvedCastSessions.clear();
  cast.stream.getTracks().forEach((track) => track.stop());
  activeCast = null;
  try { await setCastState(false); } catch (error) { logActivity("cast-state-update-failed", { active: false, message: error.message }); }
  scheduleDiagnosticsRefresh();
  logActivity("cast-stopped", { role: "emitter", sessionId: cast.sessionId, reason });
  renderCastOverview();
  await refreshPeers();
  setStatus(reason === "user" ? "Diffusion arrêtée." : "Diffusion arrêtée par la source native.");
}

function setFullscreenButtonState(wrapper) {
  const button = wrapper.querySelector("[data-fullscreen]");
  if (!button) return;
  const active = wrapper.classList.contains("fullscreen-fallback") || wrapper.dataset.fullscreenNative === "true" || wrapper.dataset.fullscreenApp === "true";
  button.textContent = active ? "Quitter le plein écran" : "⛶ Plein écran";
  button.setAttribute("aria-pressed", String(active));
}

async function toggleFullscreen(video, wrapper) {
  logActivity("fullscreen-requested", fullscreenDetails(wrapper));
  try {
    const player = wrapper.querySelector(".stream-player");
    const nativeActive = document.fullscreenElement === video || document.fullscreenElement === wrapper || document.fullscreenElement === player;
    const fallbackActive = wrapper.classList.contains("fullscreen-fallback");
    const appFullscreenActive = wrapper.dataset.fullscreenApp === "true";
    const shell = window.ecranKongossShell;
    if (nativeActive || fallbackActive || appFullscreenActive) {
      if (appFullscreenActive && shell?.setFullscreen) {
        try { await shell.setFullscreen(false); }
        catch (error) { logActivity("fullscreen-app-window-exit-failed", { ...fullscreenDetails(wrapper), message: error.message || "Commande Electron échouée" }); }
      }
      if (document.fullscreenElement && document.exitFullscreen) await document.exitFullscreen();
      wrapper.classList.remove("fullscreen-fallback");
      wrapper.dataset.fullscreenNative = "false";
      wrapper.dataset.fullscreenApp = "false";
      setFullscreenButtonState(wrapper);
      logActivity("fullscreen-exited", { ...fullscreenDetails(wrapper), mode: appFullscreenActive ? "electron-window" : nativeActive ? "document-api" : "embedded" });
      return;
    }
    wrapper.classList.add("fullscreen-fallback");
    wrapper.dataset.fullscreenNative = "false";
    wrapper.dataset.fullscreenApp = "false";
    setFullscreenButtonState(wrapper);
    logActivity("fullscreen-fallback-entered", fullscreenDetails(wrapper));
    if (shell?.setFullscreen) {
      try {
        const result = await shell.setFullscreen(true);
        if (result?.ok && result.fullscreen) {
          wrapper.dataset.fullscreenApp = "true";
          setFullscreenButtonState(wrapper);
          logActivity("fullscreen-entered-app-window", { ...fullscreenDetails(wrapper), mode: "electron-window" });
          return;
        }
        logActivity("fullscreen-app-window-rejected", { ...fullscreenDetails(wrapper), reason: "Electron n’a pas confirmé le plein écran." });
      } catch (error) {
        logActivity("fullscreen-app-window-failed", { ...fullscreenDetails(wrapper), message: error.message || "Commande Electron échouée" });
      }
    }
    const requestFullscreen = player.requestFullscreen || player.webkitRequestFullscreen || player.mozRequestFullScreen;
    if (!requestFullscreen) throw new Error("API native indisponible");
    await requestFullscreen.call(player);
    wrapper.classList.remove("fullscreen-fallback");
    wrapper.dataset.fullscreenNative = "true";
    wrapper.dataset.fullscreenApp = "false";
    setFullscreenButtonState(wrapper);
    logActivity("fullscreen-entered-native", fullscreenDetails(wrapper));
  } catch (error) {
    logActivity("fullscreen-native-failed", { ...fullscreenDetails(wrapper), message: error.message || "API native indisponible" });
    try {
      if (wrapper.requestFullscreen) {
        await wrapper.requestFullscreen();
        wrapper.classList.remove("fullscreen-fallback");
        wrapper.dataset.fullscreenNative = "true";
        wrapper.dataset.fullscreenApp = "false";
        setFullscreenButtonState(wrapper);
        logActivity("fullscreen-entered-native", { ...fullscreenDetails(wrapper), target: "stream-wrapper" });
        return;
      }
    } catch (fallbackError) {
      logActivity("fullscreen-wrapper-failed", { ...fullscreenDetails(wrapper), message: fallbackError.message || "API indisponible" });
    }
    wrapper.classList.add("fullscreen-fallback");
    wrapper.dataset.fullscreenNative = "false";
    setFullscreenButtonState(wrapper);
    logActivity("fullscreen-entered-fallback", fullscreenDetails(wrapper));
    setStatus("Le plein écran natif est indisponible ; affichage agrandi dans la fenêtre.");
  }
}

document.addEventListener("fullscreenchange", () => {
  for (const wrapper of document.querySelectorAll("[data-stream]")) {
    if (document.fullscreenElement !== wrapper && document.fullscreenElement !== wrapper.querySelector(".stream-player") && document.fullscreenElement !== wrapper.querySelector("video")) {
      if (wrapper.dataset.fullscreenNative === "true") logActivity("fullscreen-exited-native", fullscreenDetails(wrapper));
      wrapper.dataset.fullscreenNative = "false";
    }
    setFullscreenButtonState(wrapper);
  }
});

function activeStreamWrapper() {
  return document.querySelector("[data-stream].fullscreen-fallback")
    || document.fullscreenElement?.closest?.("[data-stream]")
    || [...document.querySelectorAll("[data-stream]")].find((wrapper) => wrapper.dataset.fullscreenApp === "true")
    || null;
}

document.addEventListener("keydown", (event) => {
  const wrapper = activeStreamWrapper();
  if (!wrapper) return;
  if (event.key === "Escape") {
    if (wrapper.classList.contains("fullscreen-fallback") || wrapper.dataset.fullscreenApp === "true" || document.fullscreenElement) {
      event.preventDefault();
      wrapper.querySelector("[data-fullscreen]")?.click();
    }
    return;
  }
  if (event.code !== "Space" || ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
  event.preventDefault();
  wrapper.querySelector("[data-pause]")?.click();
});

const diagnosticStatusLabels = { ok: "OK", check: "À vérifier", pending: "En attente", error: "Échec" };
const networkReasonLabels = {
  "ssid-unavailable": "SSID indisponible",
  "windows-only": "Lecture SSID disponible sur Windows uniquement",
  "netsh-unavailable": "Lecture SSID Windows indisponible",
  "netsh-failed": "Lecture SSID Windows en échec",
  "powershell-unavailable": "Lecture SSID Windows indisponible",
  "powershell-failed": "Lecture SSID Windows en échec",
};

function diagnosticStatusLabel(status) {
  return diagnosticStatusLabels[status] || "En attente";
}

function formatDiagnostics(report) {
  const network = report.network || {};
  const steps = report.steps || [];
  const selection = report.interfaceSelection || {};
  const lines = [
    "Écran-Kongoss — mode débogage réseau",
    `Généré : ${report.generatedAt}`,
    `PC local : ${report.local.name} · ${report.local.host}:${report.local.port}`,
    `Réseau local : ${network.linkType || "inconnu"} · ${report.selectedInterface.name} · ${report.selectedInterface.address}/${report.selectedInterface.netmask}${network.ssid ? ` · SSID ${network.ssid}` : ""}`,
    `Profil réseau Windows : ${network.networkCategory || "indisponible"}${network.ipv4Connectivity ? ` · IPv4 ${network.ipv4Connectivity}` : ""}${network.networkProfileError ? ` · lecture ${network.networkProfileError}` : ""}`,
    `Sélection interface : ${selection.mode || "automatic"} · route par défaut ${report.selectedInterface.routeMetric ?? "non détectée"}`,
    `Ports : TCP ${report.local.port} · UDP découverte ${report.local.discoveryPort}`,
    `Découverte : ${report.discovery?.sentCount || 0} annonce(s) envoyée(s) · ${report.discovery?.receivedCount || 0} reçue(s) · dernières réception/envoi : ${report.discovery?.lastReceivedAt || "aucune"} / ${report.discovery?.lastSentAt || "aucun"}`,
    `Transport : ${report.transport.media} · serveurs ICE ${report.transport.iceServers} · Internet requis : non`,
    "",
    "Étapes prioritaires :",
    ...steps.map((step) => `- [${diagnosticStatusLabel(step.status)}] ${step.label} — ${step.evidence}${step.cause ? ` · Cause probable : ${step.cause}` : ""}`),
    "",
    "Interfaces candidates :",
    ...report.interfaces.map((item) => `- ${item.name} · ${item.address}/${item.netmask} · score ${item.score}`),
    "",
    "Participants découverts :",
    ...(report.peers.length ? report.peers.map((peer) => `- ${peer.name} · ${peer.host}:${peer.port} · ${peer.trusted ? "autorisé" : "non autorisé"}`) : ["- aucun"]),
    "",
    "Interprétation : le test de connectivité valide le port TCP de l’agent ; le flux vidéo utilise en plus des candidats UDP WebRTC.",
  ];
  return lines.join("\n");
}

function renderInterfaceSelection(report) {
  if (!interfaceSelectEl) return;
  const selection = report.interfaceSelection || {};
  const selectedValue = selection.mode === "manual" ? report.selectedInterface.address : "auto";
  const options = [{ value: "auto", label: "Automatique (recommandé)" }, ...(report.interfaces || []).filter((candidate) => candidate.selectable !== false).map((candidate) => ({
    value: candidate.address,
    label: `${candidate.name} · ${candidate.address}${candidate.routeMetric !== null ? ` · route par défaut (${candidate.routeMetric})` : ""}`,
  }))];
  interfaceSelectEl.innerHTML = options.map((option) => `<option value="${escapeHtml(option.value)}"${option.value === selectedValue ? " selected" : ""}>${escapeHtml(option.label)}</option>`).join("");
  if (interfaceSelectionStatusEl) {
    interfaceSelectionStatusEl.textContent = selection.mode === "manual"
      ? "Sélection manuelle active."
      : selection.mode === "automatic-fallback"
        ? "L’interface manuelle n’est plus disponible ; retour automatique."
        : "La route IPv4 active est privilégiée automatiquement.";
  }
}

function applyRuntimeDiagnosticEvidence(report) {
  const evidenceNow = Date.now();
  for (const [sessionId, evidence] of webRtcSessionEvidence) {
    const connection = connections.get(sessionId);
    if ((!connection || connection.connectionState === "closed") && evidenceNow - evidence.updatedAt > 5 * 60 * 1000) {
      webRtcSessionEvidence.delete(sessionId);
    }
  }
  const steps = (report.steps || []).map((step) => ({ ...step }));
  const tcpStep = steps.find((step) => step.id === "tcp");
  const webrtcStep = steps.find((step) => step.id === "webrtc");
  const reportPeers = report.peers || [];

  if (tcpStep) {
    const evidence = [...peerTcpEvidence.entries()].map(([peerId, item]) => {
      const peer = reportPeers.find((candidate) => candidate.id === peerId) || peerRecords.get(peerId);
      const connection = item.sessionId ? connections.get(item.sessionId) : null;
      const activeSession = Boolean(connection && connection.connectionState !== "closed");
      const samePeer = !item.peerHost || !peer?.host || (item.peerHost === peer.host && item.peerPort === peer.port);
      const sameInterface = !item.localAddress || item.localAddress === report.selectedInterface?.address;
      if (!samePeer || (!activeSession && (!peer || !sameInterface))) return null;
      return { peerId, peer, item, activeSession };
    }).filter(Boolean).sort((left, right) => Number(right.activeSession) - Number(left.activeSession) || right.item.measuredAt - left.item.measuredAt);
    const selected = evidence[0];
    const pendingPeer = reportPeers.map((peer) => ({ peer, result: connectivityResults.get(peer.id) }))
      .filter((entry) => entry.result?.pending)
      .sort((left, right) => (right.result.startedAt || 0) - (left.result.startedAt || 0))[0];
    const pendingSupersedesSelected = pendingPeer && (!selected || (selected.peerId === pendingPeer.peer.id && pendingPeer.result.startedAt > selected.item.measuredAt));
    if (pendingSupersedesSelected) {
      tcpStep.status = "pending";
      tcpStep.evidence = `Test TCP en cours avec ${pendingPeer.peer.name}`;
      tcpStep.cause = "Le résultat du test ciblé est attendu.";
    } else if (selected) {
      const peerName = selected.peer?.name || peerLabel(selected.peerId);
      tcpStep.status = selected.item.ok ? "ok" : "error";
      tcpStep.evidence = selected.item.ok
        ? `${selected.item.source} avec ${peerName}${selected.item.latencyMs != null ? ` · ${selected.item.latencyMs} ms` : ""}`
        : `Échec ${selected.item.source} avec ${peerName}${selected.item.error ? ` · ${selected.item.error}` : ""}`;
      tcpStep.cause = selected.item.ok ? null : "Vérifier l’accès TCP direct à l’agent de ce pair.";
    } else {
      tcpStep.status = "pending";
      tcpStep.evidence = reportPeers.length ? "Test ciblé disponible sur chaque pair" : "Aucun pair à tester";
      tcpStep.cause = reportPeers.length ? "Lancer le test TCP sur un pair précis ou démarrer une demande de partage." : "La découverte doit réussir avant le test TCP.";
    }
  }

  if (webrtcStep) {
    const sessions = [...webRtcSessionEvidence.entries()].map(([sessionId, item]) => {
      const connection = connections.get(sessionId);
      return { sessionId, item, connection, active: Boolean(connection && connection.connectionState !== "closed") };
    });
    const active = sessions.filter((session) => session.active).sort((left, right) => right.item.updatedAt - left.item.updatedAt);
    const confirmed = active.find((session) => session.item.firstFrameConfirmed && session.connection.connectionState === "connected");
    const recentFailure = sessions.filter((session) => !session.active && ["failed", "timeout"].includes(session.item.phase) && Date.now() - session.item.updatedAt < 5 * 60 * 1000).sort((left, right) => right.item.updatedAt - left.item.updatedAt)[0];
    if (confirmed) {
      const peerName = confirmed.item.peerName || peerLabel(confirmed.item.peerId);
      webrtcStep.status = "ok";
      webrtcStep.evidence = `Première image confirmée avec ${peerName}`;
      webrtcStep.cause = null;
    } else if (active.length) {
      const session = active[0];
      const peerName = session.item.peerName || peerLabel(session.item.peerId);
      if (session.item.phase === "failed" || session.connection.iceConnectionState === "failed" || session.connection.connectionState === "failed") {
        webrtcStep.status = "error";
        webrtcStep.evidence = `Échec WebRTC avec ${peerName} · ICE ${session.connection.iceConnectionState}`;
        webrtcStep.cause = "La connexion média n’a pas pu être établie.";
      } else if (session.item.phase === "timeout" || ["connected", "completed", "disconnected"].includes(session.connection.iceConnectionState) || session.connection.connectionState === "disconnected") {
        webrtcStep.status = "check";
        const received = session.item.bytesReceived != null ? ` · ${session.item.bytesReceived} octet(s) reçu(s)` : "";
        const decoded = session.item.framesDecoded != null ? ` · ${session.item.framesDecoded} image(s) décodée(s)` : "";
        webrtcStep.evidence = `Session avec ${peerName} · ICE ${session.connection.iceConnectionState} · première image non confirmée${received}${decoded}`;
        webrtcStep.cause = "Le transport média est établi ou interrompu, mais aucune première image n’a été confirmée; vérifier la piste et les compteurs vidéo.";
      } else {
        webrtcStep.status = "pending";
        webrtcStep.evidence = `Négociation avec ${peerName} · ICE ${session.connection.iceConnectionState}`;
        webrtcStep.cause = "Attente de la connexion média et de la première image.";
      }
    } else if (recentFailure) {
      const peerName = recentFailure.item.peerName || peerLabel(recentFailure.item.peerId);
      webrtcStep.status = "error";
      webrtcStep.evidence = `Dernière session avec ${peerName} · ${recentFailure.item.failure || recentFailure.item.phase}`;
      webrtcStep.cause = "La dernière tentative n’a pas confirmé la première image; relancer une session pour vérifier.";
    } else {
      webrtcStep.status = "pending";
      webrtcStep.evidence = activeCast ? "Capture locale active · attente d’un spectateur et de sa première image" : "Aucune session WebRTC active";
      webrtcStep.cause = "Un test TCP réussi ne suffit pas à valider le transport vidéo.";
    }
  }

  return { ...report, steps };
}

function renderDiagnosticSummary(report) {
  lastDiagnosticReport = report;
  renderNetworkContext(report);
  if (diagnosticLocalEl) diagnosticLocalEl.textContent = `${report.local.name} · ${report.local.host}:${report.local.port}`;
  const network = report.network || {};
  const selection = report.interfaceSelection || {};
  if (diagnosticInterfaceEl) diagnosticInterfaceEl.textContent = `${report.selectedInterface.name} · ${report.selectedInterface.address}/${report.selectedInterface.netmask} · ${selection.mode || "automatic"}`;
  renderInterfaceSelection(report);
  if (diagnosticNetworkEl) diagnosticNetworkEl.textContent = network.ssid || (network.linkType === "ethernet" ? "Ethernet" : networkReasonLabels[network.reason] || "SSID indisponible");
  if (diagnosticDiscoveryEl) diagnosticDiscoveryEl.textContent = report.discovery?.lastReceivedAt ? `${report.peers.length} pair(s) · UDP reçu` : `${report.peers.length} pair(s) · UDP à vérifier`;
  if (diagnosticPeersEl) diagnosticPeersEl.textContent = report.peers.length ? `${report.peers.length} participant(s)` : "Aucun participant";
  if (diagnosticSummaryEl) {
    const okCount = (report.steps || []).filter((step) => step.status === "ok").length;
    const firstIssue = (report.steps || []).find((step) => step.status !== "ok");
    const validated = `${okCount} contrôle${okCount === 1 ? "" : "s"} validé${okCount === 1 ? "" : "s"} sur ${(report.steps || []).length}`;
    diagnosticSummaryEl.textContent = firstIssue ? `${validated} · ${firstIssue.label} est le point à vérifier` : `${validated} · le réseau local est prêt pour la suite`;
  }
  if (diagnosticStepsEl) {
    const firstIssue = (report.steps || []).find((step) => step.status !== "ok");
    diagnosticStepsEl.innerHTML = (report.steps || []).map((step) => {
      const current = step === firstIssue;
      return `<li class="diagnostic-step ${escapeHtml(step.status)}${current ? " current" : ""}"><div class="diagnostic-step-card"><div class="diagnostic-step-heading"><strong>${escapeHtml(step.label)}</strong><span class="diagnostic-badge">${escapeHtml(diagnosticStatusLabel(step.status))}</span></div>${current ? `<p>${escapeHtml(step.evidence)}</p>${step.cause ? `<small>${escapeHtml(step.cause)}</small>` : ""}<button data-retry-diagnostic>Vérifier à nouveau</button>` : ""}</div></li>`;
    }).join("");
    diagnosticStepsEl.querySelector("[data-retry-diagnostic]")?.addEventListener("click", refreshAllNetwork);
  }
  const known = document.querySelector("#known-participants");
  if (known) known.textContent = `Participants connus : ${report.peers.filter((peer) => !peer.self).length || "aucun"} participant(s)`;
  renderNetworkSituation({ peerCount: report.peers.filter((peer) => !peer.self).length, report });
  updateFlowProgress({ peerCount: report.peers.filter((peer) => !peer.self).length });
}

async function applyInterfaceSelection() {
  if (!interfaceSelectEl || !interfaceApplyEl) return;
  interfaceApplyEl.disabled = true;
  interfaceSelectEl.disabled = true;
  if (interfaceSelectionStatusEl) interfaceSelectionStatusEl.textContent = "Application de l’interface…";
  try {
    const address = interfaceSelectEl.value;
    await api("/api/network-interface", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address }),
    });
    logActivity("network-interface-selection-requested", { address });
    await refreshAllNetwork();
    if (interfaceSelectionStatusEl) interfaceSelectionStatusEl.textContent = address === "auto" ? "Sélection automatique active." : "Sélection manuelle appliquée.";
  } catch (error) {
    if (interfaceSelectionStatusEl) interfaceSelectionStatusEl.textContent = `Impossible de sélectionner cette interface : ${error.message}`;
    setStatus(`Sélection réseau impossible : ${error.message}`, true);
  } finally {
    interfaceApplyEl.disabled = false;
    interfaceSelectEl.disabled = false;
  }
}

async function refreshDiagnostics({ manual = false } = {}) {
  try {
    const report = applyRuntimeDiagnosticEvidence(await api("/api/diagnostics"));
    renderDiagnosticSummary(report);
    debugOutputEl.textContent = formatDiagnostics(report);
    const nextSignature = (report.steps || []).map((step) => `${step.id}:${step.status}:${step.evidence}:${step.cause || ""}`).join("|");
    if (manual || nextSignature !== diagnosticSignature) {
      diagnosticSignature = nextSignature;
      logActivity("network-diagnostics-requested", { interfaceName: report.selectedInterface.name, host: report.selectedInterface.address, peerCount: report.peers.length, manual });
    }
    return report;
  } catch (error) {
    debugOutputEl.textContent = `Diagnostic indisponible : ${error.message}`;
    if (manual) throw error;
    return null;
  }
}

function toggleDebugMode() {
  const opening = !debugDetailsEl.open;
  debugDetailsEl.open = opening;
  debugToggleEl.textContent = opening ? "Masquer les détails réseau" : "Afficher les détails réseau";
  if (opening) {
    refreshDiagnostics({ manual: true });
    debugTimer = setInterval(refreshDiagnostics, 5000);
    logActivity("debug-mode-opened");
  } else {
    clearInterval(debugTimer);
    debugTimer = undefined;
    logActivity("debug-mode-closed");
  }
}

async function refreshAllNetwork() {
  if (refreshInFlight) return;
  refreshInFlight = true;
  const refreshButtons = [refreshNetworkEl, refreshNetworkSharingEl, debugRefreshEl, ...document.querySelectorAll("[data-retry-diagnostic]")].filter(Boolean);
  const refreshLabels = new Map(refreshButtons.map((button) => [button, button.textContent]));
  refreshButtons.forEach((button) => {
    button.disabled = true;
    button.classList.add("refreshing");
    button.textContent = "Actualisation…";
    button.setAttribute("aria-busy", "true");
  });
  const showRefreshStatus = (message) => document.querySelectorAll(".refresh-status").forEach((el) => { el.textContent = message; });
  showRefreshStatus("Actualisation globale en cours…");
  try {
    const [report] = await Promise.all([refreshDiagnostics({ manual: true }), refreshPeers()]);
    showRefreshStatus(report ? `Actualisation globale terminée à ${new Date().toLocaleTimeString()}.` : "Diagnostic indisponible.");
    if (report) setStatus("Réseau et découverte actualisés.");
  } catch (error) {
    showRefreshStatus(`Actualisation impossible : ${error.message}`);
    setStatus(`Actualisation impossible : ${error.message}`, true);
  } finally {
    refreshInFlight = false;
    refreshButtons.forEach((button) => {
      button.disabled = false;
      button.classList.remove("refreshing");
      button.textContent = refreshLabels.get(button);
      button.removeAttribute("aria-busy");
    });
  }
}

async function testConnectivity(peerId, { automatic = false, refreshBefore = true } = {}) {
  const initialPeer = peerRecords.get(peerId) || lastDiagnosticReport?.peers?.find((peer) => peer.id === peerId);
  const targetContext = { peerHost: initialPeer?.host || null, peerPort: initialPeer?.port ?? null, localAddress: lastDiagnosticReport?.selectedInterface?.address || identity?.host || null };
  connectivityResults.set(peerId, { pending: true, startedAt: Date.now(), source: automatic ? "automatic" : "manual", ...targetContext });
  scheduleDiagnosticsRefresh();
  if (refreshBefore) await refreshPeers({ autoTestNew: false });
  try {
    const response = await api("/api/connectivity-test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ peerId }),
    });
    connectivityResults.set(peerId, response.ok
      ? { ok: true, message: `Connectivité OK · ${response.latencyMs} ms`, latencyMs: response.latencyMs, source: automatic ? "automatic" : "manual", measuredAt: Date.now(), ...targetContext }
      : { ok: false, message: `Échec${response.latencyMs != null ? ` · ${response.latencyMs} ms` : ""} : ${response.error}`, latencyMs: response.latencyMs ?? null, source: automatic ? "automatic" : "manual", measuredAt: Date.now(), ...targetContext });
    recordPeerTcpEvidence(peerId, { ok: response.ok, source: `Test TCP ${automatic ? "automatique" : "manuel"}`, latencyMs: response.latencyMs ?? null, error: response.error || null });
    logActivity("connectivity-test-requested", { peerId, ok: response.ok, latencyMs: response.latencyMs ?? null, automatic });
    await refreshPeers({ autoTestNew: false });
    if (!automatic) setStatus(response.ok ? `Connectivité avec ${peerLabel(peerId)} confirmée.` : `Connectivité avec ${peerLabel(peerId)} impossible.`, !response.ok);
  } catch (error) {
    connectivityResults.set(peerId, { ok: false, message: `Test impossible : ${error.message}`, source: automatic ? "automatic" : "manual", measuredAt: Date.now(), ...targetContext });
    recordPeerTcpEvidence(peerId, { ok: false, source: `Test TCP ${automatic ? "automatique" : "manuel"}`, error: error.message });
    await refreshPeers({ autoTestNew: false });
    if (!automatic) setStatus(`Test de connectivité impossible : ${error.message}`, true);
  }
}

async function setPeerTrust(peerId, action) {
  try {
    const result = await api("/api/peer-trust", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ peerId, action }),
    });
    logActivity(action === "revoke" ? "peer-revoked" : "peer-authorized", { peerId });
    await refreshPeers();
    scheduleDiagnosticsRefresh();
    setStatus(action === "revoke" ? "Autorisation révoquée." : "Participant autorisé. Répétez l’action sur l’autre PC pour établir le jumelage.");
    return result;
  } catch (error) {
    setStatus(`Autorisation impossible : ${error.message}`, true);
  }
}

function isReceivingFrom(peerId) {
  return Boolean(document.querySelector(`[data-stream][data-peer-id="${CSS.escape(peerId)}"]`));
}

function setSessionState(sessionId, message, error = false) {
  for (const state of document.querySelectorAll(`[data-session-state="${CSS.escape(sessionId)}"]`)) {
    state.textContent = message;
    state.classList.toggle("error", error);
  }
}

function setQualityState(sessionId, message, warning = false) {
  for (const quality of document.querySelectorAll(`[data-session-quality="${CSS.escape(sessionId)}"]`)) {
    quality.textContent = message;
    quality.classList.toggle("warning", warning);
  }
}

function formatBitrate(bitsPerSecond) {
  if (!Number.isFinite(bitsPerSecond) || bitsPerSecond <= 0) return "débit en attente";
  if (bitsPerSecond >= 1_000_000) return `${(bitsPerSecond / 1_000_000).toFixed(1)} Mb/s`;
  return `${Math.round(bitsPerSecond / 1_000)} kb/s`;
}

function startQualityMonitor(sessionId, connection) {
  if (!connection) return;
  let previous;
  let stopped = false;
  let lastLoggedAt = 0;
  let noInboundSince = Date.now();
  let missingInboundReported = false;
  let noBytesSince;
  let stalledVideoReported = false;

  const poll = async () => {
    if (stopped) return;
    try {
      const report = await connection.getStats();
      let inbound;
      const candidatePairs = [];
      report.forEach((stat) => {
        if (stat.type === "inbound-rtp" && (stat.kind === "video" || stat.mediaType === "video")) inbound = stat;
        if (stat.type === "candidate-pair" && (stat.selected || stat.nominated || stat.state === "succeeded")) candidatePairs.push(stat);
      });

      if (!inbound) {
        const waitingMs = Date.now() - noInboundSince;
        const noInboundMessage = ["failed", "disconnected"].includes(connection.iceConnectionState)
          ? `Transport WebRTC non établi (ICE ${connection.iceConnectionState}) · vérifier UDP et les règles réseau.`
          : connection.iceConnectionState === "connected" || connection.iceConnectionState === "completed"
            ? "Transport WebRTC connecté, aucune piste vidéo mesurable · vérifier l’émission."
            : `Mesure en attente (ICE ${connection.iceConnectionState})…`;
        setQualityState(sessionId, waitingMs > 6000 ? noInboundMessage : "Qualité réseau : mesure en cours…", waitingMs > 6000);
        if (waitingMs > 6000 && !missingInboundReported) {
          missingInboundReported = true;
          const receivers = connection.getReceivers().map((receiver) => receiver.track).filter(Boolean).map((track) => `${track.kind}:${track.readyState}:${track.muted ? "muted" : "live"}`).join(",") || "aucun récepteur vidéo";
          logActivity("video-inbound-stats-missing", { role: "receiver", sessionId, connectionState: connection.connectionState, iceConnectionState: connection.iceConnectionState, waitingMs, receivers, ...summarizeIceTransport(report) });
        }
      } else {
        noInboundSince = Date.now();
        const videoBytes = inbound.bytesReceived || 0;
        if (videoBytes > 0) { noBytesSince = undefined; stalledVideoReported = false; }
        else {
          noBytesSince ??= Date.now();
          if (!stalledVideoReported && Date.now() - noBytesSince > 6000) {
            stalledVideoReported = true;
            logActivity("video-inbound-stalled", { role: "receiver", sessionId, connectionState: connection.connectionState, iceConnectionState: connection.iceConnectionState, bytesReceived: videoBytes, packetsReceived: inbound.packetsReceived || 0, framesReceived: inbound.framesReceived ?? null, framesDecoded: inbound.framesDecoded ?? null, ...summarizeIceTransport(report) });
            setQualityState(sessionId, "Canal vidéo établi sans données entrantes : vérifier le réseau UDP et l’émetteur.", true);
          }
        }
        const now = Date.now();
        const elapsedSeconds = previous ? Math.max((now - previous.time) / 1000, 0.001) : 0;
        const bytesDelta = previous ? Math.max((inbound.bytesReceived || 0) - previous.bytesReceived, 0) : 0;
        const lostDelta = previous ? Math.max((inbound.packetsLost || 0) - previous.packetsLost, 0) : 0;
        const receivedDelta = previous ? Math.max((inbound.packetsReceived || 0) - previous.packetsReceived, 0) : 0;
        const packetTotal = lostDelta + receivedDelta;
        const loss = packetTotal > 0 ? `${((lostDelta / packetTotal) * 100).toFixed(1)} %` : "en attente";
        const selectedPair = candidatePairs.find((pair) => pair.selected) || candidatePairs.find((pair) => pair.nominated) || candidatePairs[0];
        const rtt = selectedPair?.currentRoundTripTime != null ? `${Math.round(selectedPair.currentRoundTripTime * 1000)} ms` : "en attente";
        const bitrate = elapsedSeconds > 0 ? formatBitrate((bytesDelta * 8) / elapsedSeconds) : "débit en attente";
        const size = inbound.frameWidth && inbound.frameHeight ? ` · ${inbound.frameWidth}×${inbound.frameHeight}` : "";
        const dropped = inbound.framesDropped != null ? ` · images perdues ${inbound.framesDropped}` : "";
        const warning = packetTotal >= 20 && (lostDelta / packetTotal) >= 0.05;
        setQualityState(sessionId, `Qualité réseau : RTT ${rtt} · débit entrant ${bitrate} · pertes ${loss}${size}${dropped}`, warning);
        if (now - lastLoggedAt >= 10000) {
          logActivity("connection-quality", {
            role: "receiver",
            sessionId,
            connectionState: connection.connectionState,
            iceConnectionState: connection.iceConnectionState,
            rttMs: selectedPair?.currentRoundTripTime != null ? Math.round(selectedPair.currentRoundTripTime * 1000) : null,
            bitrateBitsPerSecond: elapsedSeconds > 0 ? Math.round((bytesDelta * 8) / elapsedSeconds) : null,
            lossPercent: packetTotal > 0 ? Number(((lostDelta / packetTotal) * 100).toFixed(2)) : null,
            width: inbound.frameWidth || null,
            height: inbound.frameHeight || null,
            framesDropped: inbound.framesDropped ?? null,
            framesReceived: inbound.framesReceived ?? null,
            framesDecoded: inbound.framesDecoded ?? null,
            packetsReceived: inbound.packetsReceived ?? null,
            bytesReceived: inbound.bytesReceived ?? null,
            localCandidateType: selectedPair?.localCandidateId ? report.get(selectedPair.localCandidateId)?.candidateType || null : null,
            remoteCandidateType: selectedPair?.remoteCandidateId ? report.get(selectedPair.remoteCandidateId)?.candidateType || null : null,
            candidateProtocol: selectedPair?.protocol || null,
          });
          lastLoggedAt = now;
        }
        previous = { time: now, bytesReceived: inbound.bytesReceived || 0, packetsLost: inbound.packetsLost || 0, packetsReceived: inbound.packetsReceived || 0 };
      }
    } catch {
      setQualityState(sessionId, "Qualité réseau : mesures indisponibles.", true);
    }
    if (!stopped) qualityMonitors.set(sessionId, setTimeout(poll, 2000));
  };

  qualityMonitors.set(sessionId, setTimeout(poll, 500));
}

function stopQualityMonitor(sessionId) {
  const timer = qualityMonitors.get(sessionId);
  if (timer) clearTimeout(timer);
  qualityMonitors.delete(sessionId);
}

function startOutboundMonitor(sessionId, connection) {
  const startedAt = Date.now();
  let previousBytes = null;
  let previousFrames = null;
  let lastProgressAt = startedAt;
  let missingStatsReported = false;
  let stalledReported = false;
  let hasLoggedProgress = false;

  const poll = async () => {
    if (connections.get(sessionId) !== connection || connection.connectionState === "closed") {
      stopOutboundMonitor(sessionId);
      return;
    }
    try {
      const report = await connection.getStats();
      let outbound;
      report.forEach((stat) => {
        if (stat.type === "outbound-rtp" && !stat.isRemote && (stat.kind === "video" || stat.mediaType === "video")) outbound = stat;
      });
      const waitingMs = Date.now() - startedAt;
      const senderTracks = connection.getSenders().map((sender) => sender.track).filter(Boolean);
      const tracks = senderTracks.map((track) => `${track.kind}:${track.readyState}:${track.enabled ? "enabled" : "disabled"}:${track.muted ? "muted" : "live"}`).join(",") || "aucune piste locale";
      if (!outbound) {
        if (!missingStatsReported && waitingMs >= 8000) {
          missingStatsReported = true;
          logActivity("video-outbound-stats-missing", { role: "emitter", sessionId, connectionState: connection.connectionState, iceConnectionState: connection.iceConnectionState, signalingState: connection.signalingState, waitingMs, tracks, ...summarizeIceTransport(report) });
        }
      } else {
        const bytesSent = outbound.bytesSent || 0;
        const framesEncoded = outbound.framesEncoded ?? outbound.framesSent ?? 0;
        const progressed = previousBytes === null
          ? bytesSent > 0 || framesEncoded > 0
          : bytesSent > previousBytes || framesEncoded > previousFrames;
        const details = {
          role: "emitter",
          sessionId,
          connectionState: connection.connectionState,
          iceConnectionState: connection.iceConnectionState,
          signalingState: connection.signalingState,
          bytesSent,
          packetsSent: outbound.packetsSent ?? null,
          framesEncoded,
          frameWidth: outbound.frameWidth ?? null,
          frameHeight: outbound.frameHeight ?? null,
          framesPerSecond: outbound.framesPerSecond ?? null,
          tracks,
          ...summarizeIceTransport(report),
        };
        if (progressed) {
          if (!hasLoggedProgress || stalledReported) logActivity("video-outbound-progress", details);
          hasLoggedProgress = true;
          stalledReported = false;
          lastProgressAt = Date.now();
        } else if (!stalledReported && Date.now() - lastProgressAt >= 8000) {
          stalledReported = true;
          logActivity("video-outbound-stalled", { ...details, waitingMs: Date.now() - lastProgressAt });
        }
        previousBytes = bytesSent;
        previousFrames = framesEncoded;
      }
    } catch (error) {
      if (!missingStatsReported && Date.now() - startedAt >= 8000) {
        missingStatsReported = true;
        logActivity("video-outbound-stats-failed", { role: "emitter", sessionId, connectionState: connection.connectionState, iceConnectionState: connection.iceConnectionState, message: error.message || "getStats failed" });
      }
    }
    if (connections.get(sessionId) === connection && connection.connectionState !== "closed") outboundMonitors.set(sessionId, setTimeout(poll, 2500));
  };

  outboundMonitors.set(sessionId, setTimeout(poll, 1000));
}

function stopOutboundMonitor(sessionId) {
  const timer = outboundMonitors.get(sessionId);
  if (timer) clearTimeout(timer);
  outboundMonitors.delete(sessionId);
}

function stopReceivedStream(sessionId, reason = "user", notifyPeer = true) {
  const wrapper = document.querySelector(`[data-stream="${CSS.escape(sessionId)}"]`);
  const peerId = wrapper?.dataset.peerId || viewerSessions.get(sessionId)?.peerId;
  if (notifyPeer && peerId) signal(peerId, sessionId, "share-stopped", { reason }).catch(() => {});
  logActivity("share-stopped", { role: "receiver", sessionId, peerId, reason });
  const retrying = reason === "automatic-retry";
  const retryTimer = viewerRetryTimers.get(sessionId);
  if (retryTimer) clearTimeout(retryTimer);
  viewerRetryTimers.delete(sessionId);
  stopQualityMonitor(sessionId);
  localCandidateFlushers.delete(sessionId);
  connections.get(sessionId)?.close();
  connections.delete(sessionId);
  clearWebRtcSessionEvidence(sessionId, { preserveFailure: reason === "connection-ended" });
  requests.delete(sessionId);
  pendingCandidates.delete(sessionId);
  if (!retrying) {
    viewerSessions.delete(sessionId);
    if (pendingViewerRequests.get(peerId) === sessionId) pendingViewerRequests.delete(peerId);
  }
  wrapper?.remove();
  updateStreamsVisibility();
  updateRole();
  setFlowView(currentFlowView);
}

function addStream(peerId, sessionId, stream) {
  streamsSection.classList.remove("hidden");
  const wrapper = document.createElement("div");
  wrapper.className = "stream";
  wrapper.dataset.stream = sessionId;
  wrapper.dataset.peerId = peerId;
  wrapper.innerHTML = `<h1>${escapeHtml(peerRecords.get(peerId)?.castSource || `Flux de ${peerLabel(peerId)}`)}</h1><div class="stream-state" data-session-state="${escapeHtml(sessionId)}">Connexion établie — attente de la première image…</div><div class="stream-player"><video autoplay muted playsinline></video><div class="video-actions"><button type="button" class="outline" data-pause>Pause</button><span class="quality" data-session-quality="${escapeHtml(sessionId)}">Mesure en cours…</span><button type="button" class="outline" data-fullscreen>Plein écran</button><button class="danger">Arrêter</button></div></div>`;
  const video = wrapper.querySelector("video");
  let receiverConfirmed = false;
  let firstFrameRendered = false;
  let userPaused = false;
  const pauseButton = wrapper.querySelector("[data-pause]");
  video.muted = true;
  const videoTracks = stream.getVideoTracks();
  logActivity("remote-video-stream-attached", { role: "receiver", sessionId, peerId, trackCount: videoTracks.length, tracks: videoTracks.map((track) => `${track.kind}:${track.readyState}:${track.muted ? "muted" : "live"}`).join(",") });
  for (const track of videoTracks) {
    for (const eventName of ["mute", "unmute", "ended"]) track.addEventListener(eventName, () => logActivity("remote-video-track-state", { role: "receiver", sessionId, peerId, kind: track.kind, trackId: track.id, state: track.readyState, muted: track.muted, change: eventName }), { once: eventName === "ended" });
  }
  video.onloadedmetadata = () => {
    setSessionState(sessionId, `Piste vidéo reçue (${video.videoWidth}×${video.videoHeight}) — attente de la première image…`);
    logActivity("remote-video-metadata", { role: "receiver", sessionId, peerId, width: video.videoWidth, height: video.videoHeight, readyState: video.readyState, networkState: video.networkState });
  };
  const confirmRenderedFrame = (metadata = {}) => {
    if (firstFrameRendered) return;
    firstFrameRendered = true;
    const viewerSession = viewerSessions.get(sessionId);
    if (viewerSession) {
      viewerSession.firstFrameConfirmed = true;
      viewerSession.awaitingRetryOffer = false;
    }
    const retryTimer = viewerRetryTimers.get(sessionId);
    if (retryTimer) clearTimeout(retryTimer);
    viewerRetryTimers.delete(sessionId);
    recordWebRtcSessionEvidence(sessionId, { phase: "first-frame", firstFrameConfirmed: true, frameWidth: video.videoWidth, frameHeight: video.videoHeight });
    setSessionState(sessionId, `Image décodée (${video.videoWidth}×${video.videoHeight}) — ${peerLabel(peerId)} confirme la lecture.`);
    logActivity("first-frame-rendered", { role: "receiver", sessionId, peerId, width: video.videoWidth, height: video.videoHeight, mediaTime: metadata.mediaTime ?? null, presentedFrames: metadata.presentedFrames ?? null });
    if (!receiverConfirmed) {
      receiverConfirmed = true;
      signal(peerId, sessionId, "stream-started", { startedAt: Date.now() }).catch((error) => setStatus(error.message, true));
    }
  };
  video.onplaying = () => {
    pauseButton.disabled = false;
    pauseButton.textContent = "Pause";
    if (userPaused) {
      userPaused = false;
      logActivity("stream-playback-resumed", { role: "receiver", sessionId, peerId, readyState: video.readyState });
    }
    if (!firstFrameRendered) {
      setSessionState(sessionId, "Lecture démarrée, en attente d’une image décodée.");
      if (video.requestVideoFrameCallback) video.requestVideoFrameCallback((_now, metadata) => confirmRenderedFrame(metadata));
      else confirmRenderedFrame({ fallback: "playing-event" });
    }
  };
  video.onpause = () => { if (!video.ended) pauseButton.textContent = "Reprendre"; };
  video.onerror = () => {
    setSessionState(sessionId, "Erreur de lecture du flux vidéo.", true);
    logActivity("video-playback-error", { role: "receiver", sessionId, peerId, code: video.error?.code || null, message: video.error?.message || null, readyState: video.readyState, networkState: video.networkState });
  };
  video.srcObject = stream;
  video.play().catch((error) => {
    setSessionState(sessionId, `Lecture vidéo bloquée : ${error.message}`, true);
    logActivity("video-playback-start-failed", { role: "receiver", sessionId, peerId, errorName: error.name || null, message: error.message || "play failed", readyState: video.readyState, networkState: video.networkState });
  });
  video.ondblclick = () => toggleFullscreen(video, wrapper);
  pauseButton.onclick = async () => {
    if (video.paused) {
      logActivity("stream-playback-resume-requested", { role: "receiver", sessionId, peerId, readyState: video.readyState, networkState: video.networkState });
      pauseButton.disabled = true;
      pauseButton.textContent = "Reprise…";
      userPaused = true;
      setSessionState(sessionId, "Reprise demandée — attente de la vidéo.");
      try {
        await video.play();
        if (!video.paused) pauseButton.textContent = "Pause";
      } catch (error) {
        pauseButton.textContent = "Reprendre";
        setSessionState(sessionId, `Reprise impossible : ${error.message || "lecture refusée"}`, true);
        logActivity("stream-playback-resume-failed", { role: "receiver", sessionId, peerId, errorName: error.name || null, message: error.message || "lecture refusée", readyState: video.readyState, networkState: video.networkState });
      } finally { pauseButton.disabled = false; }
    } else {
      userPaused = true;
      video.pause();
      pauseButton.textContent = "Reprendre";
      setSessionState(sessionId, "Lecture en pause — la réception continue.");
      logActivity("stream-playback-paused", { role: "receiver", sessionId, peerId });
    }
  };
  wrapper.querySelector("[data-fullscreen]").onclick = () => toggleFullscreen(video, wrapper);
  startQualityMonitor(sessionId, connections.get(sessionId));
  wrapper.querySelector("button.danger").onclick = () => stopReceivedStream(sessionId);
  streamsEl.append(wrapper);
  updateStreamsVisibility();
  updateRole();
  updateFlowProgress({ peerCount: peerRecords.size });
  if (!flowViewTouched) currentFlowView = "sharing";
  setFlowView(currentFlowView);
}

function addLocalShare(peerId, sessionId, stream, connection, { stopTracks = true, viewer = false } = {}) {
  const wrapper = document.createElement("div");
  wrapper.className = "stream";
  wrapper.dataset.localStream = sessionId;
  wrapper.dataset.peerId = peerId;
  const sourceDescription = activeCast?.sourceDescription || describeCaptureSource(stream);
  const title = viewer ? `Spectateur connecté : ${peerLabel(peerId)}` : `Partage actif vers ${peerLabel(peerId)}`;
  wrapper.innerHTML = `<span><span class="role-badge emitter">↑ ÉMETTEUR · CAST</span><strong>${escapeHtml(title)}</strong><div class="share-source">Source partagée : ${escapeHtml(sourceDescription)}</div><div class="stream-state" data-session-state="${escapeHtml(sessionId)}">Connexion en cours — attente de l’acceptation.</div></span><button class="danger">Révoquer</button>`;
  wrapper.querySelector("button").onclick = () => stopLocalShare(sessionId);
  streamsEl.append(wrapper);
  localShares.set(sessionId, { stream, connection, peerId, stopTracks, viewer });
  if (viewer) activeCast?.viewers.set(sessionId, { peerId, sessionId });
  renderCastOverview();
}

function stopLocalShare(sessionId, reason = "user", notifyPeer = true) {
  const share = localShares.get(sessionId);
  if (!share || stoppingShares.has(sessionId)) return;
  const approval = approvedCastSessions.get(sessionId);
  const preserveApproval = reason === "connection-ended" && share.viewer && approval && !approval.retryUsed;
  stoppingShares.add(sessionId);
  stopOutboundMonitor(sessionId);
  if (notifyPeer) signal(share.peerId, sessionId, "share-stopped", { reason }).catch(() => {});
  localCandidateFlushers.delete(sessionId);
  logActivity(share.viewer ? "viewer-session-stopped" : "share-stopped", { role: "emitter", sessionId, peerId: share.peerId, reason });
  clearWebRtcSessionEvidence(sessionId, { preserveFailure: reason === "connection-ended" });
  if (share.stopTracks) share.stream.getTracks().forEach((track) => track.stop());
  share.connection.close();
  localShares.delete(sessionId);
  activeCast?.viewers.delete(sessionId);
  if (!preserveApproval) approvedCastSessions.delete(sessionId);
  document.querySelector(`[data-local-stream="${CSS.escape(sessionId)}"]`)?.remove();
  renderCastOverview();
  refreshPeers();
  stoppingShares.delete(sessionId);
}

function clearViewerRetryTimer(sessionId) {
  const timer = viewerRetryTimers.get(sessionId);
  if (timer) clearTimeout(timer);
  viewerRetryTimers.delete(sessionId);
}

async function retryViewerSession(sessionId, peerId, connection, source = "first-frame-timeout") {
  const viewerSession = viewerSessions.get(sessionId);
  if (!viewerSession || viewerSession.peerId !== peerId || viewerSession.autoAccepted !== true || viewerSession.retryAttempted || viewerSession.attempt >= 2) return false;
  if (connections.get(sessionId) !== connection) return false;
  viewerSession.retryAttempted = true;
  viewerSession.attempt = 2;
  viewerSession.awaitingRetryOffer = true;
  pendingViewerRequests.set(peerId, sessionId);
  clearViewerRetryTimer(sessionId);
  let stats;
  try { stats = await connection.getStats(); } catch { stats = null; }
  let inbound;
  stats?.forEach?.((stat) => { if (stat.type === "inbound-rtp" && (stat.kind === "video" || stat.mediaType === "video")) inbound = stat; });
  const iceState = connection.iceConnectionState || "unknown";
  const tracks = connection.getReceivers().map((receiver) => receiver.track).filter(Boolean).map((track) => `${track.kind}:${track.readyState}:${track.muted ? "muted" : "live"}`).join(",") || "aucun récepteur vidéo";
  logActivity("video-first-frame-timeout", { role: "receiver", sessionId, peerId, source, attempt: viewerSession.attempt - 1, connectionState: connection.connectionState, iceConnectionState: iceState, bytesReceived: inbound?.bytesReceived ?? null, packetsReceived: inbound?.packetsReceived ?? null, framesReceived: inbound?.framesReceived ?? null, framesDecoded: inbound?.framesDecoded ?? null, tracks, ...summarizeIceTransport(stats) });
  stopReceivedStream(sessionId, "automatic-retry", false);
  recordWebRtcSessionEvidence(sessionId, { phase: "timeout", firstFrameConfirmed: false, failure: "Délai dépassé sans première image ; nouvelle tentative automatique", bytesReceived: inbound?.bytesReceived ?? null, framesDecoded: inbound?.framesDecoded ?? null, attempt: viewerSession.attempt });
  setStatus(`Aucune première image. Nouvelle tentative automatique avec ${peerLabel(peerId)}…`);
  try {
    await signal(peerId, sessionId, "stream-retry-request", { attempt: viewerSession.attempt, requestedAt: Date.now(), reason: "no-first-frame", originalSessionId: sessionId }, { purpose: "cast-viewer-retry" });
    logActivity("viewer-retry-requested", { role: "receiver", sessionId, peerId, attempt: viewerSession.attempt });
    await refreshPeers();
    return true;
  } catch (error) {
    viewerSession.awaitingRetryOffer = false;
    if (pendingViewerRequests.get(peerId) === sessionId) pendingViewerRequests.delete(peerId);
    logActivity("viewer-retry-failed", { role: "receiver", sessionId, peerId, attempt: viewerSession.attempt, message: error.message || "Nouvelle tentative impossible" });
    setSessionState(sessionId, `Nouvelle tentative impossible : ${error.message || "signalisation indisponible"}`, true);
    setStatus(`Le partage avec ${peerLabel(peerId)} n’a pas pu être relancé.`, true);
    return false;
  }
}

async function handleViewerFirstFrameTimeout(sessionId, peerId, connection, source) {
  const viewerSession = viewerSessions.get(sessionId);
  if (!viewerSession || viewerSession.autoAccepted !== true || connections.get(sessionId) !== connection || viewerSession.firstFrameConfirmed) return;
  const retried = await retryViewerSession(sessionId, peerId, connection, source);
  if (retried || connections.get(sessionId) !== connection) return;
  const message = ["failed", "disconnected"].includes(connection.iceConnectionState)
    ? `Aucune image reçue : transport WebRTC ${connection.iceConnectionState}. Le réseau peut filtrer UDP.`
    : connection.connectionState === "connected"
      ? "WebRTC est connecté, mais aucune donnée vidéo n’arrive. Vérifiez l’émission sur l’autre PC."
      : "Aucune première image après la nouvelle tentative. Vérifiez l’état ICE, les candidats UDP et l’émission sur l’autre PC.";
  setSessionState(sessionId, message, true);
  logActivity("video-first-frame-retry-exhausted", { role: "receiver", sessionId, peerId, attempt: viewerSession.attempt, connectionState: connection.connectionState, iceConnectionState: connection.iceConnectionState });
  recordWebRtcSessionEvidence(sessionId, { phase: "timeout", firstFrameConfirmed: false, failure: "Délai dépassé après la nouvelle tentative" });
}

function scheduleViewerFirstFrameTimeout(sessionId, peerId, connection) {
  clearViewerRetryTimer(sessionId);
  viewerRetryTimers.set(sessionId, setTimeout(() => {
    viewerRetryTimers.delete(sessionId);
    handleViewerFirstFrameTimeout(sessionId, peerId, connection, "first-frame-timeout").catch((error) => logActivity("viewer-retry-handler-failed", { role: "receiver", sessionId, peerId, message: error.message || "Gestion de la nouvelle tentative échouée" }));
  }, FIRST_FRAME_TIMEOUT_MS));
}

function makeConnection(peerId, sessionId, role = "unknown") {
  const connection = new RTCPeerConnection({ iceServers: [] });
  connections.set(sessionId, connection);
  const knownPeer = peerRecords.get(peerId) || lastDiagnosticReport?.peers?.find((peer) => peer.id === peerId);
  webRtcSessionEvidence.set(sessionId, { peerId, peerName: knownPeer?.name || peerLabel(peerId), role, phase: "negotiating", firstFrameConfirmed: false, updatedAt: Date.now() });
  scheduleDiagnosticsRefresh();
  if (!pendingCandidates.has(sessionId)) pendingCandidates.set(sessionId, []);
  const queuedLocalCandidates = [];
  let localCandidatesReady = false;
  const sendCandidate = (payload) => signal(peerId, sessionId, "candidate", payload).catch((error) => {
    logActivity("ice-candidate-send-failed", { role, sessionId, peerId, ...summarizeIceCandidate(payload), message: error.message || "signalisation candidate échouée" });
    scheduleDiagnosticsRefresh();
  });
  const flushLocalCandidates = () => {
    localCandidatesReady = true;
    queuedLocalCandidates.splice(0).forEach(sendCandidate);
  };
  localCandidateFlushers.set(sessionId, flushLocalCandidates);
  let candidateCount = 0;
  connection.onicecandidate = ({ candidate }) => {
    if (candidate) {
      candidateCount += 1;
      const payload = candidate.toJSON();
      if (localCandidatesReady) sendCandidate(payload);
      else queuedLocalCandidates.push(payload);
      logActivity("ice-candidate-generated", { role, sessionId, peerId, candidateCount, pendingLocalCount: queuedLocalCandidates.length, ...summarizeIceCandidate(candidate) });
    } else {
      logActivity("ice-gathering-complete", { role, sessionId, peerId, candidateCount });
    }
  };
  connection.onicegatheringstatechange = () => logActivity("ice-gathering-state-changed", { role, sessionId, peerId, state: connection.iceGatheringState, candidateCount });
  connection.oniceconnectionstatechange = () => {
    logActivity("ice-state-changed", { role, sessionId, peerId, state: connection.iceConnectionState });
    const previousEvidence = webRtcSessionEvidence.get(sessionId);
    recordWebRtcSessionEvidence(sessionId, {
      phase: connection.iceConnectionState === "failed" ? "failed" : ["connected", "completed"].includes(connection.iceConnectionState) ? "ice-connected" : connection.iceConnectionState === "disconnected" ? "disconnected" : previousEvidence?.phase === "timeout" ? "timeout" : "negotiating",
      failure: connection.iceConnectionState === "failed" ? "ICE échoué" : previousEvidence?.failure || null,
    });
    if (["connected", "completed", "failed", "disconnected"].includes(connection.iceConnectionState)) {
      connection.getStats().then((stats) => logActivity("ice-transport-summary", {
        role,
        sessionId,
        peerId,
        iceConnectionState: connection.iceConnectionState,
        connectionState: connection.connectionState,
        signalingState: connection.signalingState,
        ...summarizeIceTransport(stats),
      })).catch((error) => logActivity("ice-transport-stats-failed", { role, sessionId, peerId, message: error.message || "getStats failed" }));
    }
    if (connection.iceConnectionState === "failed") {
      setSessionState(sessionId, "Échec ICE : le navigateur ne peut pas ouvrir le canal vidéo.", true);
      setQualityState(sessionId, "Qualité réseau : connexion ICE échouée.", true);
    }
  };
  connection.onicecandidateerror = ({ errorText, errorCode, url, address, port }) => {
    setStatus(`Erreur ICE : ${errorText || "candidat réseau indisponible"}`, true);
    logActivity("ice-candidate-error", { role, sessionId, peerId, errorCode: errorCode ?? null, url: url || null, address: address || null, port: port ?? null, message: errorText || "candidat réseau indisponible" });
  };
  connection.onconnectionstatechange = () => {
    const stateMessages = {
      connected: "Connexion établie — attente de la confirmation de l’image.",
      connecting: "Connexion WebRTC en cours…",
      disconnected: "Connexion interrompue.",
      failed: "Connexion échouée.",
      closed: "Session fermée.",
    };
    setSessionState(sessionId, stateMessages[connection.connectionState] || connection.connectionState, connection.connectionState === "failed");
    logActivity("connection-state-changed", { role, sessionId, peerId, state: connection.connectionState });
    const previousEvidence = webRtcSessionEvidence.get(sessionId);
    const preserveFailure = connection.connectionState === "closed" && ["failed", "timeout"].includes(previousEvidence?.phase);
    recordWebRtcSessionEvidence(sessionId, {
      phase: connection.connectionState === "failed" ? "failed" : preserveFailure ? previousEvidence.phase : connection.connectionState === "connected" ? (previousEvidence?.firstFrameConfirmed ? "first-frame" : "connected") : connection.connectionState,
      failure: connection.connectionState === "failed" ? "Connexion WebRTC échouée" : previousEvidence?.failure || null,
    });
    if (["failed", "closed"].includes(connection.connectionState)) {
      setQualityState(sessionId, "Qualité réseau : session terminée.", true);
      stopQualityMonitor(sessionId);
      if (connection.connectionState === "closed") stopOutboundMonitor(sessionId);
      if (role === "emitter" && localShares.has(sessionId)) stopLocalShare(sessionId, "connection-ended", false);
    }
    const retryPending = role === "receiver" && viewerSessions.get(sessionId)?.awaitingRetryOffer;
    if (["failed", "closed", "disconnected"].includes(connection.connectionState) && !retryPending) setStatus(`Session avec ${peerLabel(peerId)} : ${connection.connectionState}`, connection.connectionState === "failed");
  };
  connection.ontrack = ({ streams, track }) => {
    logActivity("remote-video-track-received", { role, sessionId, peerId, kind: track?.kind || null, trackId: track?.id || null, readyState: track?.readyState || null, muted: track?.muted ?? null, streamCount: streams?.length || 0 });
    recordWebRtcSessionEvidence(sessionId, { remoteTrackReceived: true });
    const remoteStream = streams?.[0] || (track ? new MediaStream([track]) : null);
    if (remoteStream && !document.querySelector(`[data-stream="${CSS.escape(sessionId)}"]`)) addStream(peerId, sessionId, remoteStream);
  };
  return connection;
}

async function requestStream(peerId) {
  setFlowView("sharing", true);
  const sessionId = crypto.randomUUID();
  const peer = peerRecords.get(peerId);
  const compatibility = peerCompatibility(peer);
  if (!compatibility.usable) {
    setStatus(`${peerLabel(peerId)} est incompatible avec cette version d’Écran-Kongoss.`, true);
    return;
  }
  if (!peer?.casting) {
    setStatus(`${peerLabel(peerId)} n’annonce pas de diffusion actuellement.`, true);
    return;
  }
  if (pendingViewerRequests.has(peerId) || isReceivingFrom(peerId)) {
    setStatus(`Une consultation est déjà en cours ou en attente avec ${peerLabel(peerId)}.`);
    return;
  }
  const requestedAt = Date.now();
  viewerSessions.set(sessionId, { peerId, requestedAt, attempt: 1, retryAttempted: false, autoAccepted: false, firstFrameConfirmed: false, awaitingRetryOffer: false });
  pendingViewerRequests.set(peerId, sessionId);
  refreshPeers();
  logActivity("stream-requested", { role: "receiver", sessionId, peerId });
  try {
    await signal(peerId, sessionId, "stream-request", { requestedAt });
    await refreshPeers();
    setStatus(`Demande envoyée à ${peerLabel(peerId)}. En attente de l’acceptation.`);
  } catch (error) {
    pendingViewerRequests.delete(peerId);
    viewerSessions.delete(sessionId);
    await refreshPeers();
    scheduleDiagnosticsRefresh();
    logActivity("stream-request-failed", { role: "receiver", sessionId, peerId, message: error.message || "Demande annulée" });
    setStatus(error.message || "Partage annulé", true);
  }
}

async function createApprovedCastOffer(sessionId, approval) {
  if (!activeCast) throw new Error("La diffusion est terminée.");
  const connection = makeConnection(approval.peerId, sessionId, "emitter");
  try {
    activeCast.stream.getTracks().forEach((track) => {
      connection.addTrack(track, activeCast.stream);
      logActivity("outbound-video-track-added", { role: "emitter", sessionId, peerId: approval.peerId, attempt: approval.attempt, ...describeVideoTrack(track) });
    });
    const offer = await connection.createOffer();
    await connection.setLocalDescription(offer);
    logActivity("local-description-set", { role: "emitter", sessionId, peerId: approval.peerId, attempt: approval.attempt, descriptionType: connection.localDescription?.type || null, iceGatheringState: connection.iceGatheringState, signalingState: connection.signalingState });
    await waitForIceGatheringComplete(connection, sessionId, approval.peerId, "emitter");
    await signal(approval.peerId, sessionId, "offer", connection.localDescription, { purpose: "cast-viewer", attempt: approval.attempt });
    localCandidateFlushers.get(sessionId)?.();
    addLocalShare(approval.peerId, sessionId, activeCast.stream, connection, { stopTracks: false, viewer: true });
    startOutboundMonitor(sessionId, connection);
    setStatus(`${peerLabel(approval.peerId)} consulte maintenant la diffusion.`);
  } catch (error) {
    localCandidateFlushers.delete(sessionId);
    if (connections.get(sessionId) === connection) {
      connections.delete(sessionId);
      connection.close();
    }
    recordWebRtcSessionEvidence(sessionId, { phase: "failed", failure: error.message || "Échec de création de l’offre", attempt: approval.attempt });
    throw error;
  }
}

async function acceptCastRequest(sessionId, request) {
  castRequests.delete(sessionId);
  renderRequests();
  if (!activeCast) {
    await rejectCastRequest(sessionId, request, "La diffusion est terminée.");
    return;
  }
  const approval = { peerId: request.fromPeerId, approvedAt: Date.now(), attempt: 1, retryUsed: false };
  approvedCastSessions.set(sessionId, approval);
  logActivity("stream-request-accepted", { role: "emitter", sessionId, peerId: request.fromPeerId });
  try {
    await createApprovedCastOffer(sessionId, approval);
  } catch (error) {
    approvedCastSessions.delete(sessionId);
    logActivity("stream-request-accept-failed", { role: "emitter", sessionId, peerId: request.fromPeerId, message: error.message });
    setStatus(`Impossible d’accepter ${peerLabel(request.fromPeerId)} : ${error.message}`, true);
  }
}

async function restartApprovedCastSession(sessionId, approval) {
  const existing = localShares.get(sessionId);
  if (existing) {
    stopOutboundMonitor(sessionId);
    localCandidateFlushers.delete(sessionId);
    localShares.delete(sessionId);
    activeCast?.viewers.delete(sessionId);
    document.querySelector(`[data-local-stream="${CSS.escape(sessionId)}"]`)?.remove();
    existing.connection.close();
  }
  clearWebRtcSessionEvidence(sessionId);
  logActivity("cast-session-retry-started", { role: "emitter", sessionId, peerId: approval.peerId, attempt: approval.attempt });
  await createApprovedCastOffer(sessionId, approval);
}

async function rejectCastRequest(sessionId, request, reason = "Refusé par l’émetteur") {
  castRequests.delete(sessionId);
  renderRequests();
  logActivity("stream-request-rejected", { role: "emitter", sessionId, peerId: request.fromPeerId, reason });
  scheduleDiagnosticsRefresh();
  signal(request.fromPeerId, sessionId, "stream-request-rejected", { reason }).catch(() => {});
}

function renderRequests() {
  requestsSection.classList.toggle("hidden", requests.size === 0 && castRequests.size === 0);
  requestsEl.innerHTML = "";
  for (const [sessionId, request] of castRequests) {
    const row = document.createElement("div");
    row.className = "request";
    row.innerHTML = `<span><strong>${escapeHtml(peerLabel(request.fromPeerId))}</strong> demande à consulter ta diffusion.</span><span class="row"><button>Accepter</button><button class="secondary">Refuser</button></span>`;
    row.querySelector("button").onclick = () => acceptCastRequest(sessionId, request);
    row.querySelector("button.secondary").onclick = () => rejectCastRequest(sessionId, request);
    requestsEl.append(row);
  }
  for (const [sessionId, request] of requests) {
    const row = document.createElement("div");
    row.className = "request";
    const label = request.purpose === "cast-viewer" ? "propose une diffusion" : "souhaite partager un écran";
    row.innerHTML = `<span><strong>${escapeHtml(peerLabel(request.fromPeerId))}</strong> ${label}.</span><span class="row"><button>Accepter</button><button class="secondary">Refuser</button></span>`;
    row.querySelector("button").onclick = () => acceptRequest(sessionId, request);
    row.querySelector("button.secondary").onclick = () => {
      logActivity("share-request-rejected", { role: "receiver", sessionId, peerId: request.fromPeerId });
      requests.delete(sessionId);
      renderRequests();
      scheduleDiagnosticsRefresh();
    };
    requestsEl.append(row);
  }
}

async function acceptRequest(sessionId, request, { automatic = false } = {}) {
  requests.delete(sessionId);
  renderRequests();
  const viewerSession = viewerSessions.get(sessionId);
  if (viewerSession) {
    viewerSession.autoAccepted = viewerSession.autoAccepted || automatic;
    viewerSession.awaitingRetryOffer = false;
    viewerSession.firstFrameConfirmed = false;
  }
  logActivity(automatic ? "share-request-auto-accepted" : "share-request-accepted", { role: "receiver", sessionId, peerId: request.fromPeerId, purpose: request.purpose || "legacy", attempt: request.attempt || viewerSession?.attempt || 1 });
  try {
    const connection = makeConnection(request.fromPeerId, sessionId, "receiver");
    await connection.setRemoteDescription(request.payload);
    logActivity("remote-offer-applied", { role: "receiver", sessionId, peerId: request.fromPeerId, signalingState: connection.signalingState, transceivers: connection.getTransceivers().map((transceiver) => `${transceiver.receiver.track.kind}:${transceiver.direction}:${transceiver.currentDirection || "pending"}`).join(",") || "aucun transceiver" });
    for (const candidate of pendingCandidates.get(sessionId) || []) {
      await connection.addIceCandidate(candidate);
      logActivity("ice-candidate-applied", { role: "receiver", sessionId, peerId: request.fromPeerId, ...summarizeIceCandidate(candidate) });
    }
    const answer = await connection.createAnswer();
    await connection.setLocalDescription(answer);
    logActivity("local-description-set", { role: "receiver", sessionId, peerId: request.fromPeerId, descriptionType: connection.localDescription?.type || null, iceGatheringState: connection.iceGatheringState, signalingState: connection.signalingState });
    await waitForIceGatheringComplete(connection, sessionId, request.fromPeerId, "receiver");
    await signal(request.fromPeerId, sessionId, "answer", connection.localDescription);
    localCandidateFlushers.get(sessionId)?.();
    scheduleViewerFirstFrameTimeout(sessionId, request.fromPeerId, connection);
    setStatus(automatic ? `Autorisation reçue. Connexion à ${peerLabel(request.fromPeerId)} en cours.` : `Consultation de ${peerLabel(request.fromPeerId)} en cours.`);
  } catch (error) {
    recordWebRtcSessionEvidence(sessionId, { phase: "failed", failure: error.message || "Échec de création de la réponse" });
    logActivity("share-accept-failed", { role: "receiver", sessionId, peerId: request.fromPeerId, message: error.message });
    setStatus(error.message, true);
  }
}

async function handleSignal(message) {
  if (message.fromPeerName) peerNames.set(message.fromPeerId, message.fromPeerName);
  if (message.type !== "candidate") recordPeerTcpEvidence(message.fromPeerId, { ok: true, source: `Signal ${message.type} reçue`, sessionId: message.sessionId });
  if (message.type === "stream-request") {
    if (!activeCast) {
      signal(message.fromPeerId, message.sessionId, "stream-request-rejected", { reason: "Aucune diffusion active." }).catch(() => {});
      logActivity("stream-request-rejected", { role: "emitter", sessionId: message.sessionId, peerId: message.fromPeerId, reason: "no-active-cast" });
      return;
    }
    castRequests.set(message.sessionId, message);
    logActivity("stream-request-received", { role: "emitter", sessionId: message.sessionId, peerId: message.fromPeerId });
    renderRequests();
    return;
  }
  if (message.type === "stream-request-rejected") {
    pendingViewerRequests.delete(message.fromPeerId);
    viewerSessions.delete(message.sessionId);
    logActivity("stream-request-rejected", { role: "receiver", sessionId: message.sessionId, peerId: message.fromPeerId, reason: message.payload?.reason || "Refusé" });
    await refreshPeers();
    scheduleDiagnosticsRefresh();
    setStatus(`${peerLabel(message.fromPeerId)} a refusé la demande de consultation.`, true);
    return;
  }
  if (message.type === "stream-retry-request") {
    const approval = approvedCastSessions.get(message.sessionId);
    const requestedAttempt = Number(message.payload?.attempt);
    if (!approval || approval.peerId !== message.fromPeerId || approval.retryUsed || requestedAttempt !== approval.attempt + 1 || message.purpose !== "cast-viewer-retry") {
      logActivity("stream-retry-rejected", { role: "emitter", sessionId: message.sessionId, peerId: message.fromPeerId, requestedAttempt, reason: "retry-not-authorized" });
      signal(message.fromPeerId, message.sessionId, "stream-retry-rejected", { reason: "Nouvelle tentative non autorisée." }, { purpose: "cast-viewer-retry" }).catch(() => {});
      return;
    }
    if (!activeCast) {
      logActivity("stream-retry-rejected", { role: "emitter", sessionId: message.sessionId, peerId: message.fromPeerId, requestedAttempt, reason: "no-active-cast" });
      signal(message.fromPeerId, message.sessionId, "stream-retry-rejected", { reason: "La diffusion est terminée." }, { purpose: "cast-viewer-retry" }).catch(() => {});
      return;
    }
    approval.retryUsed = true;
    approval.attempt = requestedAttempt;
    logActivity("stream-retry-authorized", { role: "emitter", sessionId: message.sessionId, peerId: message.fromPeerId, attempt: approval.attempt });
    try {
      await restartApprovedCastSession(message.sessionId, approval);
    } catch (error) {
      logActivity("stream-retry-failed", { role: "emitter", sessionId: message.sessionId, peerId: message.fromPeerId, attempt: approval.attempt, message: error.message || "Nouvelle offre impossible" });
      signal(message.fromPeerId, message.sessionId, "stream-retry-rejected", { reason: "La nouvelle tentative a échoué." }, { purpose: "cast-viewer-retry" }).catch(() => {});
    }
    return;
  }
  if (message.type === "stream-retry-rejected") {
    const viewerSession = viewerSessions.get(message.sessionId);
    if (viewerSession?.peerId === message.fromPeerId) {
      viewerSession.awaitingRetryOffer = false;
      if (pendingViewerRequests.get(message.fromPeerId) === message.sessionId) pendingViewerRequests.delete(message.fromPeerId);
      setSessionState(message.sessionId, message.payload?.reason || "La nouvelle tentative a été refusée.", true);
      setStatus(`${peerLabel(message.fromPeerId)} n’a pas pu relancer le partage.`, true);
      logActivity("viewer-retry-rejected", { role: "receiver", sessionId: message.sessionId, peerId: message.fromPeerId, reason: message.payload?.reason || "Refusé" });
    }
    return;
  }
  if (message.type === "offer") {
    if (!pendingCandidates.has(message.sessionId)) pendingCandidates.set(message.sessionId, []);
    const viewerSession = viewerSessions.get(message.sessionId);
    const pendingSessionId = pendingViewerRequests.get(message.fromPeerId);
    const requestAge = viewerSession ? Date.now() - viewerSession.requestedAt : Number.POSITIVE_INFINITY;
    const autoAccept = Boolean(viewerSession
      && viewerSession.peerId === message.fromPeerId
      && pendingSessionId === message.sessionId
      && message.purpose === "cast-viewer"
      && requestAge >= 0
      && requestAge <= STREAM_REQUEST_TTL_MS
      && (viewerSession.attempt === 1 || viewerSession.awaitingRetryOffer));
    logActivity("offer-received", { role: "receiver", sessionId: message.sessionId, peerId: message.fromPeerId, purpose: message.purpose || "legacy" });
    pendingViewerRequests.delete(message.fromPeerId);
    if (autoAccept) {
      viewerSession.autoAccepted = true;
      viewerSession.awaitingRetryOffer = false;
      logActivity("offer-auto-accepted", { role: "receiver", sessionId: message.sessionId, peerId: message.fromPeerId, purpose: message.purpose, attempt: message.attempt || viewerSession.attempt, reason: "matching-regarder-request" });
      await acceptRequest(message.sessionId, message, { automatic: true });
      await refreshPeers();
      return;
    }
    requests.set(message.sessionId, message);
    renderRequests();
    await refreshPeers();
    return;
  }
  const connection = connections.get(message.sessionId);
  if (!connection) {
    if (message.type === "candidate") {
      if (!pendingCandidates.has(message.sessionId)) pendingCandidates.set(message.sessionId, []);
      pendingCandidates.get(message.sessionId).push(message.payload);
      logActivity("ice-candidate-buffered", { sessionId: message.sessionId, peerId: message.fromPeerId, ...summarizeIceCandidate(message.payload), pendingCount: pendingCandidates.get(message.sessionId).length });
    }
    return;
  }
  if (message.type === "answer") {
    logActivity("answer-received", { sessionId: message.sessionId, peerId: message.fromPeerId, sdpType: message.payload?.type || null });
    await connection.setRemoteDescription(message.payload);
    logActivity("remote-description-applied", { sessionId: message.sessionId, peerId: message.fromPeerId, signalingState: connection.signalingState });
    for (const candidate of pendingCandidates.get(message.sessionId) || []) {
      try {
        await connection.addIceCandidate(candidate);
        logActivity("ice-candidate-applied", { sessionId: message.sessionId, peerId: message.fromPeerId, ...summarizeIceCandidate(candidate) });
      } catch (error) { logActivity("ice-candidate-apply-failed", { sessionId: message.sessionId, peerId: message.fromPeerId, ...summarizeIceCandidate(candidate), message: error.message || "addIceCandidate failed" }); throw error; }
    }
    pendingCandidates.set(message.sessionId, []);
  } else if (message.type === "stream-started") {
    recordWebRtcSessionEvidence(message.sessionId, { phase: "first-frame", firstFrameConfirmed: true });
    setSessionState(message.sessionId, `Image reçue par ${peerLabel(message.fromPeerId)}.`);
    setStatus(`${peerLabel(message.fromPeerId)} reçoit maintenant l’image.`);
  } else if (message.type === "share-stopped") {
    setStatus(`${peerLabel(message.fromPeerId)} a arrêté le partage.`);
    if (localShares.has(message.sessionId)) stopLocalShare(message.sessionId, message.payload?.reason || "remote", false);
    else stopReceivedStream(message.sessionId, message.payload?.reason || "remote", false);
  } else if (message.type === "candidate") {
    logActivity("ice-candidate-received", { role: "receiver", sessionId: message.sessionId, peerId: message.fromPeerId, ...summarizeIceCandidate(message.payload), remoteDescription: Boolean(connection.remoteDescription) });
    if (connection.remoteDescription) {
      try {
        await connection.addIceCandidate(message.payload);
        logActivity("ice-candidate-applied", { role: "receiver", sessionId: message.sessionId, peerId: message.fromPeerId, ...summarizeIceCandidate(message.payload) });
      } catch (error) { logActivity("ice-candidate-apply-failed", { role: "receiver", sessionId: message.sessionId, peerId: message.fromPeerId, ...summarizeIceCandidate(message.payload), message: error.message || "addIceCandidate failed" }); throw error; }
    } else pendingCandidates.get(message.sessionId)?.push(message.payload);
  }
}

async function pollSignals() {
  try {
    const { messages } = await api("/api/signals");
    for (const message of messages) await handleSignal(message);
  } catch (error) {
    setStatus(`Signalisation indisponible : ${error.message}`, true);
  }
}

function peerMatchesSearch(peer) {
  const query = peerSearchEl?.value.trim().toLowerCase() || "";
  return !query || [peer.name, peer.host, peer.castSource].filter(Boolean).some((value) => String(value).toLowerCase().includes(query));
}

function peerMeasurement(peer) {
  const connectivity = connectivityResults.get(peer.id);
  if (!connectivity) return `<div class="connectivity-measure"><strong>—</strong><span>Pas encore mesuré</span></div>`;
  if (connectivity.pending) return `<div class="connectivity-measure pending"><strong>…</strong><span>Test en cours</span></div>`;
  const latency = connectivity.latencyMs == null ? "—" : `${connectivity.latencyMs} ms`;
  return `<div class="connectivity-measure ${connectivity.ok ? "ok" : "error"}"><strong>${escapeHtml(latency)}</strong><span>${connectivity.source === "automatic" ? "Test automatique" : "Test manuel"}</span></div>`;
}

const compatibilityLabels = {
  compatible: "Compatible",
  limited: "Compatible avec limites",
  "update-recommended": "Mise à jour recommandée",
  incompatible: "Incompatible",
};

function peerCompatibility(peer) {
  const compatibility = peer?.compatibility || {};
  const status = compatibilityLabels[compatibility.status] ? compatibility.status : "update-recommended";
  return { ...compatibility, status, label: compatibilityLabels[status], usable: compatibility.usable !== false };
}

function compatibilityMarkup(peer) {
  const compatibility = peerCompatibility(peer);
  return `<span class="compatibility-badge compatibility-${escapeHtml(compatibility.status)}" title="Protocole ${escapeHtml(peer.protocolVersion ?? "ancien ou non annoncé")}">${escapeHtml(compatibility.label)}</span>`;
}

function renderAvailableCasts(remotePeers) {
  if (!availableCastsEl || !availableCastsCountEl) return;
  const casts = remotePeers.filter((peer) => peer.casting && peerMatchesSearch(peer));
  availableCastsCountEl.textContent = String(casts.length);
  availableCastsEl.innerHTML = casts.length
    ? casts.map((peer) => {
      const compatibility = peerCompatibility(peer);
      const pending = pendingViewerRequests.has(peer.id);
      return `<div class="available-cast"><span class="available-cast-icon" aria-hidden="true"><img src="/assets/cast.svg" alt="" /></span><span><strong>${escapeHtml(peer.castSource || "Diffusion disponible")}</strong><span class="peer-meta">${escapeHtml(peer.name)} · ${escapeHtml(peer.host)}</span><span class="share-active">${escapeHtml(peer.castSource || "Écran ou fenêtre")}</span>${compatibilityMarkup(peer)}</span><button class="outline" data-available-cast="${escapeHtml(peer.id)}"${compatibility.usable && !pending ? "" : " disabled"}>${!compatibility.usable ? "Incompatible" : pending ? "Demande envoyée" : "Regarder"}</button></div>`;
    }).join("")
    : `<div class="peer-empty compact"><h3>Aucune diffusion disponible</h3><p>Une diffusion annoncée par un participant autorisé apparaîtra ici.</p></div>`;
  availableCastsEl.querySelectorAll("[data-available-cast]").forEach((button) => {
    button.onclick = () => requestStream(button.dataset.availableCast);
  });
}

function renderPeerList(remotePeers) {
  const visiblePeers = remotePeers.filter(peerMatchesSearch);
  const trusted = visiblePeers.filter((peer) => peer.trusted);
  const untrusted = visiblePeers.filter((peer) => !peer.trusted);
  const hasPeers = remotePeers.length > 0;
  discoveryToolbarEl?.classList.toggle("hidden", !hasPeers);
  discoverySummaryEl?.classList.toggle("hidden", !hasPeers);
  trustPanelEl?.classList.toggle("hidden", !hasPeers);
  if (discoveryCountEl) discoveryCountEl.textContent = `${remotePeers.length} participant${remotePeers.length === 1 ? "" : "s"} sur le réseau`;
  if (!visiblePeers.length) {
    peersEl.innerHTML = remotePeers.length
      ? `<div class="peer-empty"><h3>Aucun résultat</h3><p>Aucun participant ne correspond à cette recherche.</p></div>`
      : `<div class="peer-empty"><span class="empty-count">0 participant sur le réseau</span><h3>Aucun participant trouvé</h3><p>Aucun autre PC n’a été trouvé sur le réseau local.<br />Pour permettre le partage entre PC, vérifiez votre configuration réseau<br />ainsi que celle des participants qui n’apparaissent pas encore.</p><button type="button" data-flow-step-target="configuration">Configurer le réseau</button></div>`;
    peersEl.querySelector("[data-flow-step-target]")?.addEventListener("click", () => setFlowView("configuration", true));
    renderNetworkSituation({ peerCount: remotePeers.length, report: lastDiagnosticReport });
    return;
  }

  const renderGroup = (label, group) => `<section class="peer-group"><h3 class="peer-group-heading">${label} <span>${group.length}</span></h3>${group.map((peer) => {
    const row = document.createElement("div");
    row.className = "peer";
    const compatibility = peerCompatibility(peer);
    const peerAction = !peer.trusted
      ? `<span class="share-disabled">Autorisez ce PC avant de partager</span>`
      : !compatibility.usable
        ? `<span class="share-disabled">Versions incompatibles</span>`
      : peer.casting && isReceivingFrom(peer.id)
        ? `<span class="share-active" role="status">↓ Consultation active</span>`
        : peer.casting && pendingViewerRequests.has(peer.id)
          ? `<span class="share-disabled" role="status">Demande de consultation en attente</span>`
          : peer.casting
            ? `<button data-request-stream aria-label="Demander le flux de ${escapeHtml(peer.name)}">Regarder</button>`
            : `<span class="share-disabled">Ce PC ne diffuse pas actuellement</span>`;
    const connectivity = connectivityResults.get(peer.id);
    const trustAction = peer.trusted
      ? `<button class="secondary" data-peer-trust="revoke">Révoquer l’autorisation</button>`
      : `<button class="secondary" data-peer-trust="authorize">Autoriser ce PC</button>`;
    const trustStatus = peer.trusted ? "Pair autorisé" : "Non autorisé";
    const fingerprint = peer.fingerprint ? `<span class="peer-fingerprint">Empreinte : ${escapeHtml(peer.fingerprint)}</span>` : "";
    const castStatus = peer.casting ? `<span class="share-active" role="status"><span class="share-dot"></span>En diffusion${peer.castSource ? ` · ${escapeHtml(peer.castSource)}` : ""}</span>` : "";
    const icon = peer.casting ? '<img class="broadcast-monitor" src="/assets/broadcast-monitor.svg" alt="" /><img class="broadcast-waves" src="/assets/broadcast-waves.svg" alt="" />' : '<img src="/assets/peer.svg" alt="" />';
    const ipParts = String(peer.host).split(".");
    const ipMarkup = ipParts.length === 4 ? `${ipParts.slice(0,3).map(escapeHtml).join(".")}<strong>.${escapeHtml(ipParts[3])}</strong>` : `<strong>${escapeHtml(peer.host)}</strong>`;
    row.innerHTML = `<span class="peer-device-icon" aria-hidden="true">${icon}</span><span class="peer-identity" data-peer-name="${escapeHtml(peer.id)}"><strong>${escapeHtml(peer.name)}</strong><span class="peer-profile">PC participant · ${compatibilityMarkup(peer)}</span></span><span class="peer-diagnostics"><span class="peer-measurement">${peerMeasurement(peer)}<button class="outline" data-connectivity-test aria-label="Tester la connectivité avec ${escapeHtml(peer.name)}">Tester la connectivité</button></span><span class="peer-ip"><span class="peer-ip-address">${ipMarkup}</span><small>IP locale · ${peer.port}</small></span></span><span class="peer-actions peer-row-actions">${peer.casting ? `${castStatus}${peerAction}` : ""}</span><details class="peer-permissions"><summary>${trustStatus} · Gérer l’accès</summary><div class="peer-actions">${fingerprint}${trustAction}</div></details>`;
    const requestButton = row.querySelector("[data-request-stream]");
    if (requestButton) requestButton.onclick = () => requestStream(peer.id);
    const trustButton = row.querySelector("[data-peer-trust]");
    if (trustButton) trustButton.onclick = () => setPeerTrust(peer.id, trustButton.dataset.peerTrust);
    const connectivityButton = row.querySelector("[data-connectivity-test]");
    if (connectivityButton) {
      connectivityButton.disabled = connectivity?.pending === true;
      connectivityButton.onclick = () => testConnectivity(peer.id);
    }
    return row.outerHTML;
  }).join("")}</section>`;
  peersEl.innerHTML = `${trusted.length ? renderGroup("PC déjà autorisés", trusted) : ""}${untrusted.length ? renderGroup("PC non encore autorisés", untrusted) : ""}`;
  peersEl.querySelectorAll("[data-request-stream]").forEach((button) => button.onclick = () => requestStream(button.closest("[data-peer-name]")?.dataset.peerName || button.closest(".peer")?.querySelector("[data-peer-name]")?.dataset.peerName));
  peersEl.querySelectorAll("[data-peer-trust]").forEach((button) => button.onclick = () => {
    const peerId = button.closest(".peer")?.querySelector("[data-peer-name]")?.dataset.peerName;
    if (peerId) setPeerTrust(peerId, button.dataset.peerTrust);
  });
  peersEl.querySelectorAll("[data-connectivity-test]").forEach((button) => button.onclick = () => {
    const peerId = button.closest(".peer")?.querySelector("[data-peer-name]")?.dataset.peerName;
    if (peerId) testConnectivity(peerId);
  });
}

async function refreshPeers({ autoTestNew = true } = {}) {
  try {
    const { peers } = await api("/api/peers");
    const remotePeers = peers.filter((peer) => !peer.self);
    const previousIds = new Set(peerRecords.keys());
    const remoteIds = new Set(remotePeers.map((peer) => peer.id));
    for (const peerId of automaticConnectivityTested) if (!remoteIds.has(peerId)) automaticConnectivityTested.delete(peerId);
    const newPeers = remotePeers.filter((peer) => !previousIds.has(peer.id) && !automaticConnectivityTested.has(peer.id));
    document.querySelector("#network-state").textContent = remotePeers.length
      ? `${remotePeers.length} participant(s) découvert(s)`
      : "Aucun autre participant découvert";
    peerRecords.clear();
    for (const peer of remotePeers) {
      peerNames.set(peer.id, peer.name);
      peerRecords.set(peer.id, peer);
    }
    const nextSignature = peers.map((peer) => `${peer.id}:${peer.name}:${peer.host}:${peer.port}:${peer.casting}:${peer.castSource || ""}:${peer.trusted}`).sort().join("|");
    if (nextSignature !== peerListSignature) {
      peerListSignature = nextSignature;
      logActivity("peer-list-changed", { count: remotePeers.length, peers: remotePeers.map((peer) => `${peer.name}@${peer.host}:${peer.port}`).join(", ") });
      scheduleDiagnosticsRefresh();
    }
    renderPeerList(remotePeers);
    renderAvailableCasts(remotePeers);
    renderNetworkSituation({ peerCount: remotePeers.length, report: lastDiagnosticReport });
    updateFlowProgress({ peerCount: remotePeers.length });
    if (!flowViewTouched && remotePeers.length && !activeCast && !streamsEl.children.length) setFlowView("discovery");
    if (activeCast) setStatus(activeCast.viewers.size ? `Diffusion active · ${activeCast.viewers.size} spectateur(s).` : "Diffusion disponible. En attente de demandes de consultation.");
    else if (!remotePeers.length) setStatus("Aucun autre participant découvert sur le LAN.");
    else if (!statusEl.classList.contains("error")) setStatus(`${remotePeers.length} participant(s) découvert(s) sur le LAN.`);
    if (autoTestNew) {
      for (const peer of newPeers) {
        automaticConnectivityTested.add(peer.id);
        await testConnectivity(peer.id, { automatic: true, refreshBefore: false });
      }
    }
  } catch (error) {
    setStatus(`Agent local indisponible : ${error.message}`, true);
    document.querySelector("#network-state").textContent = "Agent local indisponible";
  }
}

async function saveName() {
  try {
    identity = await api("/api/profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: nameEl.value }) });
    nameEl.value = identity.name;
    if (identityNameEl) identityNameEl.textContent = identity.name;
    logActivity("profile-name-saved", { name: identity.name });
    setStatus("Nom enregistré. Les participants seront mis à jour.");
  } catch (error) { setStatus(error.message, true); }
}

document.querySelector("#save-name").onclick = saveName;
document.querySelector("#cast-title-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const cast = activeCast;
  if (!cast) return;
  const title = document.querySelector("#cast-title").value.trim() || cast.sourceDescription;
  const button = event.currentTarget.querySelector("button");
  button.disabled = true;
  try {
    await setCastState(true, title);
    if (activeCast === cast) { cast.title = title; castOverviewStatusEl.textContent = "Titre enregistré et annoncé sur le réseau."; }
  } catch (error) { setStatus(`Titre non enregistré : ${error.message}`, true); }
  finally { button.disabled = false; }
});

function openHelpPage(trigger) {
  if (helpViewOpen) return;
  helpReturnFocus = trigger;
  helpReturnScroll = window.scrollY;
  helpViewOpen = true;
  flowViewTouched = true;
  helpBackEl.textContent = `Revenir à ${ { configuration: "la configuration réseau", discovery: "la découverte réseau", sharing: "l’écran de partage" }[currentFlowView] }`;
  document.body.classList.add("help-view");
  helpPageEl.classList.remove("hidden");
  document.querySelector("#help-title").focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: "instant" });
}

function closeHelpPage(restorePosition = true) {
  if (!helpViewOpen) return;
  helpViewOpen = false;
  document.body.classList.remove("help-view");
  helpPageEl.classList.add("hidden");
  if (restorePosition) {
    helpReturnFocus?.focus({ preventScroll: true });
    window.scrollTo({ top: helpReturnScroll, behavior: "instant" });
  }
}

document.querySelectorAll("[data-open-help]").forEach((link) => link.addEventListener("click", (event) => {
  event.preventDefault();
  openHelpPage(link);
}));
helpBackEl.addEventListener("click", () => closeHelpPage());

async function copyLogs() {
  try {
    const result = await api("/api/logs");
    const clipboardText = result.text || "Écran-Kongoss — Aucun événement enregistré dans les dernières 24 heures.";
    try {
      await navigator.clipboard.writeText(clipboardText);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = clipboardText;
      document.body.append(textarea);
      textarea.select();
      const copied = document.execCommand("copy");
      textarea.remove();
      if (!copied) throw new Error("Le navigateur bloque l’accès au presse-papier.");
    }
    logsStatusEl.textContent = result.text
      ? `${result.count} événement(s) copié(s) — conservation 24 h.`
      : "Aucun événement : un message informatif a été copié.";
    if (result.text) logActivity("logs-copied", { count: result.count });
  } catch (error) {
    logsStatusEl.textContent = error.status === 404
      ? "Agent à redémarrer : arrête puis relance npm start après la mise à jour."
      : `Copie impossible : ${error.message}`;
  }
}

async function downloadLogs() {
  try {
    const result = await api("/api/logs");
    if (!result.text) {
      logsStatusEl.textContent = "Aucun log disponible.";
      return;
    }
    const url = URL.createObjectURL(new Blob([result.text], { type: "application/jsonl;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `ecran-kongoss-logs-${new Date().toISOString().slice(0, 10)}.jsonl`;
    link.click();
    URL.revokeObjectURL(url);
    logsStatusEl.textContent = `${result.count} événement(s) téléchargé(s).`;
  } catch (error) {
    logsStatusEl.textContent = error.status === 404
      ? "Agent à redémarrer : arrête puis relance npm start après la mise à jour."
      : `Téléchargement impossible : ${error.message}`;
  }
}

copyLogsEl.onclick = copyLogs;
document.querySelector("#download-logs").onclick = downloadLogs;
debugToggleEl.onclick = toggleDebugMode;
refreshNetworkEl.onclick = refreshAllNetwork;
refreshNetworkSharingEl.onclick = refreshAllNetwork;
debugRefreshEl.onclick = refreshAllNetwork;
interfaceApplyEl.onclick = applyInterfaceSelection;
startCastEl.onclick = startCasting;
stopCastEl.onclick = () => stopCasting("user");
stopCastPanelEl.onclick = () => stopCasting("user");
flowStepEls.forEach((step) => step.addEventListener("click", () => setFlowView(step.dataset.flowStep, true)));
document.querySelectorAll("[data-flow-step-target]").forEach((button) => button.addEventListener("click", () => setFlowView(button.dataset.flowStepTarget, true)));
peerSearchEl?.addEventListener("input", () => renderPeerList([...peerRecords.values()]));
setFlowView(currentFlowView);

async function init() {
  identity = await api("/api/info");
  logActivity("browser-ready", { host: identity.host, port: identity.port, version: identity.version });
  nameEl.value = identity.name;
  if (identityNameEl) identityNameEl.textContent = identity.name;
  if (appVersionEl) appVersionEl.textContent = `v${identity.version || "inconnue"}`;
  if (localAddressEl) localAddressEl.textContent = identity.host || "Adresse indisponible";
  document.title = `Écran-Kongoss · v${identity.version || "inconnue"}`;
  renderCastOverview();
  await Promise.all([refreshPeers(), refreshDiagnostics()]);
  setInterval(refreshPeers, 2000);
  setInterval(pollSignals, 250);
}

init().catch((error) => setStatus(error.message, true));
