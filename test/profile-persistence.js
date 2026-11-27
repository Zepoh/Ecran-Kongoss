import assert from "node:assert/strict";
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
  const env = { ...process.env, EK_PORT: String(httpPort), EK_DISCOVERY_PORT: String(discoveryPort), EK_PROFILE_PATH: profilePath, EK_PEER_NAME: "PC-B" };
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
  const saved = await request("POST", "/api/profile", { name: "Benilde" });
  assert.equal(saved.body.name, "Benilde");
  await stopServer(child);
  child = startServer();
  await waitForListening(child);
  assert.equal((await request("GET", "/api/info")).body.name, "Benilde");
  assert.equal(JSON.parse(fs.readFileSync(profilePath, "utf8")).name, "Benilde");
  console.log("Profile persistence OK: saved name wins over test environment name.");
} finally {
  await stopServer(child);
  fs.rmSync(temporaryDirectory, { recursive: true, force: true });
}
