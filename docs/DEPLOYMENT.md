# Deployment guide (Day 13)

Order matters: **database, then backend, then frontend** (the frontend needs the backend's address, and the backend
needs the frontend's address for CORS, so you will set one value twice).

## 1. MongoDB Atlas (production database)

You can reuse your development cluster, or create a second free cluster for production.

1. **Database Access:** create a database user with a strong password (letters and numbers only avoids URL-encoding problems).
2. **Network Access:** Render's servers use changing IP addresses, so add `0.0.0.0/0` (allow from anywhere).
   This is safe **only** because the database is protected by the strong password. Never leave a database
   without a password.
3. **Connect, Drivers:** copy the connection string and put your database name before the `?`, for example
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/ai_chatbot?retryWrites=true&w=majority`.

## 2. Backend on Render

1. Push the project to GitHub (see the README).
2. In Render: **New, Web Service**, pick your repository, and set:
   * **Root Directory:** `backend`
   * **Build Command:** `npm install`
   * **Start Command:** `npm start`
   * **Health Check Path:** `/health`

   (Or use **New, Blueprint** and Render reads `render.yaml` from the repository for you.)
3. Add these **environment variables**:

   | Name | Value |
   | --- | --- |
   | `NODE_ENV` | `production` |
   | `MONGODB_URL` | your Atlas connection string |
   | `JWT_SECRET` | a new long random string (do not reuse the development one) |
   | `GEMINI_API_KEY` | your Gemini key |
   | `GEMINI_MODEL` | `gemini-2.5-flash` |
   | `ADMIN_EMAILS` | your email |
   | `CLIENT_ORIGIN` | leave empty for now, fill in after step 3 |

4. Deploy. When the logs say `Server started`, open `https://YOUR-SERVICE.onrender.com/health`.
   You want `{"ok":true,"db":true}`.

WebSockets work on Render with no extra setup.

> **Free tier note:** a free Render service goes to sleep after about 15 minutes without traffic, and the next
> request takes up to a minute to wake it. Open the site a few minutes before a demo or presentation.

## 3. Frontend on Vercel

1. In Vercel: **Add New, Project**, import the same repository, and set:
   * **Root Directory:** `frontend`
   * **Framework Preset:** Vite (auto-detected)
2. Add these **environment variables** (use your Render address, no trailing slash):

   | Name | Value |
   | --- | --- |
   | `VITE_API_URL` | `https://YOUR-SERVICE.onrender.com/api` |
   | `VITE_SOCKET_URL` | `https://YOUR-SERVICE.onrender.com` |

3. Deploy. Vercel gives you an address like `https://your-app.vercel.app`.

## 4. Connect them (CORS)

Go back to Render, set `CLIENT_ORIGIN` to your Vercel address (for example `https://your-app.vercel.app`, no trailing
slash; separate several addresses with commas, for example to also allow your custom domain), and redeploy the backend.

Environment variables starting with `VITE_` are baked in when the frontend is **built**, so if you change them in
Vercel you must redeploy the frontend.

## 5. Check it works

* Open the Vercel address, register with the email you put in `ADMIN_EMAILS`, and send a message.
  The sidebar should show a green **Live** dot (WebSocket connected).
* Open the Admin dashboard from the sidebar.
* In the browser, press F12 and open the Console and Network tabs: there should be no red errors.

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| Browser console: "blocked by CORS policy" | `CLIENT_ORIGIN` on Render does not exactly match your Vercel address (check `https`, spelling and the trailing slash), or you did not redeploy the backend |
| Everything says "Can't reach the server" | `VITE_API_URL` is missing or wrong (it must end in `/api`), or the frontend was not redeployed after you set it |
| Sidebar shows "Standard" instead of "Live" | `VITE_SOCKET_URL` is missing or wrong. Chat still works over plain HTTP, just without live streaming |
| Server crashes on start with a Config error | `MONGODB_URL` or `JWT_SECRET` is missing in Render's environment |
| `MongoDB error` in the Render logs | Atlas Network Access does not include `0.0.0.0/0`, or the password in the URL has special characters that need URL-encoding |
| First request takes a minute | Render free tier waking up from sleep |
| "Gemini API key is missing or invalid" | `GEMINI_API_KEY` is wrong or missing on Render |

## Cost and safety checklist

* Free tiers cover this project: Atlas M0, Render free web service, Vercel hobby, Gemini free quota.
* Keep `.env` out of Git, and never put `GEMINI_API_KEY` or `JWT_SECRET` in frontend code or in `VITE_` variables.
* If the Gemini key ever leaks, delete it in Google AI Studio and create a new one.
