# Deploy PulseWatch for free

Result: a public link such as `https://pulsewatch-yourname.vercel.app` that recruiters can open.

```
Browser ──► Vercel (React site)
                │  /api/* is forwarded by vercel.json
                ▼
          Render Web Service (Express API + check worker in ONE process)
                │                       │
                ▼                       ▼
        MongoDB Atlas (M0)      Render Key Value (Redis)
```

| Piece | Service | Cost |
|---|---|---|
| Database | MongoDB Atlas, M0 cluster | Free |
| Queue / cache | Render Key Value, Free plan | Free |
| API + worker | Render Web Service, Free plan | Free |
| Website | Vercel, Hobby plan | Free |

**Why the worker runs inside the API:** Render has no free background workers, so `RUN_WORKER_IN_API=true` makes the API process run the checks too. Locally you still run them as two processes.

**Why Render Key Value and not Upstash:** BullMQ talks to Redis constantly, even when idle. Upstash's free plan allows 500,000 commands a month, which a queue can use up quickly. Render's free Key Value has no command limit.

## Free-tier limits you should know (say this honestly in interviews)

- A free Render web service **sleeps after 15 minutes without traffic** and takes about a minute to wake. While asleep, **no checks run**. Step 6 keeps it awake.
- Free Key Value is **in memory only** (25 MB) and Render may restart it at any time, which erases its data. PulseWatch copes: it re-creates every schedule on start-up and again every 5 minutes. Your monitors and history live in MongoDB, so nothing important is lost.
- Render gives 750 free instance hours a month. One always-on service uses about 744 hours in a 31-day month, so keep to one free web service.
- Limits change. Check render.com/docs/free if something behaves differently.

---

## Step 0: Put the latest code on GitHub

1. Extract `PulseWatch-update.zip` into `Downloads\PulseWatch-project\` and choose **Replace the files in the destination**. Your `.env` and `.git` folders are not touched.
2. In the terminal, inside the `pulsewatch` folder:
   ```powershell
   git add .
   git commit -m "New UI, dark mode and deployment config"
   git push
   ```

## Step 1: MongoDB Atlas (database)

1. Sign up at **mongodb.com/atlas** and create a **free M0** cluster. Pick a region near you, for example **Singapore**.
2. **Database Access** > Add New Database User. Choose a username and a password made of letters and numbers only (symbols need URL-encoding). Save them.
3. **Network Access** > Add IP Address > **Allow access from anywhere** (`0.0.0.0/0`). Render's free plan has no fixed IP address, so this is required. Your database is still protected by the username and password.
4. **Database** > your cluster > **Connect** > **Drivers**. Copy the connection string. It looks like:
   ```
   mongodb+srv://USER:<password>@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority
   ```
   Replace `<password>` with your password and add the database name `pulsewatch` after `.net/`:
   ```
   mongodb+srv://USER:YOURPASSWORD@cluster0.abcde.mongodb.net/pulsewatch?retryWrites=true&w=majority
   ```
   This is your `MONGO_URI`.

## Step 2: Render Key Value (Redis)

1. Sign up at **render.com** with your GitHub account.
2. **New +** > **Key Value**. Name it `pulsewatch-redis`, pick the **same region as your API** (Singapore), plan **Free**, then **Create**.
3. On its page, copy the **Internal** connection URL (it starts with `redis://`). This is your `REDIS_URL`. The internal URL only works from other Render services in the same region, which is what we want.

## Step 3: Render Web Service (API + worker)

1. **New +** > **Web Service** > connect your `pulsewatch` GitHub repo.
2. Fill in:

   | Field | Value |
   |---|---|
   | Name | `pulsewatch-api` (it becomes part of your URL) |
   | Region | Same as Key Value (Singapore) |
   | Branch | `main` |
   | Root Directory | `server` |
   | Runtime | Node |
   | Build Command | `npm install` |
   | Start Command | `npm start` |
   | Instance Type | **Free** |

3. Under **Environment Variables** add:

   | Key | Value |
   |---|---|
   | `MONGO_URI` | your Atlas string from Step 1 |
   | `REDIS_URL` | the Internal URL from Step 2 |
   | `JWT_SECRET` | a long random string (see below) |
   | `RUN_WORKER_IN_API` | `true` |
   | `ALLOW_PRIVATE_TARGETS` | `false` |
   | `SLACK_WEBHOOK_URL` | optional |

   Generate a secret in your terminal:
   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
4. Under **Advanced**, set **Health Check Path** to `/api/health`.
5. Click **Create Web Service**. The first build takes a few minutes.
6. In the **Logs**, wait for:
   ```
   [api] MongoDB connected
   [api] listening on :10000
   [worker] synced 0 scheduler(s)
   [api] check worker running inside the API process
   ```
   (The port number may differ.) You might see a BullMQ warning about the Redis eviction policy. It is harmless for a demo.
7. Copy your service URL, for example `https://pulsewatch-api-x1y2.onrender.com`, and open `https://pulsewatch-api-x1y2.onrender.com/api/health`. You should see `{"mongo":true,"redis":true}`.

## Step 4: Vercel (website)

1. Open `client/vercel.json` and replace `YOUR-API-NAME.onrender.com` with your real Render host (no `https://`, no trailing slash):
   ```json
   "destination": "https://pulsewatch-api-x1y2.onrender.com/api/:path*"
   ```
2. Push the change:
   ```powershell
   git add .
   git commit -m "Point Vercel to the Render API"
   git push
   ```
3. Sign up at **vercel.com** with GitHub. **Add New...** > **Project** > import `pulsewatch`.
4. Set **Root Directory** to `client` (click Edit). Vercel detects Vite automatically (build `npm run build`, output `dist`). Click **Deploy**.
5. Open the `*.vercel.app` link. Register an account and add a monitor.

The browser only talks to Vercel. Vercel forwards `/api/...` to Render, so you don't need CORS settings or an API URL inside the React code.

## Step 5: Check everything

- [ ] Register and log in on the Vercel link
- [ ] Add `https://api.github.com` at 10s: it turns **up** within about 20 seconds
- [ ] Add a monitor that fails and watch an incident open
- [ ] Refresh the page on `/incidents`: it should not show a 404
- [ ] Tick **Show on status page** and open the **Status page** link

## Step 6: Keep it awake (important)

The worker lives inside the API, so when Render puts the API to sleep, monitoring stops. Any incoming request resets the 15-minute timer.

1. Create a free account at **uptimerobot.com**.
2. **Add New Monitor**: type **HTTP(s)**, URL `https://pulsewatch-api-x1y2.onrender.com/api/health`, interval **5 minutes**.

UptimeRobot now keeps your service awake, and it shows a nice story for your CV: one monitoring tool watching another.

## Step 7: Finish

- Put the Vercel link in `README.md` under **Live demo**, and push.
- Add it to your CV and LinkedIn next to the GitHub link.
- Anyone can register on a public demo, so never monitor private URLs or put real secrets in it.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Render build: "Could not read package.json" | **Root Directory** must be `server` |
| Logs: `MongoServerSelectionError` | Atlas **Network Access** needs `0.0.0.0/0`; check the password and that the URI includes `/pulsewatch` |
| Logs: Redis `ECONNREFUSED` or timeout | `REDIS_URL` must be the **Internal** URL, and Key Value and API must be in the same region |
| `/api/health` shows `"redis":false` | Same as above; wait a minute after Key Value is created |
| Vercel site loads but login says "Request failed" or 404 | `vercel.json` still has the placeholder host, or you didn't push the change |
| Refreshing `/incidents` gives 404 | The `vercel.json` catch-all rewrite is missing; keep both rules, API rule first |
| Monitors stay "unknown" | Logs must show `check worker running inside the API process`; set `RUN_WORKER_IN_API=true` |
| First load takes about a minute | Render free cold start; Step 6 prevents it |
| Monitors stop after a while | Service went to sleep; set up UptimeRobot (Step 6) |
