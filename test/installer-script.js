import assert from "node:assert/strict";
import fs from "node:fs";

const script = fs.readFileSync(new URL("../build/installer.nsh", import.meta.url), "utf8");

assert.match(script, /!macro customInstall/);
assert.match(script, /!macro customUnInstall/);
assert.match(script, /localport=47890 profile=private/);
assert.match(script, /localport=47891 profile=private/);
assert.match(script, /protocol=UDP localport=any profile=private program=/);
assert.match(script, /EK_MEDIA_UDP_RULE/);
assert.doesNotMatch(script, /profile=public|profile=any/i);
assert.match(script, /!insertmacro ekRemoveFirewallRules/);

console.log("Installer firewall script checks passed.");
