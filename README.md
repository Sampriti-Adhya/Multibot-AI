# Multi-Assistant AI Chatbot (MERN + Gemini)

A full-stack chatbot with five specialist assistants (Film, News, Finance, Fitness, Study).
Users create an account, pick an assistant, and chat in real time. Each assistant has its own personality and
guardrails and politely refuses topics outside its specialty.

**Stack:** MongoDB Atlas, Express, React (Vite), Node.js, Socket.io, Tailwind CSS, Google Gemini, JWT.

## Features

| Area | What you get |
| --- | --- |
| Assistants | 5 specialists with separate system prompts, accent colours and suggested questions |
| Guardrails | Input checks (length, prompt-injection phrases), an in-prompt "stay in your lane" rule, per-assistant refusals |
| Accounts | Register, log in, JWT sessions, passwords hashed with bcrypt, per-user chat history |
| Real-time | Socket.io streams the reply word by word; plain HTTP is used automatically if the socket is down |
| Chat history | Saved in MongoDB, listed per assistant, open or delete old chats |
| Personalisation | Light / dark / system theme, custom assistant name, default chat style |
| Chat categories | Casual, Professional, Creative, Simple, Brief (changes the tone only, never the rules) |
| Ratings | Thumbs up / down on every reply |
| Reliability | AI timeout, friendly error messages, rate limiting (15 messages per minute per user) |
| Performance | Reply cache for repeated questions, lean queries, indexes, atomic updates |
| Security | Helmet headers, CORS allow-list, input validation, bcrypt, no secrets in the browser |
| Admin | Dashboard with users, activity, reply speed, satisfaction, cache hits and refused messages |

## How this follows the 14-day plan

| Day | Topic | Where it lives |
| --- | --- | --- |
| 1 | Project setup and architecture | This repo; `docs/API.md`; `backend/src/models/` for the schema |
| 2 | Database design, auth | `models/User.js`, `models/Chat.js`, `routes/auth.js`, `middleware/auth.js` |
| 3 | AI integration | `services/gemini.js`, `POST /api/chat`, `postman/` collection |
| 4 | Chat UI with Tailwind | `frontend/src/components/ChatWindow.jsx`, `MessageBubble.jsx` |
| 5 | Loading indicators, frontend auth, history | typing dots, `AuthScreen.jsx`, `Sidebar.jsx`, `routes/chats.js` |
| 6 | Error handling, rate limits, query tuning | `utils/errors.js`, `utils/timeout.js`, `middleware/rateLimit.js`, indexes in the models |
| 7 | Testing and refinement | `backend/test/`, `docs/TESTING.md` |
| 8 | Real-time chat | `backend/src/sockets/index.js`, `frontend/src/hooks/useChat.js` |
| 9 | Personalisation, ratings, categories | `SettingsModal.jsx`, rating route, `STYLES` in `config/domains.js` |
| 10 | Security and performance | Helmet and CORS in `app.js`, `utils/validators.js`, `services/cache.js` |
| 11 | Admin panel and analytics | `routes/admin.js`, `AdminDashboard.jsx` |
| 12 | Final testing | `docs/TESTING.md` checklist |
| 13 | Deployment | `docs/DEPLOYMENT.md`, `render.yaml` |
| 14 | Documentation and future plans | This file, `docs/API.md`, the list below |

**One deliberate difference from the plan:** the frontend uses **React + Vite + Tailwind** instead of Next.js.
This project is a single-page chat app with no server-rendered pages, so Next.js would add complexity without
benefit. Login uses **JWT from the Express backend**, which works the same either way. If you later move to Next.js,
the components, `api.js` and `useChat.js` can be copied over almost unchanged.

## Architecture

```
Browser (React + Tailwind)
   |  REST  /api/*         login, chats, ratings, admin
   |  WebSocket (Socket.io) live chat: chunks stream back as the AI writes
   v
Express + Socket.io (one server, one port)
   |-- middleware: helmet, CORS, JSON limit, JWT auth, rate limit
   |-- chatService.processMessage()   <- shared by REST and WebSocket
   |       1. validate + injection check          (guardrail layer 1)
   |       2. cache lookup (first message only)
   |       3. stream from Gemini, with a timeout
   |       4. off-topic gate                       (guardrail layer 2)
   |       5. save both messages with one atomic update
   |
   |--> MongoDB Atlas   users, chats (messages are embedded in the chat)
   '--> Gemini API      replies; Google Search for News, Finance and Film
```

## Project structure

```
backend/
  src/
    index.js              starts the HTTP server, Socket.io and the database connection
    app.js                Express app: security headers, CORS, routes, error handler
    config/               env.js (settings), domains.js (assistants + styles)
    models/               User.js, Chat.js
    routes/               auth.js, chats.js, admin.js
    services/             chatService.js, gemini.js, cache.js, tokens.js
    sockets/index.js      real-time chat
    middleware/           auth.js, guardrails.js, rateLimit.js
    utils/                validators.js, errors.js, timeout.js, offTopicGate.js
  test/                   unit tests (node:test)
frontend/
  src/
    App.jsx               login gate, layout, assistant switching
    api.js, socket.js     all network calls
    context/AuthContext.jsx
    hooks/                useChat.js (all chat logic), useTheme.js
    components/           AuthScreen, Sidebar, ChatWindow, MessageBubble, SettingsModal, AdminDashboard
docs/                     API.md, DEPLOYMENT.md, TESTING.md
postman/                  importable collection for testing the API
render.yaml               one-click backend deployment (Render)
```

## Run it locally

You need Node.js 18 or newer, a free MongoDB Atlas cluster and a free Gemini API key
(from Google AI Studio).

### 1. Backend

```powershell
cd backend
copy .env.example .env      # then open .env and fill in the values
npm install
npm run dev
```

Fill in `.env`:

| Name | What it is |
| --- | --- |
| `MONGODB_URL` | Atlas connection string, with a database name at the end (for example `/ai_chatbot`) |
| `JWT_SECRET` | A long random string. Generate one: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `GEMINI_API_KEY` | Key from Google AI Studio |
| `GEMINI_MODEL` | Optional. Defaults to `gemini-2.5-flash` |
| `ADMIN_EMAILS` | Emails that become admins, comma-separated. Use the email you will register with |
| `CLIENT_ORIGIN` | Frontend address allowed by CORS. Defaults to `http://localhost:5173` |
| `AI_TIMEOUT_MS` | Optional. How long to wait for a silent AI. Defaults to 30000 |

You should see `MongoDB connected` and `Server started on http://localhost:5000`.
Check `http://localhost:5000/health` in the browser: it should show `{"ok":true,"db":true}`.

### 2. Frontend

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173, create an account (use an email listed in `ADMIN_EMAILS` to get the admin dashboard)
and start chatting. The Vite dev server forwards `/api` and the WebSocket to port 5000, so there is nothing else to set up.

### 3. Tests

```powershell
cd backend
npm test
```

## Put it on GitHub (Day 1)

```powershell
git init
git add .
git commit -m "Multi-assistant chatbot"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/ai-chatbot.git
git push -u origin main
```

`.gitignore` already keeps `node_modules` and your `.env` secrets out of the repository. Never commit `.env`.

## Deploy

Frontend on Vercel, backend on Render, database on MongoDB Atlas. Step by step in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Limitations to know about

* Messages are embedded inside each chat (200 per chat). That is simple and fast for this size. For very long chats
  or millions of messages, move messages to their own collection.
* The rate limiter and reply cache live in server memory, so they reset on restart and are not shared if you run
  several server instances. Use Redis for that.
* The login token is stored in the browser's localStorage. That is simple and works across Vercel and Render. A
  production app with sensitive data would use httpOnly cookies and refresh tokens.
* Admin charts use UTC days.

## Future plans (Day 14)

* Multilingual support (Hindi, Bengali): add a language choice that is passed into the system prompt.
* Voice input with the browser's Web Speech API, and spoken replies.
* Email verification and password reset.
* Streaming stop button and "regenerate" for the last reply.
* Export a chat as PDF or Markdown.
* A feedback form and a way to review thumbs-down replies to improve the prompts.
* Redis for the cache and rate limiter, and automated end-to-end tests (Playwright).
