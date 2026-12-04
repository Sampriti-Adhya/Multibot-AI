import { useCallback, useEffect, useState } from "react";
import * as api from "../api.js";

// ---- small formatting helpers ----
const formatMs = (ms) => (!ms ? "–" : ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`);

function timeAgo(iso) {
  if (!iso) return "never";
  const seconds = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

// "2026-12-03" -> "Thu" (days from the server are in UTC)
const weekday = (date) => new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, { weekday: "short", timeZone: "UTC" });

const card = "rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900";

function StatCard({ label, value, hint }) {
  return (
    <div className={card}>
      <p className="text-xs font-medium text-stone-500 dark:text-stone-400">{label}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">{hint}</p>}
    </div>
  );
}

export default function AdminDashboard({ onBack, onOpenMenu }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await api.getAdminOverview());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const header = (
    <header className="flex flex-wrap items-center gap-3 border-b border-stone-200 bg-white px-4 py-3 md:px-5 dark:border-stone-800 dark:bg-stone-900">
      <button
        type="button"
        aria-label="Open menu"
        onClick={onOpenMenu}
        className="rounded-lg border border-stone-300 px-2.5 py-1 text-lg leading-none md:hidden dark:border-stone-700"
      >
        ☰
      </button>
      <div className="min-w-0 flex-1">
        <h1 className="text-base font-semibold tracking-tight">📊 Admin dashboard</h1>
        {data && (
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Updated {new Date(data.generatedAt).toLocaleTimeString()}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={load}
        disabled={loading}
        className="rounded-xl border border-stone-300 px-3 py-1.5 text-sm font-medium hover:bg-stone-100 disabled:opacity-50 dark:border-stone-700 dark:hover:bg-stone-800"
      >
        {loading ? "Refreshing…" : "Refresh"}
      </button>
      <button
        type="button"
        onClick={onBack}
        className="rounded-xl bg-stone-900 px-3 py-1.5 text-sm font-semibold text-white dark:bg-stone-100 dark:text-stone-900"
      >
        Back to chat
      </button>
    </header>
  );

  if (!data) {
    return (
      <>
        {header}
        <div className="grid flex-1 place-items-center p-6 text-center text-stone-500 dark:text-stone-400">
          {error ? (
            <p role="alert" className="text-red-600 dark:text-red-400">
              {error}
            </p>
          ) : (
            "Loading statistics…"
          )}
        </div>
      </>
    );
  }

  const t = data.totals;
  const rated = t.thumbsUp + t.thumbsDown;
  const satisfaction = rated ? `${Math.round((t.thumbsUp / rated) * 100)}%` : "–";
  const maxDaily = Math.max(1, ...data.daily.map((d) => d.messages));
  const maxQuestions = Math.max(1, ...data.perDomain.map((d) => d.questions));

  return (
    <>
      {header}

      <div className="flex-1 space-y-4 overflow-y-auto p-4 md:p-5">
        {error && (
          <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/60 dark:text-red-300">
            {error}
          </p>
        )}

        {/* Headline numbers */}
        <section aria-label="Overview" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Users" value={t.users} hint={`+${t.newUsers7d} this week`} />
          <StatCard label="Active users" value={t.activeUsers7d} hint="last 7 days" />
          <StatCard label="Chats" value={t.chats} />
          <StatCard label="Questions asked" value={t.questions} />
          <StatCard label="Avg reply time" value={formatMs(t.avgLatencyMs)} hint="AI replies only" />
          <StatCard label="Satisfaction" value={satisfaction} hint={`${rated} rating${rated === 1 ? "" : "s"}`} />
          <StatCard label="Refused" value={t.blocked} hint="off-topic or unsafe" />
          <StatCard label="Cache hits" value={data.cache.hits} hint={`${data.cache.size} stored · resets on restart`} />
        </section>

        {/* Questions per day */}
        <section className={card} aria-label="Questions per day">
          <h2 className="mb-3 text-sm font-semibold">Questions per day (last 7 days)</h2>
          <div className="flex h-40 items-end gap-2">
            {data.daily.map((d) => (
              <div key={d.date} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="text-xs text-stone-500 dark:text-stone-400">{d.messages}</span>
                <div
                  className="w-full rounded-t-md bg-indigo-500 dark:bg-indigo-400"
                  style={{ height: `${Math.max(2, Math.round((d.messages / maxDaily) * 100))}%`, maxHeight: "calc(100% - 3rem)" }}
                  role="img"
                  aria-label={`${d.messages} questions on ${d.date}`}
                />
                <span className="text-xs text-stone-500 dark:text-stone-400">{weekday(d.date)}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Per assistant */}
        <section className={card} aria-label="Assistants">
          <h2 className="mb-3 text-sm font-semibold">Assistants</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] text-left text-sm">
              <thead className="text-xs text-stone-500 dark:text-stone-400">
                <tr>
                  <th className="pb-2 font-medium">Assistant</th>
                  <th className="pb-2 font-medium">Questions</th>
                  <th className="pb-2 font-medium">Refused</th>
                  <th className="pb-2 font-medium">Cached</th>
                  <th className="pb-2 font-medium">👍 / 👎</th>
                  <th className="pb-2 font-medium">Avg time</th>
                </tr>
              </thead>
              <tbody>
                {data.perDomain.map((d) => (
                  <tr key={d.id} className="border-t border-stone-100 dark:border-stone-800">
                    <td className="py-2 pr-3 font-medium">
                      <span aria-hidden="true">{d.emoji}</span> {d.name}
                    </td>
                    <td className="py-2 pr-3">
                      <div className="flex items-center gap-2">
                        <span className="w-8 tabular-nums">{d.questions}</span>
                        <div className="h-2 w-24 overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${Math.round((d.questions / maxQuestions) * 100)}%`, backgroundColor: d.color }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-2 pr-3 tabular-nums">{d.blocked}</td>
                    <td className="py-2 pr-3 tabular-nums">{d.cached}</td>
                    <td className="py-2 pr-3 tabular-nums">
                      {d.up} / {d.down}
                    </td>
                    <td className="py-2 tabular-nums">{formatMs(d.avgLatencyMs)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="grid gap-4 lg:grid-cols-2">
          {/* Guardrail log */}
          <section className={card} aria-label="Refused messages">
            <h2 className="mb-3 text-sm font-semibold">Recently refused messages</h2>
            {data.blockedAttempts.length === 0 ? (
              <p className="text-sm text-stone-500 dark:text-stone-400">Nothing refused yet.</p>
            ) : (
              <ul className="space-y-2">
                {data.blockedAttempts.map((b, i) => {
                  const d = data.perDomain.find((p) => p.id === b.domain);
                  return (
                    <li key={`${b.at}-${i}`} className="rounded-xl bg-stone-50 px-3 py-2 text-sm dark:bg-stone-800/60">
                      <p className="break-words">{b.text}</p>
                      <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                        {d ? `${d.emoji} ${d.name}` : b.domain} · {timeAgo(b.at)}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Newest users */}
          <section className={card} aria-label="Recent users">
            <h2 className="mb-3 text-sm font-semibold">Newest users</h2>
            <ul className="divide-y divide-stone-100 dark:divide-stone-800">
              {data.recentUsers.map((u) => (
                <li key={u.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {u.name}
                      {u.role === "admin" && (
                        <span className="ml-2 rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                          admin
                        </span>
                      )}
                    </p>
                    <p className="truncate text-xs text-stone-500 dark:text-stone-400">{u.email}</p>
                  </div>
                  <div className="shrink-0 text-right text-xs text-stone-500 dark:text-stone-400">
                    <p>
                      {u.chats} chat{u.chats === 1 ? "" : "s"} · {u.messages} msgs
                    </p>
                    <p>last login {timeAgo(u.lastLoginAt)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}
