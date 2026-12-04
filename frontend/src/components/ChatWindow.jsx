import { useEffect, useRef, useState } from "react";
import MessageBubble from "./MessageBubble.jsx";

const MAX_LENGTH = 1000; // keep in sync with MAX_MESSAGE_LENGTH in the backend

export default function ChatWindow({
  domain,
  botName,
  styles,
  style,
  onStyleChange,
  messages,
  sending,
  error,
  onSend,
  onRate,
  onOpenMenu,
  onDismissError,
}) {
  const [text, setText] = useState("");
  const endRef = useRef(null);
  const inputRef = useRef(null);

  // Keep the newest text in view (jump instantly while a reply is being written, glide otherwise).
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: sending ? "auto" : "smooth", block: "end" });
  }, [messages, sending]);

  // Grow the text box as the user types (up to a limit).
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text]);

  async function submit(value = text) {
    const trimmed = value.trim();
    if (!trimmed || sending) return;
    setText("");
    const ok = await onSend(trimmed);
    if (!ok) setText(trimmed); // sending failed: give the text back so nothing is lost
    inputRef.current?.focus();
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  }

  if (!domain) {
    return <div className="grid flex-1 place-items-center text-stone-500 dark:text-stone-400">Loading…</div>;
  }

  const name = botName || domain.name;

  return (
    <>
      <header className="flex items-center gap-3 border-t-[3px] border-b border-t-[var(--accent)] border-b-stone-200 bg-white px-4 py-3 md:px-5 dark:border-b-stone-800 dark:bg-stone-900">
        <button
          type="button"
          aria-label="Open menu"
          onClick={onOpenMenu}
          className="rounded-lg border border-stone-300 px-2.5 py-1 text-lg leading-none md:hidden dark:border-stone-700"
        >
          ☰
        </button>
        <span className="text-2xl" aria-hidden="true">
          {domain.emoji}
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold tracking-tight">{name}</h1>
          <p className="truncate text-xs text-stone-500 dark:text-stone-400">{domain.tagline}</p>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 pt-6 pb-2 md:px-5">
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
          {messages.length === 0 && (
            <section className="mx-auto mt-[6vh] max-w-lg text-center">
              <div className="text-5xl" aria-hidden="true">
                {domain.emoji}
              </div>
              <h2 className="mt-2 mb-1 text-2xl font-bold tracking-tight">Ask {name}</h2>
              <p className="mb-5 text-stone-500 dark:text-stone-400">{domain.tagline}</p>
              <div className="flex flex-col gap-2">
                {domain.suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => submit(s)}
                    className="rounded-2xl border border-stone-200 bg-white px-4 py-2.5 text-left transition hover:border-[var(--accent)] hover:bg-[color-mix(in_srgb,var(--accent)_8%,transparent)] dark:border-stone-800 dark:bg-stone-900"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </section>
          )}

          {messages.map((m) => (
            <MessageBubble key={m.clientId ?? m._id} message={m} emoji={domain.emoji} name={name} onRate={onRate} />
          ))}

          <div ref={endRef} />
        </div>
      </div>

      <footer className="px-4 pt-2 pb-3 md:px-5">
        <div className="mx-auto max-w-3xl">
          {error && (
            <div
              role="alert"
              className="mb-2 flex items-start justify-between gap-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/60 dark:text-red-300"
            >
              <span>{error}</span>
              <button type="button" aria-label="Dismiss error" onClick={onDismissError}>
                ✕
              </button>
            </div>
          )}

          {/* Chat category: only changes the tone of the answers */}
          <div className="mb-2 flex items-center gap-1.5 overflow-x-auto pb-1" role="radiogroup" aria-label="Chat style">
            <span className="shrink-0 text-xs text-stone-500 dark:text-stone-400">Style:</span>
            {styles.map((s) => {
              const active = s.id === style;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onStyleChange(s.id)}
                  className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition ${
                    active
                      ? "border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_14%,transparent)]"
                      : "border-stone-300 text-stone-600 hover:bg-stone-200/60 dark:border-stone-700 dark:text-stone-400 dark:hover:bg-stone-800"
                  }`}
                >
                  <span aria-hidden="true">{s.emoji}</span> {s.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-end gap-2 rounded-2xl border border-stone-300 bg-white p-2 focus-within:border-[var(--accent)] dark:border-stone-700 dark:bg-stone-900">
            <textarea
              ref={inputRef}
              rows={1}
              value={text}
              maxLength={MAX_LENGTH}
              placeholder={`Message ${name}…`}
              aria-label="Message"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={handleKeyDown}
              className="max-h-40 min-h-6 flex-1 resize-none bg-transparent px-2 py-1.5 placeholder:text-stone-400 focus:outline-none dark:placeholder:text-stone-500"
            />
            <button
              type="button"
              onClick={() => submit()}
              disabled={sending || !text.trim()}
              className="rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Send
            </button>
          </div>

          <p className="mt-2 text-center text-xs text-stone-500 dark:text-stone-400">
            {domain.disclaimer}
            {text.length > MAX_LENGTH * 0.8 && (
              <span>
                {" "}
                · {text.length}/{MAX_LENGTH}
              </span>
            )}
          </p>
        </div>
      </footer>
    </>
  );
}
