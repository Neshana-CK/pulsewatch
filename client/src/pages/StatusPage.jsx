import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";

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

  if (error) return <div className="container"><div className="error">{error}</div></div>;
  if (!data) return <div className="container"><p className="muted">Loading…</p></div>;

  const banner = {
    operational: ["All systems operational", "good"],
    degraded: ["Some systems are experiencing issues", "bad"],
    unknown: ["No public services yet", ""],
  }[data.overall];

  return (
    <div className="container narrow">
      <h1>Service status</h1>
      <div className={`banner ${banner[1]}`}>{banner[0]}</div>

      {data.incidents.length > 0 && (
        <div className="card">
          <h3>Active incidents</h3>
          {data.incidents.map((i) => (
            <div key={i._id}>
              <strong>{i.title}</strong> <span className={`badge ${i.status}`}>{i.status}</span>
              <div className="muted">Since {new Date(i.startedAt).toLocaleString()}</div>
            </div>
          ))}
        </div>
      )}

      <div className="card">
        {data.monitors.map((m) => (
          <div key={m._id} className="status-row">
            <span>{m.name}</span>
            <span className={`badge ${m.status}`}>{m.status === "up" ? "operational" : m.status === "down" ? "outage" : "unknown"}</span>
          </div>
        ))}
        {data.monitors.length === 0 && <p className="muted">Mark a monitor as “Public” to show it here.</p>}
      </div>
    </div>
  );
}
