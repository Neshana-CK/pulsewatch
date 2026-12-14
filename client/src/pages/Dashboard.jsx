import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";

const EMPTY = { name: "", url: "https://", intervalSec: 60, expectedStatus: 200, isPublic: false };

export default function Dashboard() {
  const [monitors, setMonitors] = useState([]);
  const [summary, setSummary] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [m, s] = await Promise.all([api("/monitors"), api("/monitors/summary")]);
      setMonitors(m);
      setSummary(s);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  // Poll every 10s so status changes appear without a refresh
  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [load]);

  async function addMonitor(e) {
    e.preventDefault();
    setError("");
    try {
      await api("/monitors", {
        method: "POST",
        body: { ...form, intervalSec: Number(form.intervalSec), expectedStatus: Number(form.expectedStatus) },
      });
      setForm(EMPTY);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(id) {
    if (!confirm("Delete this monitor and its history?")) return;
    await api(`/monitors/${id}`, { method: "DELETE" });
    load();
  }

  async function toggle(m) {
    await api(`/monitors/${m._id}`, { method: "PUT", body: { active: !m.active } });
    load();
  }

  return (
    <>
      {summary && (
        <div className="stats">
          <Stat label="Monitors" value={summary.total} />
          <Stat label="Up" value={summary.up} tone="good" />
          <Stat label="Down" value={summary.down} tone={summary.down ? "bad" : undefined} />
          <Stat label="Open incidents" value={summary.openIncidents} tone={summary.openIncidents ? "bad" : undefined} />
          <Stat label="Avg latency" value={summary.avgLatencyMs != null ? `${summary.avgLatencyMs} ms` : "–"} />
        </div>
      )}

      <form className="card row-form" onSubmit={addMonitor}>
        <input placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        <input className="grow" placeholder="https://api.example.com/health" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} required />
        <label className="inline">Every
          <select value={form.intervalSec} onChange={(e) => setForm({ ...form, intervalSec: e.target.value })}>
            <option value={10}>10s</option>
            <option value={30}>30s</option>
            <option value={60}>1 min</option>
            <option value={300}>5 min</option>
          </select>
        </label>
        <label className="inline">
          <input type="checkbox" checked={form.isPublic} onChange={(e) => setForm({ ...form, isPublic: e.target.checked })} /> Public
        </label>
        <button className="btn">Add monitor</button>
      </form>
      {error && <div className="error">{error}</div>}

      <div className="card">
        <table>
          <thead>
            <tr><th>Status</th><th>Name</th><th>URL</th><th>Latency</th><th>Last check</th><th /></tr>
          </thead>
          <tbody>
            {monitors.length === 0 && (
              <tr><td colSpan="6" className="muted center">No monitors yet. Add one above.</td></tr>
            )}
            {monitors.map((m) => (
              <tr key={m._id} className={m.active ? "" : "paused"}>
                <td><Badge status={m.active ? m.status : "paused"} /></td>
                <td><Link to={`/monitors/${m._id}`}>{m.name}</Link></td>
                <td className="muted url">{m.url}</td>
                <td>{m.lastLatencyMs != null ? `${m.lastLatencyMs} ms` : "–"}</td>
                <td className="muted">{m.lastCheckedAt ? new Date(m.lastCheckedAt).toLocaleTimeString() : "–"}</td>
                <td className="actions">
                  <button className="btn ghost sm" onClick={() => toggle(m)}>{m.active ? "Pause" : "Resume"}</button>
                  <button className="btn danger sm" onClick={() => remove(m._id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Stat({ label, value, tone }) {
  return (
    <div className={`card stat ${tone || ""}`}>
      <div className="stat-value">{value}</div>
      <div className="muted">{label}</div>
    </div>
  );
}

export function Badge({ status }) {
  return <span className={`badge ${status}`}>{status}</span>;
}
