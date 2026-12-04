export default function Sidebar({
  domains,
  domainId,
  chats,
  chatId,
  user,
  isAdmin,
  view,
  live,
  busy,
  open,
  onClose,
  onSelectDomain,
  onSelectChat,
  onNewChat,
  onDeleteChat,
  onOpenSettings,
  onOpenAdmin,
  onLogout,
}) {
  const footerButton =
    "w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-stone-600 transition hover:bg-stone-100 " +
    "dark:text-stone-300 dark:hover:bg-stone-800";

  return (
    <>
      {/* Dark overlay behind the menu on phones */}
      {open && <div className="fixed inset-0 z-10 bg-black/40 md:hidden" onClick={onClose} aria-hidden="true" />}

      <aside
        className={`fixed inset-y-0 left-0 z-20 flex w-72 shrink-0 flex-col gap-3 border-r border-stone-200 bg-white p-4 transition-transform dark:border-stone-800 dark:bg-stone-900 md:static md:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2 text-lg font-bold tracking-tight">
            <span className="text-[var(--accent)]" aria-hidden="true">
              ✦
            </span>
            Assistants
          </div>
          <span
            className="flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400"
            title={live ? "Real-time connection is active" : "Real-time connection is off: messages use standard mode"}
          >
            <span className={`size-2 rounded-full ${live ? "bg-emerald-500" : "bg-amber-500"}`} />
            {live ? "Live" : "Standard"}
          </span>
        </div>

        <nav className="flex flex-col gap-1" aria-label="Choose an assistant">
          {domains.map((d) => {
            const active = d.id === domainId && view === "chat";
            return (
              <button
                key={d.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectDomain(d.id)}
                style={{ "--dc": d.color }}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2 text-left font-medium transition ${
                  active
                    ? "border-[color-mix(in_srgb,var(--dc)_45%,transparent)] bg-[color-mix(in_srgb,var(--dc)_14%,transparent)] font-semibold"
                    : "border-transparent hover:bg-stone-100 dark:hover:bg-stone-800"
                }`}
              >
                <span className="w-6 text-center text-lg" aria-hidden="true">
                  {d.emoji}
                </span>
                {d.name}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onNewChat}
          disabled={busy}
          className="rounded-xl border border-dashed border-stone-300 px-3 py-2 font-semibold text-[var(--accent)] transition hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-stone-700 dark:hover:bg-stone-800"
        >
          + New chat
        </button>

        <div className="px-1 text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
          Recent chats
        </div>

        <ul className="-mx-1 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-1">
          {chats.length === 0 && <li className="px-2 py-1.5 text-sm text-stone-500 dark:text-stone-400">No chats yet</li>}
          {chats.map((c) => (
            <li
              key={c._id}
              className={`group flex items-center rounded-lg ${
                c._id === chatId && view === "chat"
                  ? "bg-stone-100 dark:bg-stone-800"
                  : "hover:bg-stone-100 dark:hover:bg-stone-800"
              }`}
            >
              <button
                type="button"
                title={c.title}
                disabled={busy}
                onClick={() => onSelectChat(c._id)}
                className={`min-w-0 flex-1 truncate px-2.5 py-2 text-left text-sm disabled:cursor-not-allowed ${
                  c._id === chatId && view === "chat" ? "font-semibold" : ""
                }`}
              >
                {c.title}
              </button>
              <button
                type="button"
                aria-label={`Delete chat: ${c.title}`}
                onClick={() => onDeleteChat(c._id)}
                className="px-2.5 py-2 text-xs text-stone-400 opacity-0 transition hover:text-red-600 focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>

        <div className="border-t border-stone-200 pt-3 dark:border-stone-800">
          <div className="mb-2 px-3">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            <p className="truncate text-xs text-stone-500 dark:text-stone-400">{user.email}</p>
          </div>
          {isAdmin && (
            <button type="button" onClick={onOpenAdmin} className={footerButton}>
              📊 Admin dashboard
            </button>
          )}
          <button type="button" onClick={onOpenSettings} className={footerButton}>
            ⚙️ Settings
          </button>
          <button type="button" onClick={onLogout} className={footerButton}>
            ↩︎ Log out
          </button>
        </div>
      </aside>
    </>
  );
}
