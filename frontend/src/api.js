// All calls to the backend live here, so components stay simple.
// In development the Vite proxy forwards /api to http://localhost:5000.
// For production, set VITE_API_URL (for example https://your-api.onrender.com/api).
const BASE = import.meta.env.VITE_API_URL ?? "/api";
const TOKEN_KEY = "chat.token";

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

// ---- login token (kept in memory, and in localStorage so a refresh keeps you logged in) ----
let token = null;
try {
  token = localStorage.getItem(TOKEN_KEY);
} catch {
  // storage blocked: login lasts until the tab is closed
}

export const getToken = () => token;

export function setToken(value) {
  token = value;
  try {
    if (value) localStorage.setItem(TOKEN_KEY, value);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

// AuthContext registers a function here that logs the user out when the server says "401".
let onUnauthorized = () => {};
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

async function request(path, { method = "GET", body, checkAuth = true } = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Can't reach the server. Is the backend running on port 5000?");
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    // response had no JSON body
  }

  if (!res.ok) {
    // An expired or invalid token: log out. (A wrong password on the login form is not this case.)
    if (res.status === 401 && checkAuth) onUnauthorized();
    throw new ApiError(res.status, data?.error || `Request failed (${res.status})`);
  }
  return data;
}

// ---- auth ----
export const register = (name, email, password) =>
  request("/auth/register", { method: "POST", body: { name, email, password }, checkAuth: false });

export const login = (email, password) =>
  request("/auth/login", { method: "POST", body: { email, password }, checkAuth: false });

export const getMe = () => request("/auth/me");

export const updatePreferences = (changes) => request("/auth/preferences", { method: "PUT", body: changes });

// ---- chat ----
export const getConfig = () => request("/config");

export const listChats = (domain) => request(`/chats?domain=${encodeURIComponent(domain)}`);

export const getChat = (id) => request(`/chats/${id}`);

export const deleteChat = (id) => request(`/chats/${id}`, { method: "DELETE" });

// The plain-HTTP way to send a message (used when the WebSocket is not connected).
export const sendMessage = (body) => request("/chat", { method: "POST", body });

export const rateMessage = (chatId, messageId, rating) =>
  request(`/chats/${chatId}/messages/${messageId}/rating`, { method: "PUT", body: { rating } });

// ---- admin ----
export const getAdminOverview = () => request("/admin/overview");
