# PulseWatch: API Monitoring & Incident Management Platform

Monitor APIs, detect downtime, track response times, and notify developers when services fail.

A full-stack platform that continuously checks your API endpoints, detects outages, opens incidents automatically, and publishes a public status page.

> New to this stack? Read **[GUIDE.md](GUIDE.md)** for a complete step-by-step walkthrough from an empty folder.
> Want it online? **[DEPLOY.md](DEPLOY.md)** deploys it for free (MongoDB Atlas + Render + Vercel).

**Live demo:** _add your Vercel link here after deploying_

**Stack:** React (Vite) · Node.js · Express · MongoDB (Mongoose) · Redis (BullMQ, caching, locks)

## Features

- **Monitors**: add HTTP(S) endpoints with a check interval and expected status code; pause/resume/delete
- **Distributed scheduling**: BullMQ repeatable jobs in Redis; a separate worker process runs checks (10 concurrent)
- **Alerting with flap protection**: an incident opens only after N consecutive failures (default 3)
- **Incident lifecycle**: `triggered → acknowledged → resolved`, auto-resolve on recovery, timeline with notes
- **Notifications**: Slack webhook (optional) plus console log
- **Analytics**: uptime %, average and p95 latency, response-time chart (1h / 24h / 7d)
- **Public status page**: unauthenticated page that exposes only monitors marked "Public"
- **Security**: JWT auth, bcrypt password hashing, per-user data isolation, **SSRF protection** (blocks private/internal IPs), request body size limit
- **Data hygiene**: MongoDB TTL index auto-deletes old check results; Redis caches the dashboard summary (15 s)

## Architecture

```
React dashboard ──► Express API ──► MongoDB (users, monitors, results, incidents)
                        │  ▲
                        ▼  │ cache + locks
                      Redis ◄──── BullMQ queue ◄── Worker (runs checks, saves results,
                                                    evaluates alert rules, opens/resolves incidents,
                                                    sends Slack notifications)
```

The API and the worker are separate processes: the API stays fast and the worker can be scaled horizontally (run more worker instances; Redis distributes the jobs).

## Run locally

Prerequisites: Node.js 18+ and Docker (or local MongoDB + Redis).

```bash
# 1. Start MongoDB and Redis
docker compose up -d

# 2. Backend (API + worker)
cd server
cp .env.example .env       # set ALLOW_PRIVATE_TARGETS=true if you want to monitor localhost
npm install
npm run dev                # starts API (:4000) and worker together

# 3. Frontend (new terminal)
cd client
npm install
npm run dev                # http://localhost:5173
```

Register an account, then add a monitor such as `https://api.github.com`. To see an incident, add a monitor with an unreachable URL (for example `https://httpstat.us/500` with expected status 200) and wait for 3 failed checks. Set the interval to 10 s to see it quickly.

## API reference

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | Returns JWT |
| GET/POST | `/api/monitors` | List / create |
| PUT/DELETE | `/api/monitors/:id` | Update / delete |
| GET | `/api/monitors/summary` | Cached dashboard stats |
| GET | `/api/monitors/:id/results?hours=24` | Check history and stats |
| GET | `/api/incidents?status=` | List incidents |
| POST | `/api/incidents/:id/ack`, `/resolve`, `/comment` | Lifecycle actions |
| GET | `/api/status/:ownerId` | Public status page data |
| GET | `/api/health` | Mongo and Redis health |

## Design decisions (good interview talking points)

1. **Why a queue instead of `setInterval`?** Timers die with the process and can't be shared across servers. BullMQ persists schedules in Redis, survives restarts, and lets multiple workers share the load. The worker re-syncs schedulers on startup in case Redis was wiped.
2. **Why N consecutive failures?** One failed request is often network noise. Requiring 3 reduces false alerts, the main reason people abandon monitoring tools.
3. **Why a Redis lock when opening incidents?** With several workers, two could detect the threshold at the same moment and create duplicate incidents. `SET NX EX` makes it atomic.
4. **Why a TTL index?** Check results grow without bound (1 per monitor per interval). MongoDB deletes expired documents automatically.
5. **SSRF:** users supply URLs that the server fetches. Without validation, someone could target `http://169.254.169.254` (cloud metadata) or internal services. We resolve DNS and reject private ranges.

## Known limitations and next steps

- Redirects are followed without re-validating each hop (DNS-rebinding and redirect-based SSRF are not fully closed)
- Add multi-region probes and require failure from several regions before alerting
- Escalation policies and on-call schedules; email/SMS channels
- Response body/JSON assertions, SSL certificate expiry checks, heartbeat (cron) monitors
- Push updates over WebSockets (Socket.IO + Redis adapter) instead of 10 s polling
- Unit/integration tests (Jest + Supertest + mongodb-memory-server), CI with GitHub Actions
- Deploy: Render/Railway (API + worker), MongoDB Atlas, Upstash Redis, Vercel/Netlify (client)
