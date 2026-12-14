import { Router } from "express";
import { Monitor } from "../models/Monitor.js";
import { CheckResult } from "../models/CheckResult.js";
import { Incident } from "../models/Incident.js";
import { requireAuth } from "../middleware/auth.js";
import { assertPublicUrl } from "../services/checker.js";
import { scheduleMonitor, unscheduleMonitor, runNow } from "../queue.js";
import { redis } from "../redis.js";
import { wrap } from "../utils.js";

const router = Router();
router.use(requireAuth);

const FIELDS = ["name", "url", "method", "intervalSec", "expectedStatus", "timeoutMs", "active", "isPublic"];

function pick(body) {
  const out = {};
  for (const f of FIELDS) if (body[f] !== undefined) out[f] = body[f];
  return out;
}

async function validate(data, { partial = false } = {}) {
  if (!partial || data.name !== undefined) {
    if (typeof data.name !== "string" || !data.name.trim()) return "Name required";
  }
  if (!partial || data.url !== undefined) {
    try {
      await assertPublicUrl(data.url);
    } catch (e) {
      return e.message;
    }
  }
  if (data.intervalSec !== undefined && (!Number.isInteger(data.intervalSec) || data.intervalSec < 10 || data.intervalSec > 86400)) {
    return "intervalSec must be an integer between 10 and 86400";
  }
  return null;
}

const invalidateSummary = (userId) => redis.del(`summary:${userId}`);

// ---- Overview (cached in Redis for 15s) ----
router.get(
  "/summary",
  wrap(async (req, res) => {
    const key = `summary:${req.userId}`;
    const cached = await redis.get(key);
    if (cached) return res.json(JSON.parse(cached));

    const monitors = await Monitor.find({ owner: req.userId }).lean();
    const openIncidents = await Incident.countDocuments({ owner: req.userId, status: { $ne: "resolved" } });
    const withLatency = monitors.filter((m) => m.lastLatencyMs != null);
    const summary = {
      total: monitors.length,
      up: monitors.filter((m) => m.status === "up").length,
      down: monitors.filter((m) => m.status === "down").length,
      openIncidents,
      avgLatencyMs: withLatency.length
        ? Math.round(withLatency.reduce((s, m) => s + m.lastLatencyMs, 0) / withLatency.length)
        : null,
    };
    await redis.set(key, JSON.stringify(summary), "EX", 15);
    res.json(summary);
  })
);

router.get(
  "/",
  wrap(async (req, res) => {
    res.json(await Monitor.find({ owner: req.userId }).sort({ createdAt: -1 }));
  })
);

router.post(
  "/",
  wrap(async (req, res) => {
    const data = pick(req.body || {});
    const problem = await validate(data);
    if (problem) return res.status(400).json({ error: problem });

    const monitor = await Monitor.create({ ...data, owner: req.userId });
    await scheduleMonitor(monitor);
    await runNow(monitor._id);
    await invalidateSummary(req.userId);
    res.status(201).json(monitor);
  })
);

router.put(
  "/:id",
  wrap(async (req, res) => {
    const monitor = await Monitor.findOne({ _id: req.params.id, owner: req.userId });
    if (!monitor) return res.status(404).json({ error: "Not found" });

    const data = pick(req.body || {});
    const problem = await validate(data, { partial: true });
    if (problem) return res.status(400).json({ error: problem });

    Object.assign(monitor, data);
    await monitor.save();
    if (monitor.active) await scheduleMonitor(monitor);
    else await unscheduleMonitor(monitor._id);
    await invalidateSummary(req.userId);
    res.json(monitor);
  })
);

router.delete(
  "/:id",
  wrap(async (req, res) => {
    const monitor = await Monitor.findOneAndDelete({ _id: req.params.id, owner: req.userId });
    if (!monitor) return res.status(404).json({ error: "Not found" });
    await unscheduleMonitor(monitor._id);
    await CheckResult.deleteMany({ monitor: monitor._id });
    await Incident.deleteMany({ monitor: monitor._id });
    await invalidateSummary(req.userId);
    res.status(204).end();
  })
);

// ---- Results + stats for charts ----
router.get(
  "/:id/results",
  wrap(async (req, res) => {
    const monitor = await Monitor.findOne({ _id: req.params.id, owner: req.userId });
    if (!monitor) return res.status(404).json({ error: "Not found" });

    const hours = Math.min(Math.max(Number(req.query.hours) || 24, 1), 24 * 30);
    const since = new Date(Date.now() - hours * 3600 * 1000);
    const results = await CheckResult.find({ monitor: monitor._id, createdAt: { $gte: since } })
      .sort({ createdAt: 1 })
      .limit(2000)
      .lean();

    const total = results.length;
    const ups = results.filter((r) => r.up).length;
    const latencies = results.filter((r) => r.up).map((r) => r.latencyMs).sort((a, b) => a - b);
    const stats = {
      total,
      uptimePct: total ? Number(((ups / total) * 100).toFixed(2)) : null,
      avgLatencyMs: latencies.length ? Math.round(latencies.reduce((s, v) => s + v, 0) / latencies.length) : null,
      p95LatencyMs: latencies.length ? latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95))] : null,
    };
    res.json({ monitor, results, stats });
  })
);

export default router;
