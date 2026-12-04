import assert from "node:assert/strict";
import { parseNetshWifiInterfaces, parseWindowsConnectionProfiles, parseWindowsDefaultRoutes } from "../src/network-diagnostics.js";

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
assert.deepEqual(parseWindowsDefaultRoutes(`
          0.0.0.0          0.0.0.0       172.21.253.126     172.21.253.3     50
          0.0.0.0          0.0.0.0       192.168.1.1         192.168.1.20    425
`), [
  { gateway: "172.21.253.126", interfaceAddress: "172.21.253.3", metric: 50 },
  { gateway: "192.168.1.1", interfaceAddress: "192.168.1.20", metric: 425 },
]);
assert.deepEqual(parseWindowsConnectionProfiles(JSON.stringify([
  { Name: "Bureau-Invités", InterfaceAlias: "Wi-Fi", IPv4Connectivity: "Internet" },
  { Name: "Ethernet", InterfaceAlias: "Ethernet", IPv4Connectivity: "Disconnected" },
])), [
  { name: "Bureau-Invités", interfaceAlias: "Wi-Fi", ipv4Connectivity: "Internet" },
  { name: "Ethernet", interfaceAlias: "Ethernet", ipv4Connectivity: "Disconnected" },
]);
console.log("Network diagnostics OK: SSID Windows English/French parsing verified.");
