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
