import mongoose from "mongoose";

const timelineSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["triggered", "acknowledged", "comment", "resolved"], required: true },
    message: String,
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const incidentSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    monitor: { type: mongoose.Schema.Types.ObjectId, ref: "Monitor", required: true, index: true },
    title: { type: String, required: true },
    severity: { type: String, enum: ["low", "medium", "high", "critical"], default: "high" },
    status: { type: String, enum: ["triggered", "acknowledged", "resolved"], default: "triggered" },
    startedAt: { type: Date, default: Date.now },
    acknowledgedAt: Date,
    resolvedAt: Date,
    timeline: [timelineSchema],
  },
  { timestamps: true }
);

export const Incident = mongoose.model("Incident", incidentSchema);
