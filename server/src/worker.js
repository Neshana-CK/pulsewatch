import mongoose from "mongoose";
import { config } from "./config.js";
import { startWorker } from "./workerCore.js";

// Standalone worker process (used locally with `npm run dev` / `npm run worker`).
await mongoose.connect(config.mongoUri);
console.log("[worker] MongoDB connected");

const worker = await startWorker();

async function shutdown() {
  await worker.close();
  await mongoose.disconnect();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
