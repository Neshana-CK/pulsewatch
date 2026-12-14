import { Incident } from "../models/Incident.js";
import { Monitor } from "../models/Monitor.js";
import { config } from "../config.js";
import { redis } from "../redis.js";

async function notify(text) {
  console.log(`[notify] ${text}`);
  if (!config.slackWebhook) return;
  try {
    await fetch(config.slackWebhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
  } catch (err) {
    console.error("Slack notification failed:", err.message);
  }
}

// Called by the worker after every check.
// Rules:
//  - N consecutive failures  -> open ONE incident (deduplicated)
//  - first success afterwards -> auto-resolve it
export async function handleResult(monitor, result) {
  monitor.lastCheckedAt = new Date();
  monitor.lastLatencyMs = result.latencyMs;

  if (result.up) {
    monitor.consecutiveFailures = 0;
    monitor.status = "up";
    await monitor.save();
    await resolveOpenIncident(monitor);
  } else {
    monitor.consecutiveFailures += 1;
    if (monitor.consecutiveFailures >= config.failureThreshold) {
      monitor.status = "down";
      await monitor.save();
      await openIncident(monitor, result);
    } else {
      await monitor.save(); // still "up" until threshold reached (flap protection)
    }
  }
}

async function openIncident(monitor, result) {
  // Redis lock prevents two workers from creating duplicate incidents.
  const gotLock = await redis.set(`lock:incident:${monitor._id}`, "1", "EX", 30, "NX");
  if (!gotLock) return;

  const existing = await Incident.findOne({ monitor: monitor._id, status: { $ne: "resolved" } });
  if (existing) return;

  const reason = result.error || `HTTP ${result.statusCode}`;
  await Incident.create({
    owner: monitor.owner,
    monitor: monitor._id,
    title: `${monitor.name} is down`,
    severity: "high",
    timeline: [{ type: "triggered", message: `${monitor.consecutiveFailures} consecutive failures. Last error: ${reason}` }],
  });
  await notify(`🔴 Incident: ${monitor.name} (${monitor.url}) is DOWN. ${reason}`);
}

async function resolveOpenIncident(monitor) {
  const incident = await Incident.findOne({ monitor: monitor._id, status: { $ne: "resolved" } });
  if (!incident) return;
  incident.status = "resolved";
  incident.resolvedAt = new Date();
  incident.timeline.push({ type: "resolved", message: "Monitor recovered (auto-resolved)" });
  await incident.save();
  await notify(`🟢 Resolved: ${monitor.name} is back UP.`);
}

// Re-exported so routes can sync monitor state if needed
export { Monitor };
