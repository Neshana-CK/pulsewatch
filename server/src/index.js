import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import { config } from "./config.js";
import { redis } from "./redis.js";
import authRoutes from "./routes/auth.js";
import monitorRoutes from "./routes/monitors.js";
import incidentRoutes from "./routes/incidents.js";
import statusRoutes from "./routes/status.js";

const app = express();
app.use(cors());
app.use(express.json({ limit: "100kb" }));

app.get("/api/health", async (_req, res) => {
  const mongo = mongoose.connection.readyState === 1;
  const redisOk = redis.status === "ready";
  res.status(mongo && redisOk ? 200 : 503).json({ mongo, redis: redisOk });
});

app.use("/api/auth", authRoutes);
app.use("/api/monitors", monitorRoutes);
app.use("/api/incidents", incidentRoutes);
app.use("/api/status", statusRoutes);

// Central error handler
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err.name === "CastError") return res.status(404).json({ error: "Not found" });
  if (err.name === "ValidationError") return res.status(400).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

await mongoose.connect(config.mongoUri);
console.log("[api] MongoDB connected");
app.listen(config.port, () => console.log(`[api] listening on :${config.port}`));

// Free hosting has no background workers, so the API process can run the
// check worker itself. Locally we keep them as two processes.
if (config.runWorkerInApi) {
  const { startWorker } = await import("./workerCore.js");
  await startWorker();
  console.log("[api] check worker running inside the API process");
}
