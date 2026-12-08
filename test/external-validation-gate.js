import assert from "node:assert/strict";
import { validateManifest } from "../scripts/validate-external-evidence.mjs";

const feedbacks = Array.from({ length: 5 }, (_, index) => ({
  id: `tester-${index + 1}`,
  receivedAt: "2026-12-08",
  version: "0.7.0",
  scenario: "Windows–Windows LAN",
  result: index === 4 ? "partial" : "passed",
  anonymized: true,
}));

const validManifest = {
  releaseVersion: "0.7.0",
  physicalTest: { status: "passed", sharedVideo: true, firstImage: true, stopped: true, evidence: "issue://physical-test-01" },
  installation: { status: "passed", installed: true, firewallChecked: true, uninstalled: true, evidence: "issue://installation-01" },
  video: { status: "attached", evidence: "https://example.invalid/ecran-kongoss-demo.mp4" },
  feedbacks,
};

assert.deepEqual(validateManifest(validManifest, "0.7.0"), []);
assert.ok(validateManifest({ ...validManifest, feedbacks: feedbacks.slice(0, 4) }).some((error) => error.includes("Cinq retours")));
assert.ok(validateManifest({ ...validManifest, releaseVersion: "0.6.0" }).some((error) => error.includes("Version attendue")));
assert.ok(validateManifest({ ...validManifest, feedbacks: [{ ...feedbacks[0] }, ...feedbacks.slice(0, 4)] }).some((error) => error.includes("dupliqué")));
assert.ok(validateManifest({ ...validManifest, physicalTest: { ...validManifest.physicalTest, firstImage: false } }).some((error) => error.includes("première image")));

console.log("External validation gate tests OK: incomplete evidence is rejected and a complete sanitized manifest is accepted.");
