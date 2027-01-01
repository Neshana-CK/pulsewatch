import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Icon, Logo, ThemeToggle } from "../ui.jsx";

// Public page: no login. Uses plain fetch (no auth header).
export default function StatusPage() {
  const { ownerId } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = () =>
      fetch(`/api/status/${ownerId}`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Status page not found"))))
        .then(setData)
        .catch((e) => setError(e.message));
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [ownerId]);

  const shell = (children) => (
    <div className="status-shell">
      <header className="status-top">
        <Logo />
        <ThemeToggle />
      </header>
      <div className="container narrow">{children}</div>
      <footer className="status-foot muted">Powered by PulseWatch</footer>
    </div>
  );

  if (error) return shell(<div className="error">{error}</div>);
  if (!data) return shell(<p className="muted">Loading…</p>);

  const banner = {
    operational: ["All systems operational", "good", "check"],
    degraded: ["Some systems are experiencing issues", "bad", "alert"],
    unknown: ["No public services yet", "", "activity"],
  }[data.overall];

  const label = (s) => (s === "up" ? "Operational" : s === "down" ? "Outage" : "Unknown");

  return shell(
    <>
      <h1 className="status-title">Service status</h1>
      <div className={`banner ${banner[1]}`}>
        <Icon name={banner[2]} size={22} />
        {banner[0]}
      </div>

      {data.incidents.length > 0 && (
        <div className="card">
          <h3>Active incidents</h3>
          {data.incidents.map((i) => (
            <div key={i._id} className="status-incident">
              <div className="title-line">
                <strong>{i.title}</strong>
                <span className={`badge ${i.status}`}><i className="dot" />{i.status}</span>
              </div>
              <div className="muted">Since {new Date(i.startedAt).toLocaleString()}</div>
            </div>
          ))}
        </div>
      )}

      <div className="card flush">
        <div className="card-head pad"><h3>Components</h3></div>
        {data.monitors.map((m) => (
          <div key={m._id} className="status-row">
            <span className="status-name">{m.name}</span>
            <span className={`badge ${m.status}`}><i className="dot" />{label(m.status)}</span>
          </div>
        ))}
        {data.monitors.length === 0 && (
          <div className="empty compact"><span className="muted">Mark a monitor as public to show it here.</span></div>
        )}
      </div>
    </>
  );
}
