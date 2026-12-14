import mongoose from "mongoose";
import { Worker } from "bullmq";
import { config } from "./config.js";
import { createRedis } from "./redis.js";
import { Monitor } from "./models/Monitor.js";
import { CheckResult } from "./models/CheckResult.js";
import { runCheck } from "./services/checker.js";
import { handleResult } from "./services/alerting.js";
import { scheduleMonitor } from "./queue.js";

await mongoose.connect(config.mongoUri);
console.log("[worker] MongoDB connected");

// Self-healing: if Redis was wiped, re-create schedulers for all active monitors.
const active = await Monitor.find({ active: true });
for (const m of active) await scheduleMonitor(m);
console.log(`[worker] synced ${active.length} scheduler(s)`);

const worker = new Worker(
  "checks",
  async (job) => {
    const monitor = await Monitor.findById(job.data.monitorId);
    if (!monitor || !monitor.active) return;

    const result = await runCheck(monitor);
    await CheckResult.create({ monitor: monitor._id, ...result });
    await handleResult(monitor, result);
  },
  { connection: createRedis(), concurrency: 10 }
);

worker.on("completed", (job) => console.log(`[worker] checked ${job.data.monitorId}`));
worker.on("failed", (job, err) => console.error(`[worker] job failed:`, err.message));

process.on("SIGINT", async () => {
  await worker.close();
  await mongoose.disconnect();
  process.exit(0);
});
