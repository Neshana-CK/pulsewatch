import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";

function duration(start, end) {
  const s = Math.max(0, Math.round((new Date(end || Date.now()) - new Date(start)) / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}

export default function Incidents() {
  const [incidents, setIncidents] = useState([]);
  const [filter, setFilter] = useState("");
  const [open, setOpen] = useState(null);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setIncidents(await api(`/incidents${filter ? `?status=${filter}` : ""}`));
    } catch (err) {
      setError(err.message);
    }
  }, [filter]);

  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [load]);

  async function act(id, action, body) {
    setError("");
    try {
      await api(`/incidents/${id}/${action}`, { method: "POST", body });
      setComment("");
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <div className="title-row">
        <h2>Incidents</h2>
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">All</option>
          <option value="triggered">Triggered</option>
          <option value="acknowledged">Acknowledged</option>
          <option value="resolved">Resolved</option>
        </select>
      </div>
      {error && <div className="error">{error}</div>}
      {incidents.length === 0 && <p className="muted">No incidents. 🎉</p>}

      {incidents.map((i) => (
        <div key={i._id} className="card">
          <div className="title-row">
            <div>
              <strong>{i.title}</strong>{" "}
              <span className={`badge ${i.status}`}>{i.status}</span>{" "}
              <span className="badge sev">{i.severity}</span>
              <div className="muted">
                {i.monitor?.url} · started {new Date(i.startedAt).toLocaleString()} · {i.status === "resolved" ? `lasted ${duration(i.startedAt, i.resolvedAt)}` : `ongoing ${duration(i.startedAt)}`}
              </div>
            </div>
            <div className="actions">
              {i.status === "triggered" && <button className="btn sm" onClick={() => act(i._id, "ack")}>Acknowledge</button>}
              {i.status !== "resolved" && <button className="btn ghost sm" onClick={() => act(i._id, "resolve")}>Resolve</button>}
              <button className="btn ghost sm" onClick={() => setOpen(open === i._id ? null : i._id)}>{open === i._id ? "Hide" : "Timeline"}</button>
            </div>
          </div>

          {open === i._id && (
            <div className="timeline">
              {i.timeline.map((t, idx) => (
                <div key={idx} className={`tl ${t.type}`}>
                  <span className="tl-time">{new Date(t.at).toLocaleTimeString()}</span>
                  <span className="tl-type">{t.type}</span>
                  <span>{t.message}</span>
                </div>
              ))}
              <form
                className="row-form"
                onSubmit={(e) => { e.preventDefault(); if (comment.trim()) act(i._id, "comment", { message: comment }); }}
              >
                <input className="grow" placeholder="Add a note to the timeline…" value={comment} onChange={(e) => setComment(e.target.value)} />
                <button className="btn sm">Add</button>
              </form>
            </div>
          )}
        </div>
      ))}
    </>
  );
}
