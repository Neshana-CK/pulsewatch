import { Router } from "express";
import { Monitor } from "../models/Monitor.js";
import { Incident } from "../models/Incident.js";
import { wrap } from "../utils.js";

// Public, unauthenticated status page data for one account.
// Only monitors with isPublic=true are exposed, and only safe fields.
const router = Router();

router.get(
  "/:ownerId",
  wrap(async (req, res) => {
    const monitors = await Monitor.find({ owner: req.params.ownerId, isPublic: true, active: true })
      .select("name status lastCheckedAt")
      .lean();
    const ids = monitors.map((m) => m._id);
    const incidents = await Incident.find({ monitor: { $in: ids }, status: { $ne: "resolved" } })
      .select("title status startedAt timeline")
      .lean();

    const allUp = monitors.every((m) => m.status === "up");
    res.json({
      overall: monitors.length === 0 ? "unknown" : allUp ? "operational" : "degraded",
      monitors,
      incidents,
    });
  })
);

export default router;
