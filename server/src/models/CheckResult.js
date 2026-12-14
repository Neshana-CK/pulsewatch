import mongoose from "mongoose";
import { config } from "../config.js";

const checkResultSchema = new mongoose.Schema({
  monitor: { type: mongoose.Schema.Types.ObjectId, ref: "Monitor", required: true },
  up: { type: Boolean, required: true },
  statusCode: Number,
  latencyMs: Number,
  error: String,
  // TTL index below deletes old rows automatically so the collection stays small.
  createdAt: { type: Date, default: Date.now },
});

// Fast "latest results for monitor X" queries
checkResultSchema.index({ monitor: 1, createdAt: -1 });
// Auto-expire raw results
checkResultSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: config.checkRetentionDays * 24 * 60 * 60 }
);

export const CheckResult = mongoose.model("CheckResult", checkResultSchema);
