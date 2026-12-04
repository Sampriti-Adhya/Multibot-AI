import { useEffect, useRef, useState } from "react";

const THEMES = [
  { id: "light", label: "☀️ Light" },
  { id: "dark", label: "🌙 Dark" },
  { id: "system", label: "💻 System" },
];

const fieldClass =
  "w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-stone-900 placeholder:text-stone-400 " +
  "focus:border-indigo-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 " +
  "dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100";

// Personalisation: theme, the assistant's display name and the default chat style.
export default function SettingsModal({ user, styles, onSave, onClose }) {
  const [theme, setTheme] = useState(user.preferences.theme);
  const [botName, setBotName] = useState(user.preferences.botName);
  const [defaultStyle, setDefaultStyle] = useState(user.preferences.defaultStyle);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const nameRef = useRef(null);

  // Focus the first field, and close with the Escape key.
  useEffect(() => {
    nameRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function save(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await onSave({ theme, botName, defaultStyle });
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-30 grid place-items-center bg-black/50 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()} // click outside the card closes it
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        onSubmit={save}
        className="w-full max-w-md space-y-4 rounded-2xl border border-stone-200 bg-white p-5 text-stone-900 shadow-xl dark:border-stone-800 dark:bg-stone-900 dark:text-stone-100"
      >
        <div className="flex items-center justify-between">
          <h2 id="settings-title" className="text-lg font-bold tracking-tight">
            Settings
          </h2>
          <button type="button" onClick={onClose} aria-label="Close settings" className="px-2 text-stone-500">
            ✕
          </button>
        </div>

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-stone-700 dark:text-stone-300">Theme</legend>
          <div className="grid grid-cols-3 gap-2" role="radiogroup">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={theme === t.id}
                onClick={() => setTheme(t.id)}
                className={`rounded-xl border px-2 py-2 text-sm font-medium transition ${
                  theme === t.id
                    ? "border-indigo-500 bg-indigo-500/10"
                    : "border-stone-300 hover:bg-stone-100 dark:border-stone-700 dark:hover:bg-stone-800"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="block text-sm font-medium text-stone-700 dark:text-stone-300">
          Assistant name
          <input
            ref={nameRef}
            className={`${fieldClass} mt-1`}
            value={botName}
            onChange={(e) => setBotName(e.target.value)}
            maxLength={24}
            placeholder="Leave empty to use each assistant's own name"
          />
          <span className="mt-1 block text-xs font-normal text-stone-500 dark:text-stone-400">
            Shown in the header and on replies, for example &quot;Jarvis&quot;.
          </span>
        </label>

        <label className="block text-sm font-medium text-stone-700 dark:text-stone-300">
          Default chat style
          <select
            className={`${fieldClass} mt-1`}
            value={defaultStyle}
            onChange={(e) => setDefaultStyle(e.target.value)}
          >
            {styles.map((s) => (
              <option key={s.id} value={s.id}>
                {s.emoji} {s.label}
              </option>
            ))}
          </select>
        </label>

        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/60 dark:text-red-300">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
          >
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
