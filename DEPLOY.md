# Deploy for free (Neon + Render + Vercel)

Everything here uses free plans that don't need a credit card.
**If any site asks for a card, stop and don't enter one.**

```
Browser ──► Vercel (frontend, Next.js) ──► Render (backend, Spring Boot) ──► Neon (PostgreSQL)
              free Hobby plan                free web service                  free plan
```

Do the three parts **in this order**. You need the Render address for Vercel, and the Vercel address for Render.

> Before you start: merge every `step-…` branch into `main` on GitHub. Render and Vercel deploy from `main`.

---

## Part 1: Database (Neon), already done ✅

You already have a Neon database from Step 1. The live site can use the same one.
Keep your `backend/.env` file open, because you'll copy `DB_URL`, `DB_USERNAME` and `DB_PASSWORD` from it into Render.

---

## Part 2: Backend on Render (about 15 minutes, the first build is slow)

1. Go to https://render.com and click **Get Started**. Choose **GitHub** to sign up.
2. In the dashboard, click **+ New** → **Web Service**.
3. Under "Git Provider", click **GitHub** and allow Render to see **only** the `mentor-student-platform` repository.
   Then pick that repository from the list.
4. Fill in the form:

   | Field | Value |
   |---|---|
   | Name | `mentor-platform-api` (this becomes your web address) |
   | Language | **Docker** |
   | Branch | `main` |
   | Region | **Singapore** (closest to India and to your Neon database) |
   | Root Directory | `backend` |
   | Instance Type | **Free** |

5. Scroll to **Environment Variables** and click **Add Environment Variable** for each row:

   | Key | Value |
   |---|---|
   | `DB_URL` | copy from your `backend/.env` |
   | `DB_USERNAME` | copy from your `backend/.env` |
   | `DB_PASSWORD` | copy from your `backend/.env` |
   | `JWT_SECRET` | click **Generate** (Render makes a random secret for you) |
   | `FRONTEND_URL` | `http://localhost:3000` (you'll change this in Part 4) |

6. Open **Advanced** and set **Health Check Path** to `/api/health`.
7. Click **Deploy Web Service**. The first build takes about **5–10 minutes**. Wait for **"Your service is live 🎉"** in the logs.
8. At the top you'll see your address, something like `https://mentor-platform-api.onrender.com`.
   Open `https://mentor-platform-api.onrender.com/api/health/db` in your browser. You should see `"database":"UP"`.

---

## Part 3: Frontend on Vercel (about 5 minutes)

1. Go to https://vercel.com/signup, choose **Hobby**, and click **Continue with GitHub**.
2. Click **Add New…** → **Project**.
3. Find `mentor-student-platform` and click **Import**. If it's not listed, click **Adjust GitHub App Permissions** and give access to that repository.
4. Set **Root Directory**: click **Edit**, choose `frontend`, then **Continue**. The Framework Preset should say **Next.js**.
5. Open **Environment Variables** and add:

   | Key | Value |
   |---|---|
   | `NEXT_PUBLIC_API_URL` | your Render address, e.g. `https://mentor-platform-api.onrender.com` (no `/` at the end) |

6. Click **Deploy**. After about 1–2 minutes you get your site address, e.g. `https://mentor-student-platform.vercel.app`.

---

## Part 4: Connect them (2 minutes)

The backend only accepts requests from websites it knows about, so tell it your Vercel address.

1. In Render, open `mentor-platform-api` → **Environment**.
2. Edit `FRONTEND_URL` and set it to your Vercel address, plus a pattern for Vercel's preview links:
   ```
   https://mentor-student-platform.vercel.app,https://mentor-student-platform-*.vercel.app
   ```
   (Use your real Vercel address if it's different.)
3. Click **Save, rebuild, and deploy**. Wait until it shows **Live** again.

---

## Part 5: Test it live 🎉

1. Open your Vercel address on your **laptop** and sign up as a mentor. Create a session and copy the invite link.
2. Open the link on your **phone** (on mobile data, to really test two different networks) and sign up as a student.
3. Try the code editor, the chat and **Join call** on both.

## Good to know

- **The backend keeps itself awake:** free Render servers sleep after 15 minutes without a visit, so ours visits its own address every 5 minutes (`KeepAwakeJob.java`). There is nothing to set up.
- **It can still go offline sometimes:** Render may restart a free server at any time, and each deploy restarts it too. The home page shows "Waking up the free server…" if it's slow. Only a paid Render plan avoids this.
- **Keep only one free service on Render:** you get 750 free hours a month, and one always-on server uses up to 744. A second one would use up the hours, and Render would stop both until the next month.
- **Keep Render's Health Check Path as `/api/health`**, not `/api/health/db`. Render calls it every few seconds, and using the database that often would use up Neon's free hours (100 CU-hours, about 400 hours awake a month).
- **Every push to `main` deploys automatically** on both Render and Vercel.
- **Video doesn't connect on some college or office Wi-Fi networks?** Add a free TURN server: sign up at https://www.metered.ca/tools/openrelay/ (20 GB/month free), then add `NEXT_PUBLIC_TURN_CREDENTIALS_URL` in Vercel → Settings → Environment Variables and redeploy.
- **Logs:** Render → your service → **Logs** (backend errors). Vercel → your project → **Logs** (frontend).
- **Don't use Render's own free PostgreSQL:** it's deleted after 30 days. Neon's free plan doesn't expire.
