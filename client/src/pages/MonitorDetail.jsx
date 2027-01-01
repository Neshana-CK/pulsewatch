import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../api.js";
import { Badge, Icon, Stat } from "../ui.jsx";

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
  const uptimeTone = stats.uptimePct == null ? "" : stats.uptimePct >= 99 ? "good" : stats.uptimePct >= 95 ? "warn" : "bad";

  return (
    <>
      <Link className="back" to="/"><Icon name="back" size={16} /> All monitors</Link>
      <div className="page-head">
        <div>
          <div className="title-line">
            <h1>{monitor.name}</h1>
            <Badge status={monitor.active ? monitor.status : "paused"} />
          </div>
          <p className="muted mono">{monitor.method} {monitor.url} · every {monitor.intervalSec}s · expects {monitor.expectedStatus}</p>
        </div>
      </div>

      <div className="stats">
        <Stat label="Uptime" value={stats.uptimePct != null ? `${stats.uptimePct}%` : "–"} icon="check" tone={uptimeTone} />
        <Stat label="Avg latency" value={stats.avgLatencyMs != null ? `${stats.avgLatencyMs} ms` : "–"} icon="clock" />
        <Stat label="p95 latency" value={stats.p95LatencyMs != null ? `${stats.p95LatencyMs} ms` : "–"} icon="zap" />
        <Stat label="Checks" value={stats.total} icon="activity" />
      </div>

      <div className="card">
        <div className="card-head">
          <h3>Response time</h3>
          <div className="segmented">
            {RANGES.map((r) => (
              <button key={r.hours} className={hours === r.hours ? "on" : ""} onClick={() => setHours(r.hours)}>{r.label}</button>
            ))}
          </div>
        </div>
        {chart.length === 0 ? (
          <div className="empty">
            <span className="empty-icon"><Icon name="clock" size={26} /></span>
            <strong>No data yet</strong>
            <span className="muted">The first check runs within seconds of creating a monitor.</span>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={chart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="latFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" style={{ stopColor: "var(--primary)", stopOpacity: 0.35 }} />
                  <stop offset="100%" style={{ stopColor: "var(--primary)", stopOpacity: 0 }} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="time" minTickGap={40} tickLine={false} axisLine={false} />
              <YAxis unit=" ms" width={72} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--text)" }}
                labelStyle={{ color: "var(--muted)" }}
              />
              <Area type="monotone" dataKey="latency" name="Latency (ms)" stroke="#4f46e5" strokeWidth={2} fill="url(#latFill)" dot={false} connectNulls={false} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="card flush">
        <div className="card-head pad"><h3>Recent failures</h3></div>
        {failures.length === 0 ? (
          <div className="empty compact"><span className="muted">No failures in this time range.</span></div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Time</th><th>Status code</th><th>Error</th></tr></thead>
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
          </div>
        )}
      </div>
    </>
  );
}
