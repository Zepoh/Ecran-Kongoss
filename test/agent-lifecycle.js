import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "ecran-kongoss-agent-"));
const port = 47998;
const discoveryPort = 47999;
process.env.EK_PORT = String(port);
process.env.EK_DISCOVERY_PORT = String(discoveryPort);
process.env.EK_PROFILE_PATH = path.join(temporaryDirectory, "profile.json");
process.env.EK_IDENTITY_KEY_PATH = path.join(temporaryDirectory, "identity-key.json");
process.env.EK_LOG_DIR = path.join(temporaryDirectory, "logs");
process.env.EK_HOST = "127.0.0.1";

function request(pathname) {
  return new Promise((resolve, reject) => {
    const request = http.get({ host: "127.0.0.1", port, path: pathname }, (response) => {
      let body = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => { body += chunk; });
      response.on("end", () => resolve({ status: response.statusCode, body: JSON.parse(body) }));
    });
    request.on("error", reject);
  });
}

try {
  const agent = await import("../src/server.js");
  const info = await agent.startAgent();
  assert.equal(info.port, port);
  assert.equal((await request("/api/info")).status, 200);
  await agent.stopAgent();
  console.log("Agent lifecycle OK: start, local HTTP check and clean stop verified.");
} finally {
  fs.rmSync(temporaryDirectory, { recursive: true, force: true });
}
