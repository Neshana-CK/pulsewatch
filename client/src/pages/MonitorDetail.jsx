import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../api.js";
import { Badge } from "./Dashboard.jsx";

const RANGES = [{ label: "1h", hours: 1 }, { label: "24h", hours: 24 }, { label: "7d", hours: 168 }];

export default function MonitorDetail() {
  const { id } = useParams();
  const [hours, setHours] = useState(24);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      api(`/monitors/${id}/results?hours=${hours}`)
        .then((d) => !cancelled && setData(d))
        .catch((e) => !cancelled && setError(e.message));
    load();
    const t = setInterval(load, 10000);
    return () => { cancelled = true; clearInterval(t); };
  }, [id, hours]);

  if (error) return <div className="error">{error}</div>;
  if (!data) return <p className="muted">Loading…</p>;

  const { monitor, results, stats } = data;
  const chart = results.map((r) => ({
    time: new Date(r.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    latency: r.up ? r.latencyMs : null, // gap in the line when down
  }));
  const failures = results.filter((r) => !r.up).slice(-10).reverse();

  return (
    <>
      <p><Link to="/">← All monitors</Link></p>
      <div className="title-row">
        <h2>{monitor.name}</h2>
        <Badge status={monitor.active ? monitor.status : "paused"} />
      </div>
      <p className="muted">{monitor.method} {monitor.url} · every {monitor.intervalSec}s · expects {monitor.expectedStatus}</p>

      <div className="stats">
        <div className="card stat"><div className="stat-value">{stats.uptimePct != null ? `${stats.uptimePct}%` : "–"}</div><div className="muted">Uptime</div></div>
        <div className="card stat"><div className="stat-value">{stats.avgLatencyMs ?? "–"}{stats.avgLatencyMs != null && " ms"}</div><div className="muted">Avg latency</div></div>
        <div className="card stat"><div className="stat-value">{stats.p95LatencyMs ?? "–"}{stats.p95LatencyMs != null && " ms"}</div><div className="muted">p95 latency</div></div>
        <div className="card stat"><div className="stat-value">{stats.total}</div><div className="muted">Checks</div></div>
      </div>

      <div className="card">
        <div className="title-row">
          <h3>Response time</h3>
          <div className="range">
            {RANGES.map((r) => (
              <button key={r.hours} className={`btn sm ${hours === r.hours ? "" : "ghost"}`} onClick={() => setHours(r.hours)}>{r.label}</button>
            ))}
          </div>
        </div>
        {chart.length === 0 ? (
          <p className="muted">No data yet. The first check runs within seconds of creating a monitor.</p>
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={chart}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="time" minTickGap={40} />
              <YAxis unit=" ms" width={70} />
              <Tooltip />
              <Line type="monotone" dataKey="latency" stroke="#2563eb" dot={false} connectNulls={false} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="card">
        <h3>Recent failures</h3>
        {failures.length === 0 ? <p className="muted">None in this range 🎉</p> : (
          <table>
            <thead><tr><th>Time</th><th>Status</th><th>Error</th></tr></thead>
            <tbody>
              {failures.map((r) => (
                <tr key={r._id}>
                  <td>{new Date(r.createdAt).toLocaleString()}</td>
                  <td>{r.statusCode || "–"}</td>
                  <td className="muted">{r.error}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
