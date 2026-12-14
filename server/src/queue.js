import { Queue } from "bullmq";
import { redis } from "./redis.js";

export const checkQueue = new Queue("checks", { connection: redis });

// One repeating "job scheduler" per monitor. Updating the interval
// just upserts the same scheduler id.
export async function scheduleMonitor(monitor) {
  await checkQueue.upsertJobScheduler(
    `monitor:${monitor._id}`,
    { every: monitor.intervalSec * 1000 },
    {
      name: "check",
      data: { monitorId: String(monitor._id) },
      opts: { removeOnComplete: true, removeOnFail: 100 },
    }
  );
}

export async function unscheduleMonitor(monitorId) {
  await checkQueue.removeJobScheduler(`monitor:${monitorId}`);
}

// Run a check right now (used right after creating a monitor)
export async function runNow(monitorId) {
  await checkQueue.add(
    "check",
    { monitorId: String(monitorId) },
    { removeOnComplete: true, removeOnFail: 100 }
  );
}
