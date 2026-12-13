export const HISTORY_LIMIT = 50;

const stages = ["ping", "download", "upload"];
const validNumber = value => typeof value === "number" && Number.isFinite(value) && value >= 0;

export function normalizeHistory(value) {
  if (!Array.isArray(value)) return [];
  return value.flatMap(entry => {
    if (!entry || !validNumber(entry.time) || !Number.isFinite(new Date(entry.time).getTime())) return [];
    const status = entry.status === "failed" ? "failed" : "complete";
    if (status === "failed" && !stages.includes(entry.stage)) return [];
    if (status === "complete" && !["dl", "ul", "ping"].every(key => validNumber(entry[key]))) return [];
    const normalized = { time: entry.time, status };
    if (status === "failed") normalized.stage = entry.stage;
    for (const key of ["dl", "ul", "ping", "jitter"]) {
      if (validNumber(entry[key])) normalized[key] = entry[key];
    }
    return [normalized];
  }).sort((a, b) => b.time - a.time).slice(0, HISTORY_LIMIT);
}

export function measurementText(entry) {
  const parts = [];
  if (validNumber(entry.dl)) parts.push(`Download ${entry.dl.toFixed(1)} Mbps`);
  if (validNumber(entry.ul)) parts.push(`Upload ${entry.ul.toFixed(1)} Mbps`);
  if (validNumber(entry.ping)) parts.push(`Latency ${entry.ping.toFixed(0)} ms`);
  if (validNumber(entry.jitter)) parts.push(`Jitter ${entry.jitter.toFixed(1)} ms`);
  return parts.join(" / ") || "No measurements completed";
}

export function doctorReport(history) {
  const entries = normalizeHistory(history);
  if (!entries.length) return "";
  const failures = entries.filter(entry => entry.status === "failed").length;
  const lines = [
    "Pulse Network Doctor report",
    `Recorded tests: ${entries.length} (${entries.length - failures} completed, ${failures} failed)`,
    `Period: ${new Date(entries[entries.length - 1].time).toString()} to ${new Date(entries[0].time).toString()}`,
    "Target: Cloudflare speed test endpoint",
    "",
    "Timeline (newest first):",
    ...entries.map(entry => `${new Date(entry.time).toString()} — ${entry.status === "failed" ? `Test failed during ${entry.stage}` : "Completed"} — ${measurementText(entry)}`),
    "",
    "Tests were started manually; gaps were not monitored. Failed tests do not establish an outage or its duration.",
    "Packet loss was not measured. These results cannot determine whether a problem is local, with the ISP, or elsewhere.",
  ];
  return lines.join("\n");
}
