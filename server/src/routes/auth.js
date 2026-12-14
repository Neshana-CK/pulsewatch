import { Router } from "express";
import bcrypt from "bcryptjs";
import { User } from "../models/User.js";
import { signToken } from "../middleware/auth.js";
import { wrap } from "../utils.js";

const router = Router();

function validCredentials(body) {
  const { email, password } = body || {};
  if (typeof email !== "string" || !/^\S+@\S+\.\S+$/.test(email)) return "Valid email required";
  if (typeof password !== "string" || password.length < 8) return "Password must be at least 8 characters";
  return null;
}

router.post(
  "/register",
  wrap(async (req, res) => {
    const problem = validCredentials(req.body);
    if (problem) return res.status(400).json({ error: problem });

    const { email, password } = req.body;
    if (await User.findOne({ email })) return res.status(409).json({ error: "Email already registered" });

    const user = await User.create({ email, passwordHash: await bcrypt.hash(password, 10) });
    res.status(201).json({ token: signToken(user._id), user: { id: user._id, email: user.email } });
  })
);

router.post(
  "/login",
  wrap(async (req, res) => {
    const { email, password } = req.body || {};
    const user = await User.findOne({ email: String(email || "").toLowerCase() });
    // Same error for unknown email and wrong password (don't leak which one)
    if (!user || !(await bcrypt.compare(String(password || ""), user.passwordHash))) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    res.json({ token: signToken(user._id), user: { id: user._id, email: user.email } });
  })
);

export default router;
