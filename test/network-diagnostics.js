import assert from "node:assert/strict";
import { parseNetshWifiInterfaces } from "../src/network-diagnostics.js";

const englishOutput = `
    Name                   : Wi-Fi
    Description            : Test adapter
    State                  : connected
    SSID                   : Office-Wifi
    BSSID                  : 00:11:22:33:44:55

    Name                   : Wi-Fi 2
    Description            : Secondary adapter
    State                  : disconnected
    SSID                   : Old-Wifi
`;

const frenchOutput = `
    Nom                   : Wi-Fi
    Description           : Adaptateur de test
    État                  : connecté
    SSID                  : Bureau-Invités
`;

assert.deepEqual(parseNetshWifiInterfaces(englishOutput), [{ name: "Wi-Fi", ssid: "Office-Wifi", state: "connected" }]);
assert.deepEqual(parseNetshWifiInterfaces(frenchOutput), [{ name: "Wi-Fi", ssid: "Bureau-Invités", state: "connecté" }]);
assert.deepEqual(parseNetshWifiInterfaces(""), []);
console.log("Network diagnostics OK: SSID Windows English/French parsing verified.");
