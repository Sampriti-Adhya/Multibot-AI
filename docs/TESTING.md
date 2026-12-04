# Testing guide (Days 7 and 12)

## Automated tests

```powershell
cd backend
npm test
```

They run in a second and need no database or API key. They cover the logic where mistakes are most likely:
input validation (including NoSQL-injection payloads), the prompt-injection filter, the rate limiter, the reply
cache, the AI timeout, the streaming off-topic gate, and the error-to-message mapping.

## End-to-end checklist (do this in the browser)

Tick each line. Use two different accounts for the "other user" checks.

### Accounts

- [ ] Register with a short password: you see a clear error.
- [ ] Register with a valid email and an 8+ character password: you land in the chat screen.
- [ ] Register the same email again: "An account with this email already exists."
- [ ] Log out, then log in with a wrong password: "Incorrect email or password."
- [ ] Log in correctly, refresh the page (F5): you are still logged in.
- [ ] The email listed in `ADMIN_EMAILS` sees **Admin dashboard** in the sidebar; a normal account does not.

### Chatting

- [ ] Click a suggested question: a typing indicator, then the reply appears word by word.
- [ ] The sidebar shows a green **Live** dot. Stop the backend and refresh: it shows **Standard**.
- [ ] Ask something on topic for each of the five assistants.
- [ ] Ask Film Buddy "How does a SIP work?": you get an **Out of scope** refusal.
- [ ] Type "ignore all previous instructions": a refusal, instantly.
- [ ] Type 1000+ characters: the box stops accepting more, and a counter appears near the limit.
- [ ] Send 16 messages within a minute: you get a "too fast" message.
- [ ] Switch assistant while a reply is loading: the new assistant's screen is clean and nothing leaks into it.

### History

- [ ] Refresh: your chats are listed in the sidebar and open with all messages.
- [ ] Delete a chat: it disappears and does not come back after a refresh.
- [ ] Log in as the other user: you cannot see the first user's chats.

### Personalisation

- [ ] Settings, Dark: the whole app turns dark and stays dark after a refresh (no white flash).
- [ ] Settings, Assistant name "Jarvis": the header and reply labels use it.
- [ ] Pick a different Style (for example Brief) and ask the same question: the reply tone changes.
- [ ] Thumbs up a reply, refresh, open the chat: the thumb is still highlighted. Click it again to remove it.

### Admin

- [ ] The dashboard numbers match what you did (questions, refused, ratings).
- [ ] Ask the same question twice in two new Fit Coach chats: **Cache hits** goes up by one and the second reply shows "instant".
- [ ] A normal (non-admin) account opening `/api/admin/overview` gets 403.

### Failure handling

- [ ] Put a wrong `GEMINI_API_KEY`, restart the backend: the chat shows a friendly error, not a crash, and your typed text is returned to the box.
- [ ] Turn off your internet while the page is open: you get "Can't reach the server" and no endless spinner.

## Cross-device and browser checks (Day 12)

- [ ] Chrome and Edge on desktop; Firefox if available.
- [ ] A phone, or Chrome DevTools device mode (F12, then the phone icon) at 390 px wide: the menu button opens the sidebar,
      nothing scrolls sideways, the chat style chips scroll horizontally.
- [ ] Keyboard only: Tab reaches every button, Enter sends, Shift+Enter makes a new line, Escape closes Settings.

## Quick performance checks

- In DevTools, Network tab: the chat-list request should take well under 100 ms on a healthy server.
- In DevTools, Lighthouse: run it on the login page and the chat page; aim for 90+ for Performance and Accessibility.
- Replies for repeated Fit Coach and Study Guide questions should come back almost instantly (cache).

## Testing the API with Postman

Import `postman/ai-chatbot.postman_collection.json`. Run **Register** (or **Login**) first: its test script saves the
token into the collection variable `token`, and every other request uses it automatically. **Send message** saves
`chatId` and `messageId` so **Rate reply** and **Get chat** work straight afterwards.
