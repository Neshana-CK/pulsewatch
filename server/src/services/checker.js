import dns from "node:dns/promises";
import net from "node:net";
import { config } from "../config.js";

// ---------- SSRF protection ----------
// Users supply URLs, so without this they could make our server call
// internal services (e.g. cloud metadata at 169.254.169.254).
function isPrivateIPv4(ip) {
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  );
}

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) return isPrivateIPv4(ip);
  const v6 = ip.toLowerCase();
  if (v6 === "::1" || v6 === "::") return true;
  if (v6.startsWith("fc") || v6.startsWith("fd") || v6.startsWith("fe80")) return true;
  if (v6.startsWith("::ffff:")) return isPrivateIPv4(v6.slice(7)); // IPv4-mapped
  return false;
}

export async function assertPublicUrl(urlStr) {
  let url;
  try {
    url = new URL(urlStr);
  } catch {
    throw new Error("Invalid URL");
  }
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Only http/https allowed");
  if (config.allowPrivateTargets) return;

  const host = url.hostname.replace(/^\[|\]$/g, ""); // strip brackets from IPv6 literals
  const addrs = await dns.lookup(host, { all: true });
  if (addrs.some((a) => isPrivateIp(a.address))) {
    throw new Error("Blocked: URL resolves to a private address");
  }
}

// ---------- The actual check ----------
// Note: redirects are followed. A production version should re-validate
// every redirect hop (or disable redirects) to fully close the SSRF gap.
export async function runCheck(monitor) {
  const start = Date.now();
  try {
    await assertPublicUrl(monitor.url);
    const res = await fetch(monitor.url, {
      method: monitor.method,
      redirect: "follow",
      signal: AbortSignal.timeout(monitor.timeoutMs),
      headers: { "User-Agent": "PulseWatch/1.0" },
    });
    return {
      up: res.status === monitor.expectedStatus,
      statusCode: res.status,
      latencyMs: Date.now() - start,
      error: res.status === monitor.expectedStatus ? undefined : `Unexpected status ${res.status}`,
    };
  } catch (err) {
    return {
      up: false,
      statusCode: 0,
      latencyMs: Date.now() - start,
      error: err.name === "TimeoutError" ? "Request timed out" : err.message,
    };
  }
}
