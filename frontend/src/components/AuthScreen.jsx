import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";

const inputClass =
  "w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-stone-900 placeholder:text-stone-400 " +
  "focus:border-indigo-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 " +
  "dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:placeholder:text-stone-500";

export default function AuthScreen() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState("login"); // "login" | "register"
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const isRegister = mode === "register";
  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  function switchMode(next) {
    setMode(next);
    setError("");
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (isRegister) await register(form.name, form.email, form.password);
      else await login(form.email, form.password);
      // On success the app swaps to the chat screen, so there is nothing more to do here.
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-stone-100 px-4 py-10 dark:bg-stone-950">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="mb-2 text-3xl tracking-widest" aria-hidden="true">
            🎬 📰 💰 💪 📚
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">Multi-Assistant Chat</h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Five specialist assistants. Your chats are saved to your account.
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm dark:border-stone-800 dark:bg-stone-900">
          <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-stone-100 p-1 dark:bg-stone-800" role="tablist">
            {[
              ["login", "Log in"],
              ["register", "Create account"],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={mode === id}
                onClick={() => switchMode(id)}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  mode === id
                    ? "bg-white text-stone-900 shadow-sm dark:bg-stone-700 dark:text-stone-100"
                    : "text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="space-y-3">
            {isRegister && (
              <label className="block text-sm font-medium text-stone-700 dark:text-stone-300">
                Name
                <input
                  className={`${inputClass} mt-1`}
                  value={form.name}
                  onChange={update("name")}
                  autoComplete="name"
                  placeholder="Your name"
                  minLength={2}
                  maxLength={60}
                  required
                />
              </label>
            )}

            <label className="block text-sm font-medium text-stone-700 dark:text-stone-300">
              Email
              <input
                className={`${inputClass} mt-1`}
                type="email"
                value={form.email}
                onChange={update("email")}
                autoComplete="email"
                placeholder="you@example.com"
                required
              />
            </label>

            <label className="block text-sm font-medium text-stone-700 dark:text-stone-300">
              Password
              <div className="relative mt-1">
                <input
                  className={`${inputClass} pr-16`}
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                  onChange={update("password")}
                  autoComplete={isRegister ? "new-password" : "current-password"}
                  placeholder={isRegister ? "At least 8 characters" : "Your password"}
                  minLength={isRegister ? 8 : undefined}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute inset-y-0 right-2 my-auto h-7 rounded-md px-2 text-xs font-medium text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </label>

            {error && (
              <p
                role="alert"
                className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/60 dark:text-red-300"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? "Please wait…" : isRegister ? "Create account" : "Log in"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
