import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, auth } from "../api.js";
import { Icon, Logo, ThemeToggle } from "../ui.jsx";

const FEATURES = [
  { icon: "activity", title: "Detect downtime", text: "Checks every 10 seconds with flap protection, so you only get real alerts." },
  { icon: "clock", title: "Track response times", text: "Uptime, average and p95 latency charts for every endpoint." },
  { icon: "bell", title: "Notify developers", text: "Incidents open automatically and alert your team on Slack." },
];

export default function Login() {
  const navigate = useNavigate();
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const data = await api(`/auth/${mode}`, { method: "POST", body: { email, password } });
      auth.save(data);
      navigate("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const isLogin = mode === "login";

  return (
    <div className="auth-page">
      <aside className="auth-hero">
        <Logo size={26} />
        <div>
          <h1>Know when your APIs fail, before your users do.</h1>
          <p>API monitoring and incident management for developers.</p>
          <ul className="features">
            {FEATURES.map((f) => (
              <li key={f.title}>
                <span className="feature-icon"><Icon name={f.icon} size={18} /></span>
                <div>
                  <strong>{f.title}</strong>
                  <span>{f.text}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <small>Built with React, Node.js, Express, MongoDB and Redis</small>
      </aside>

      <section className="auth-panel">
        <div className="auth-toggle"><ThemeToggle /></div>
        <form className="auth-form" onSubmit={submit}>
          <h2>{isLogin ? "Welcome back" : "Create your account"}</h2>
          <p className="muted">{isLogin ? "Log in to your dashboard." : "Start monitoring your APIs in a minute."}</p>

          <label className="field">
            <span>Email</span>
            <input type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
          </label>
          <label className="field">
            <span>Password</span>
            <input
              type="password"
              placeholder="At least 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              required
              autoComplete={isLogin ? "current-password" : "new-password"}
            />
          </label>

          {error && <div className="error">{error}</div>}
          <button className="btn lg" disabled={busy}>{busy ? "Please wait…" : isLogin ? "Log in" : "Create account"}</button>
          <button type="button" className="link" onClick={() => { setMode(isLogin ? "register" : "login"); setError(""); }}>
            {isLogin ? "Need an account? Register" : "Already have an account? Log in"}
          </button>
        </form>
      </section>
    </div>
  );
}
