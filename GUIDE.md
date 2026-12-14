# PulseWatch: Complete Project Guide (from zero to deployed)

**One-line description (use on your CV/LinkedIn):**
Monitors APIs, detects downtime, tracks response times, and notifies developers when services fail.

---

## Part 0: What you are building

| Requirement | Where it lives in the code |
|---|---|
| Monitor APIs | `server/src/services/checker.js` (HTTP check), `server/src/queue.js` (scheduling) |
| Detect downtime | `server/src/services/alerting.js` (3 consecutive failures = down) |
| Track response times | `CheckResult` model, `routes/monitors.js` (`/results`: avg, p95), chart in `MonitorDetail.jsx` |
| Notify developers | `alerting.js` `notify()` sends Slack messages and logs to the console |
| Incident management | `models/Incident.js`, `routes/incidents.js`, `pages/Incidents.jsx` |
| Public status page | `routes/status.js`, `pages/StatusPage.jsx` |

**Flow of one check:**

```
BullMQ (Redis) fires job every N seconds
   -> Worker loads monitor from MongoDB
   -> checker.js calls the URL (with SSRF protection, timeout)
   -> result saved to MongoDB (CheckResult)
   -> alerting.js updates the monitor's status
        - failures >= 3  -> create Incident + Slack alert
        - success        -> auto-resolve open Incident
   -> React dashboard polls the API and shows it
```

---

## Part 1: Install the tools

1. **Node.js 18 or newer** (https://nodejs.org). Check with `node -v` and `npm -v`.
2. **Git** (https://git-scm.com).
3. **Docker Desktop** (easiest way to run MongoDB and Redis). Alternative: install MongoDB Community and Redis yourself, or use free MongoDB Atlas and Upstash Redis accounts.
4. **VS Code** with the extensions: ESLint, MongoDB for VS Code, REST Client (or install Postman/Insomnia).

---

## Part 2: Run the finished project first (15 minutes)

Seeing it work first makes the rest easier to understand.

```bash
cd pulsewatch
docker compose up -d            # starts MongoDB (27017) and Redis (6379)

cd server
cp .env.example .env            # Windows: copy .env.example .env
npm install
npm run dev                     # API on :4000 + worker running

# new terminal
cd pulsewatch/client
npm install
npm run dev                     # open http://localhost:5173
```

Try it:
1. Register an account.
2. Add monitor `GitHub API`, URL `https://api.github.com`, every 10s. It turns **up** within seconds.
3. Add monitor `Broken`, URL `https://httpstat.us/500`, every 10s. After 3 failures (about 30s) it turns **down** and an incident appears on the **Incidents** page.
4. Click **Acknowledge**, add a timeline note, then **Resolve**.
5. Tick **Public** on a monitor and open **Public status page** (top bar).

To get Slack alerts: create a Slack app with an *Incoming Webhook* and put the URL in `SLACK_WEBHOOK_URL` in `server/.env`, then restart.

---

## Part 3: Learn it by rebuilding it, step by step

Do this in a fresh folder. Each step ends with something you can test. Compare with the finished code when you get stuck. Typing it yourself is what lets you explain it in an interview.

### Step 1: Backend skeleton and first route
```bash
mkdir mywatch && cd mywatch && mkdir server && cd server
npm init -y
npm i express mongoose cors dotenv
```
Set `"type": "module"` in `package.json`. Create `src/index.js` with an Express app, `express.json()`, and `GET /api/health`. Test: `curl localhost:4000/api/health`.

**Learn:** what middleware is, what `req`/`res` are.

### Step 2: Connect MongoDB and create the Monitor model
Copy the idea of `models/Monitor.js`: name, url, intervalSec, expectedStatus, status, timestamps. Connect with `mongoose.connect(process.env.MONGO_URI)`.

**Learn:** schemas, models, documents, `_id`, `required`, `default`, `enum`.

### Step 3: Monitor CRUD
Routes: `GET /`, `POST /`, `PUT /:id`, `DELETE /:id`. Test with REST Client or Postman.

**Learn:** REST verbs and status codes (201, 400, 404, 204), input validation, why you never trust `req.body` blindly (see the `pick()` whitelist in `routes/monitors.js`).

### Step 4: Authentication (JWT)
Add `User` model, `/auth/register` and `/auth/login`, `bcryptjs` to hash passwords, `jsonwebtoken` to sign tokens, and `requireAuth` middleware. Add an `owner` field to monitors and filter every query by `owner: req.userId`.

**Learn:** hashing vs encryption, why login errors are identical for wrong email and wrong password, how a Bearer token travels in the `Authorization` header, per-user data isolation (stops user A from reading user B's data).

### Step 5: The checker function
Write `runCheck(monitor)` using built-in `fetch` with `AbortSignal.timeout`. Return `{ up, statusCode, latencyMs, error }`. Test it from a small script first.

**Learn:** async/await, try/catch, timeouts, measuring time with `Date.now()`.

### Step 6: Store results (CheckResult) and use a TTL index
Create the `CheckResult` model with an index on `{ monitor, createdAt }` and a TTL index on `createdAt`.

**Learn:** why indexes matter for "latest N results for monitor X", and how TTL keeps storage bounded.

### Step 7: Redis and the BullMQ queue
```bash
npm i bullmq ioredis
```
Create `queue.js` with `upsertJobScheduler` (one repeating job per monitor). Create `worker.js` as a **separate process** that consumes jobs, runs `runCheck`, and saves the result. When a monitor is created, call `scheduleMonitor`.

**Learn:** why `setInterval` is not good enough (dies on restart, cannot be shared across servers), what a queue and worker are, why `maxRetriesPerRequest: null` is required for BullMQ.

### Step 8: Alert logic and incidents
Create `Incident` model and `alerting.js`:
- failure -> increment `consecutiveFailures`
- at threshold -> status `down`, create incident (once), notify
- success -> reset counter, status `up`, resolve open incident

Use a Redis lock (`SET key 1 EX 30 NX`) so two workers cannot create duplicates.

**Learn:** flap protection, deduplication, race conditions and atomic operations.

### Step 9: Incident routes (acknowledge, resolve, comment)
State machine: `triggered -> acknowledged -> resolved`. Reject invalid transitions with `409`.

**Learn:** state machines, timeline/audit logs.

### Step 10: Results and stats endpoint
`GET /monitors/:id/results?hours=24` returns results and computes uptime %, average, and **p95** latency.

**Learn:** what a percentile is and why p95 says more than the average. Also see the Redis-cached `/summary` (15 s TTL) as an example of caching.

### Step 11: Frontend with Vite and React
```bash
npm create vite@latest client -- --template react
cd client && npm i react-router-dom recharts
```
Add a dev proxy in `vite.config.js` (`/api` -> `http://localhost:4000`). Build in this order:
1. `api.js` helper that attaches the JWT
2. Login/Register page
3. Dashboard (stats cards, add-monitor form, table, polling every 10 s)
4. Monitor detail page with a Recharts line chart
5. Incidents page with timeline
6. Public status page (no auth)

**Learn:** components, props, `useState`, `useEffect` (and its cleanup function), controlled forms, React Router, protected routes.

### Step 12: Security pass (very good interview material)
- **SSRF protection** in `checker.js`: resolve DNS and block private ranges (127.x, 10.x, 192.168.x, 169.254.x). Users give your server URLs to call, so without this they could probe your internal network or cloud metadata.
- Body size limit, input whitelisting, bcrypt, JWT expiry, secrets only in `.env`.

---

## Part 4: Test it

### Manual test checklist
- [ ] Register, log in, log out; wrong password shows an error
- [ ] Create monitor with a bad URL (`not-a-url`) shows a validation error
- [ ] Monitor `http://localhost:4000/api/health` is **blocked** unless `ALLOW_PRIVATE_TARGETS=true` (this proves SSRF protection works)
- [ ] Healthy monitor shows up and latency chart fills in
- [ ] Failing monitor opens exactly **one** incident after 3 failures
- [ ] Stop and restart the worker: schedules continue
- [ ] Pause a monitor: checks stop; resume: checks restart
- [ ] Second user cannot see first user's monitors

### Simulate an outage yourself
Run a tiny local server you can switch on and off, with `ALLOW_PRIVATE_TARGETS=true`:
```js
// fake-api.js  ->  node fake-api.js
import http from "node:http";
let healthy = true;
http.createServer((req, res) => {
  if (req.url === "/toggle") { healthy = !healthy; return res.end(`healthy=${healthy}\n`); }
  res.statusCode = healthy ? 200 : 500; res.end("ok");
}).listen(5000);
```
Monitor `http://localhost:5000/`, then open `http://localhost:5000/toggle` to break it and again to fix it. Watch the incident open and auto-resolve. Great for a demo video.

### Automated tests (add these to stand out)
```bash
npm i -D jest supertest mongodb-memory-server
```
Start with: the `isPrivateIp` function, the alert rule (3 failures opens one incident, success resolves), and auth routes.

---

## Part 5: Put it on GitHub

```bash
git init
git add .
git commit -m "Initial commit: PulseWatch"
# create an empty repo on github.com, then:
git remote add origin https://github.com/<you>/pulsewatch.git
git branch -M main
git push -u origin main
```
Make sure `.env` is **not** committed (it is in `.gitignore`). Commit in small steps with clear messages, because recruiters read your history.

Add to the repo: 3-4 screenshots (dashboard, detail chart, incident timeline, status page) in the README, and a 1-2 minute demo GIF or video.

---

## Part 6: Deploy it (free tiers)

| Piece | Service |
|---|---|
| MongoDB | MongoDB Atlas (free M0) |
| Redis | Upstash Redis (free) |
| API | Render or Railway: build `npm install`, start `npm start` |
| Worker | Second service on the same platform: start `npm run worker` |
| Frontend | Vercel or Netlify: root `client`, build `npm run build`, output `dist` |

Set environment variables on each service (`MONGO_URI`, `REDIS_URL`, `JWT_SECRET`, `SLACK_WEBHOOK_URL`). Because the client calls `/api/...`, either add a rewrite rule to your API URL on the frontend host, or change `api.js` to use `import.meta.env.VITE_API_URL`. Also restrict `cors()` to your frontend domain.

Free tiers sleep when idle; the worker may need a paid or always-on instance for real monitoring. Mention this honestly in your README.

---

## Part 7: Improvements, in priority order

1. **Tests + GitHub Actions CI** (shows professionalism)
2. **Email notifications** (Nodemailer or Resend)
3. **Live updates** with Socket.IO instead of polling
4. **Response body / JSON assertions** and custom headers
5. **SSL certificate expiry** monitor
6. **Heartbeat (cron) monitors**: your job pings a URL; alert if it goes silent
7. **Docker**: add Dockerfiles for server and client, run everything with `docker compose up`
8. **Role-based teams**, on-call and escalation policies
9. **Multi-region checks** (alert only if several regions fail)

Pick two or three and finish them well, rather than starting all of them.

---

## Part 8: CV and LinkedIn text

**Project title:** PulseWatch: API Monitoring & Incident Management Platform

**Bullets (adjust to what you actually built):**
- Built a full-stack platform (React, Node.js, Express, MongoDB, Redis) that monitors APIs, detects downtime, tracks response times, and notifies developers when services fail.
- Implemented distributed job scheduling with BullMQ/Redis and a separate worker process, so checks survive restarts and scale horizontally.
- Designed alert logic with flap protection (3 consecutive failures) and Redis locks to prevent duplicate incidents; automatic incident resolution on recovery.
- Built an incident lifecycle (triggered, acknowledged, resolved) with timeline, plus Slack webhook notifications and a public status page.
- Added uptime and p95 latency analytics with Recharts, MongoDB TTL retention, Redis caching, JWT auth, and SSRF protection.

---

## Part 9: Interview questions you should be able to answer

1. **Why did you separate the API and the worker?** Independent scaling and failure isolation; a slow check never slows API responses.
2. **Why BullMQ instead of `setInterval`/cron?** Persistence, retries, multiple workers, no duplicate runs, survives restarts.
3. **How do you avoid false alerts?** Require N consecutive failures; timeouts; (next step) multi-region confirmation.
4. **How do you prevent duplicate incidents with several workers?** Redis `SET NX EX` lock plus a check for an existing open incident.
5. **What is SSRF and how did you handle it?** Server-side request forgery; DNS resolution and private-range blocking. Limitation: redirects are not re-validated (say this yourself, it shows maturity).
6. **Why p95 instead of average latency?** Averages hide slow tails that real users feel.
7. **How does your data not grow forever?** TTL index on check results.
8. **How would you scale to 100k monitors?** More workers, shard queues, move results to a time-series DB (TimescaleDB/ClickHouse or Mongo time-series collections), batch writes.
9. **How is auth implemented and what are its weaknesses?** JWT in localStorage is exposed to XSS; options are httpOnly cookies and refresh tokens.
10. **What would you do next?** Pick from Part 7 and explain why.

---

## Part 10: Study plan (about 4 weeks if you are new)

| Week | Focus | Output |
|---|---|---|
| 1 | JS (async/await), Node, Express, MongoDB basics | Steps 1-4 |
| 2 | Redis, BullMQ, checker, alerting | Steps 5-9 |
| 3 | React, charts, all pages | Steps 10-11 |
| 4 | Security, tests, GitHub, deploy, README with screenshots | Parts 4-6 |

**Resources:** javascript.info, react.dev/learn, expressjs.com, MongoDB University (free), Redis University (free), docs.bullmq.io.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `ECONNREFUSED 27017` or `6379` | `docker compose up -d`, then `docker ps` to confirm both containers run |
| Monitors stay "unknown" | The worker is not running. Use `npm run dev` (runs both) or `npm run worker` in a second terminal |
| "Blocked: URL resolves to a private address" | Intended. For local testing set `ALLOW_PRIVATE_TARGETS=true` in `.env`, restart |
| 401 after login | Token expired or `JWT_SECRET` changed; log in again |
| Blank page / network errors in browser | API not running on :4000, or the Vite proxy was edited |
| Works locally, fails after deploy | Missing env vars on the **worker** service, or CORS / API URL not set for the frontend |
