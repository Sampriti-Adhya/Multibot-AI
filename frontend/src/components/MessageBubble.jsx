import { useState } from "react";
import ReactMarkdown from "react-markdown";

// Open links from the AI in a new tab.
const markdownComponents = {
  a: (props) => <a {...props} target="_blank" rel="noreferrer noopener" />,
};

function IconButton({ label, active, onClick, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      onClick={onClick}
      className={`rounded-md px-1.5 py-0.5 text-sm transition hover:bg-stone-200 dark:hover:bg-stone-800 ${
        active ? "bg-[color-mix(in_srgb,var(--accent)_20%,transparent)]" : "opacity-60 hover:opacity-100"
      }`}
    >
      {children}
    </button>
  );
}

export default function MessageBubble({ message, emoji, name, onRate }) {
  const [copied, setCopied] = useState(false);

  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[86%] whitespace-pre-wrap break-words rounded-2xl rounded-br-sm bg-stone-900 px-4 py-2.5 text-white md:max-w-[75%] dark:bg-stone-100 dark:text-stone-900">
          {message.content}
        </div>
      </div>
    );
  }

  const waiting = message.streaming && !message.content; // nothing has arrived yet: show the typing dots
  const canRate = Boolean(message._id) && !message.streaming && !message.blocked;

  async function copy() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard not available (for example on plain http): nothing to do
    }
  }

  return (
    <div className="flex items-start gap-2.5">
      <span
        className="grid size-8 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-base"
        aria-hidden="true"
      >
        {emoji}
      </span>

      <div className="min-w-0 max-w-[86%] md:max-w-[75%]">
        <p className="mb-0.5 text-xs font-medium text-stone-500 dark:text-stone-400">{name}</p>

        <div
          className={`rounded-2xl rounded-tl-sm border px-4 py-2.5 ${
            message.blocked
              ? "border-dashed border-stone-300 text-stone-600 dark:border-stone-700 dark:text-stone-400"
              : "border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900"
          }`}
        >
          {message.blocked && (
            <span className="mb-1 inline-block rounded-full bg-stone-200 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide dark:bg-stone-800">
              Out of scope
            </span>
          )}

          {waiting ? (
            <div className="flex gap-1.5 py-1.5" role="status" aria-label={`${name} is typing`}>
              {[0, 0.15, 0.3].map((delay) => (
                <span
                  key={delay}
                  className="typing-dot size-1.5 rounded-full bg-stone-400"
                  style={{ animationDelay: `${delay}s` }}
                />
              ))}
            </div>
          ) : (
            <div className={`md ${message.streaming ? "caret" : ""}`}>
              <ReactMarkdown components={markdownComponents}>{message.content}</ReactMarkdown>
            </div>
          )}
        </div>

        {canRate && (
          <div className="mt-1 flex items-center gap-0.5 text-stone-500 dark:text-stone-400">
            <IconButton label="Good answer" active={message.rating === 1} onClick={() => onRate(message._id, 1)}>
              👍
            </IconButton>
            <IconButton label="Bad answer" active={message.rating === -1} onClick={() => onRate(message._id, -1)}>
              👎
            </IconButton>
            <button
              type="button"
              onClick={copy}
              className="rounded-md px-1.5 py-0.5 text-xs transition hover:bg-stone-200 dark:hover:bg-stone-800"
            >
              {copied ? "Copied ✓" : "Copy"}
            </button>
            {message.cached && (
              <span className="ml-1 text-[11px]" title="This answer was reused from an identical earlier question">
                ⚡ instant
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
