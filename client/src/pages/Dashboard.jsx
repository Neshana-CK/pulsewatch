import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { Badge, Icon, Stat, latencyTone, timeAgo } from "../ui.jsx";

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
      <div className="page-head">
        <div>
          <h1>Monitors</h1>
          <p className="muted">Live status of your APIs. Refreshes every 10 seconds.</p>
        </div>
      </div>

      {summary && (
        <div className="stats">
          <Stat label="Monitors" value={summary.total} icon="activity" />
          <Stat label="Up" value={summary.up} icon="check" tone="good" />
          <Stat label="Down" value={summary.down} icon="x" tone={summary.down ? "bad" : ""} />
          <Stat label="Open incidents" value={summary.openIncidents} icon="alert" tone={summary.openIncidents ? "bad" : ""} />
          <Stat label="Avg latency" value={summary.avgLatencyMs != null ? `${summary.avgLatencyMs} ms` : "–"} icon="clock" />
        </div>
      )}

      <form className="card add-form" onSubmit={addMonitor}>
        <h3>Add a monitor</h3>
        <div className="form-grid">
          <label className="field">
            <span>Name</span>
            <input placeholder="Payments API" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </label>
          <label className="field grow">
            <span>URL</span>
            <input placeholder="https://api.example.com/health" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} required />
          </label>
          <label className="field">
            <span>Check every</span>
            <select value={form.intervalSec} onChange={(e) => setForm({ ...form, intervalSec: e.target.value })}>
              <option value={10}>10 seconds</option>
              <option value={30}>30 seconds</option>
              <option value={60}>1 minute</option>
              <option value={300}>5 minutes</option>
            </select>
          </label>
          <label className="check">
            <input type="checkbox" checked={form.isPublic} onChange={(e) => setForm({ ...form, isPublic: e.target.checked })} />
            <span>Show on status page</span>
          </label>
          <button className="btn"><Icon name="plus" size={16} /> Add monitor</button>
        </div>
      </form>
      {error && <div className="error">{error}</div>}

      <div className="card flush">
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Status</th><th>Monitor</th><th>Latency</th><th>Last check</th><th /></tr>
            </thead>
            <tbody>
              {monitors.length === 0 && (
                <tr>
                  <td colSpan="5">
                    <div className="empty">
                      <span className="empty-icon"><Icon name="activity" size={26} /></span>
                      <strong>No monitors yet</strong>
                      <span className="muted">Add your first API above and its status will appear here within seconds.</span>
                    </div>
                  </td>
                </tr>
              )}
              {monitors.map((m) => (
                <tr key={m._id} className={m.active ? "" : "paused"}>
                  <td><Badge status={m.active ? m.status : "paused"} /></td>
                  <td>
                    <Link className="mon-name" to={`/monitors/${m._id}`}>{m.name}</Link>
                    <div className="mon-url">{m.url}</div>
                  </td>
                  <td>
                    {m.lastLatencyMs != null ? <span className={`lat ${latencyTone(m.lastLatencyMs)}`}>{m.lastLatencyMs} ms</span> : <span className="muted">–</span>}
                  </td>
                  <td className="muted">{timeAgo(m.lastCheckedAt)}</td>
                  <td>
                    <div className="actions">
                      <button className="btn ghost sm" onClick={() => toggle(m)}>{m.active ? "Pause" : "Resume"}</button>
                      <button className="btn danger sm" onClick={() => remove(m._id)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
