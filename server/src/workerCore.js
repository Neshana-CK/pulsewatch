import { Worker } from "bullmq";
import { createRedis } from "./redis.js";
import { Monitor } from "./models/Monitor.js";
import { CheckResult } from "./models/CheckResult.js";
import { runCheck } from "./services/checker.js";
import { handleResult } from "./services/alerting.js";
import { scheduleMonitor } from "./queue.js";

// Re-create a repeating job for every active monitor.
// upsertJobScheduler is idempotent, so running this repeatedly is safe.
// It makes the system self-healing if Redis is wiped or restarted
// (free Redis tiers keep data in memory only).
async function syncSchedulers() {
  const active = await Monitor.find({ active: true });
  for (const m of active) await scheduleMonitor(m);
  return active.length;
}

// Requires an open Mongoose connection. Used by both the standalone worker
// process (src/worker.js) and the API process when RUN_WORKER_IN_API=true.
export async function startWorker() {
  console.log(`[worker] synced ${await syncSchedulers()} scheduler(s)`);
  const resync = setInterval(() => syncSchedulers().catch((e) => console.error("[worker] resync failed:", e.message)), 5 * 60 * 1000);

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
  worker.on("failed", (job, err) => console.error("[worker] job failed:", err.message));

  return {
    async close() {
      clearInterval(resync);
      await worker.close();
    },
  };
}
