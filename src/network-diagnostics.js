export function parseNetshWifiInterfaces(output) {
  return String(output || "")
    .split(/\r?\n\s*\r?\n/)
    .map((block) => {
      const ssid = block.match(/^\s*SSID\s*:\s*(.*?)\s*$/im)?.[1]?.trim() || null;
      const name = block.match(/^\s*(?:Name|Nom)\s*:\s*(.*?)\s*$/im)?.[1]?.trim() || null;
      const state = block.match(/^\s*(?:State|État)\s*:\s*(.*?)\s*$/im)?.[1]?.trim() || null;
      return { name, ssid, state };
    })
    .filter((item) => item.ssid && (!item.state || /^(connected|connecté)$/i.test(item.state)));
}

export function parseWindowsDefaultRoutes(output) {
  const ipv4 = "(?:\\d{1,3}\\.){3}\\d{1,3}";
  const routePattern = new RegExp(`^\\s*0\\.0\\.0\\.0\\s+0\\.0\\.0\\.0\\s+(${ipv4})\\s+(${ipv4})\\s+(\\d+)\\s*$`);
  return String(output || "")
    .split(/\r?\n/)
    .map((line) => line.match(routePattern))
    .filter(Boolean)
    .map((match) => ({ gateway: match[1], interfaceAddress: match[2], metric: Number(match[3]) }));
}

export function parseWindowsConnectionProfiles(output) {
  try {
    const parsed = JSON.parse(String(output || ""));
    const items = Array.isArray(parsed) ? parsed : [parsed];
    return items
      .filter((item) => item && typeof item === "object")
      .map((item) => ({
        name: typeof item.Name === "string" ? item.Name.trim() : null,
        interfaceAlias: typeof item.InterfaceAlias === "string" ? item.InterfaceAlias.trim() : null,
        ipv4Connectivity: typeof item.IPv4Connectivity === "string" ? item.IPv4Connectivity.trim() : null,
      }))
      .filter((item) => item.name);
  } catch {
    return [];
  }
}
