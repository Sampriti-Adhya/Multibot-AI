# API reference

Base URL (local): `http://localhost:5000`. All bodies are JSON.

Every endpoint except `register`, `login` and `/health` needs the header:

```
Authorization: Bearer <token>
```

Errors always look like `{ "error": "Human-readable message" }`.

| Status | Meaning |
| --- | --- |
| 400 | Invalid input (the message says what is wrong) |
| 401 | Not logged in, or the token expired |
| 403 | Admins only |
| 404 | Chat or message not found (or it belongs to someone else) |
| 409 | An account with that email already exists |
| 413 | Request body too large (limit 10 KB) |
| 429 | Too many requests, see the `Retry-After` header |
| 500 | Server problem (details are only in the server log) |
| 502 / 503 / 504 | The AI failed, is overloaded, or took too long |

**Limits:** 15 chat messages per minute per user (shared by REST and WebSocket), 30 login or register attempts per
15 minutes per IP, 1000 characters per message, 200 messages per chat.

---

## Authentication

### `POST /api/auth/register`

```json
{ "name": "Asha", "email": "asha@example.com", "password": "at-least-8-chars" }
```

`201` response:

```json
{
  "token": "eyJhbGciOi...",
  "user": {
    "id": "665f...", "name": "Asha", "email": "asha@example.com", "role": "user",
    "preferences": { "theme": "system", "botName": "", "defaultStyle": "casual" }
  }
}
```

Emails listed in `ADMIN_EMAILS` get `"role": "admin"`.

### `POST /api/auth/login`

Body `{ "email", "password" }`. Same response as register. Wrong email and wrong password give the same `401` message.

### `GET /api/auth/me`

Returns `{ "user": { ... } }` for the logged-in user. Used to restore the session after a page refresh.

### `PUT /api/auth/preferences`

Send any of the fields below. Only the ones you send are changed.

```json
{ "theme": "dark", "botName": "Jarvis", "defaultStyle": "professional" }
```

* `theme`: `light`, `dark` or `system`
* `botName`: up to 24 characters; letters, numbers, spaces and `- _ . '`; empty clears it
* `defaultStyle`: `casual`, `professional`, `creative`, `simple` or `brief`

Returns `{ "user": { ... } }`.

---

## Chat

### `GET /api/config`

The assistants and chat styles to show in the UI (system prompts are never sent).

```json
{
  "domains": [{ "id": "film", "name": "Film Buddy", "emoji": "🎬", "color": "#e5484d",
                "tagline": "...", "disclaimer": "...", "suggestions": ["..."] }],
  "styles": [{ "id": "casual", "label": "Casual", "emoji": "😊" }]
}
```

### `POST /api/chat`

Send a message over plain HTTP (the website uses WebSockets, this is the fallback and the Postman way).

```json
{ "domain": "film", "chatId": "optional, omit to start a new chat", "message": "Suggest 5 sci-fi movies", "style": "casual" }
```

`200` response:

```json
{
  "chat": { "id": "6660...", "title": "Suggest 5 sci-fi movies" },
  "userMessage": { "_id": "...", "role": "user", "content": "...", "blocked": false, "createdAt": "..." },
  "reply": { "_id": "...", "role": "model", "content": "...", "blocked": false, "cached": false, "rating": 0, "createdAt": "..." }
}
```

`reply.blocked: true` means the guardrails refused the message (off-topic or a rule-breaking request); the `content`
is then the assistant's polite refusal.

### `GET /api/chats?domain=film`

Your chats for one assistant, newest first (up to 50, without messages):

```json
[{ "_id": "6660...", "title": "Suggest 5 sci-fi movies", "domain": "film", "style": "casual", "updatedAt": "..." }]
```

### `GET /api/chats/:id`

One full chat: `{ "_id", "title", "domain", "style", "messages": [ ... ] }`.

### `DELETE /api/chats/:id`

Returns `{ "ok": true }`.

### `PUT /api/chats/:chatId/messages/:messageId/rating`

```json
{ "rating": 1 }
```

`1` = thumbs up, `-1` = thumbs down, `0` = remove the rating. Only assistant replies can be rated.

---

## Admin (admin accounts only)

### `GET /api/admin/overview`

Everything the dashboard shows in one response: `totals`, `perDomain`, `daily` (last 7 days), `blockedAttempts`
(the 10 most recent refused messages), `recentUsers`, and `cache` statistics.

---

## Health

### `GET /health`

`{ "ok": true, "db": true }`. Used by hosting platforms to check the server is alive.

---

## WebSocket (Socket.io)

Connect with your token:

```js
import { io } from "socket.io-client";
const socket = io("http://localhost:5000", { auth: { token } });
```

The server rejects the connection if the token is missing or invalid.

| Direction | Event | Payload |
| --- | --- | --- |
| client to server | `chat:send` | `{ clientId, domain, chatId?, message, style? }` |
| server to client | `chat:chunk` | `{ clientId, text }`, sent many times as the reply is written |
| server to client | `chat:done` | `{ clientId, chat, userMessage, reply }`, the same shape as `POST /api/chat` |
| server to client | `chat:error` | `{ clientId, error }` |

`clientId` is any unique string you make up for each message; it lets you match the answer to the question.
Only one message per connection can be in progress at a time.

---

## Database schema

**users**

| Field | Type | Notes |
| --- | --- | --- |
| `name`, `email` | String | `email` is unique and lower-case |
| `passwordHash` | String | bcrypt; never returned by queries |
| `role` | `user` or `admin` | |
| `preferences` | `{ theme, botName, defaultStyle }` | |
| `lastLoginAt`, `createdAt`, `updatedAt` | Date | |

**chats**

| Field | Type | Notes |
| --- | --- | --- |
| `userId` | ObjectId | owner; every query filters on it |
| `domain` | String | assistant id, for example `film` |
| `style` | String | last chat style used |
| `title` | String | first 40 characters of the first question |
| `messages[]` | embedded | `{ _id, role, content, blocked, cached, latencyMs, rating, createdAt }` |
| `messageCount` | Number | kept in sync with `$inc` |

Indexes: `users.email` (unique), `users.createdAt`, `chats {userId, domain, updatedAt}`, `chats.updatedAt`.
