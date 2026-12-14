import { Router } from "express";
import { Incident } from "../models/Incident.js";
import { requireAuth } from "../middleware/auth.js";
import { wrap } from "../utils.js";

const router = Router();
router.use(requireAuth);

router.get(
  "/",
  wrap(async (req, res) => {
    const filter = { owner: req.userId };
    if (req.query.status) filter.status = req.query.status;
    const incidents = await Incident.find(filter).populate("monitor", "name url").sort({ startedAt: -1 }).limit(100);
    res.json(incidents);
  })
);

router.get(
  "/:id",
  wrap(async (req, res) => {
    const incident = await Incident.findOne({ _id: req.params.id, owner: req.userId }).populate("monitor", "name url");
    if (!incident) return res.status(404).json({ error: "Not found" });
    res.json(incident);
  })
);

router.post(
  "/:id/ack",
  wrap(async (req, res) => {
    const incident = await Incident.findOne({ _id: req.params.id, owner: req.userId });
    if (!incident) return res.status(404).json({ error: "Not found" });
    if (incident.status !== "triggered") return res.status(409).json({ error: `Already ${incident.status}` });

    incident.status = "acknowledged";
    incident.acknowledgedAt = new Date();
    incident.timeline.push({ type: "acknowledged", message: "Acknowledged by responder" });
    await incident.save();
    res.json(incident);
  })
);

router.post(
  "/:id/resolve",
  wrap(async (req, res) => {
    const incident = await Incident.findOne({ _id: req.params.id, owner: req.userId });
    if (!incident) return res.status(404).json({ error: "Not found" });
    if (incident.status === "resolved") return res.status(409).json({ error: "Already resolved" });

    incident.status = "resolved";
    incident.resolvedAt = new Date();
    incident.timeline.push({ type: "resolved", message: "Resolved manually" });
    await incident.save();
    res.json(incident);
  })
);

router.post(
  "/:id/comment",
  wrap(async (req, res) => {
    const message = String(req.body?.message || "").trim();
    if (!message) return res.status(400).json({ error: "message required" });
    const incident = await Incident.findOne({ _id: req.params.id, owner: req.userId });
    if (!incident) return res.status(404).json({ error: "Not found" });

    incident.timeline.push({ type: "comment", message });
    await incident.save();
    res.json(incident);
  })
);

export default router;
