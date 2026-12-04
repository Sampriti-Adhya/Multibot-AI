import { useEffect, useState } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
import { useChat } from "./hooks/useChat.js";
import { useTheme } from "./hooks/useTheme.js";
import * as api from "./api.js";
import AuthScreen from "./components/AuthScreen.jsx";
import Sidebar from "./components/Sidebar.jsx";
import ChatWindow from "./components/ChatWindow.jsx";
import SettingsModal from "./components/SettingsModal.jsx";
import AdminDashboard from "./components/AdminDashboard.jsx";

const DOMAIN_KEY = "chat.activeDomain";

function readStored(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore: remembering the last assistant is only a convenience
  }
}

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}

// Decides what to show: loading, the login screen, or the chat app.
function Shell() {
  const { user, loading } = useAuth();
  useTheme(user?.preferences?.theme);

  if (loading) {
    return (
      <div className="grid h-dvh place-items-center bg-stone-100 text-stone-500 dark:bg-stone-950 dark:text-stone-400">
        Loading…
      </div>
    );
  }

  if (!user) return <AuthScreen />;

  // key={user.id}: if someone else logs in, all chat state starts fresh
  return <ChatApp key={user.id} />;
}

function ChatApp() {
  const { user, logout, savePreferences } = useAuth();

  const [config, setConfig] = useState(null); // { domains, styles }
  const [configError, setConfigError] = useState("");
  const [domainId, setDomainId] = useState(() => readStored(DOMAIN_KEY));
  const [view, setView] = useState("chat"); // "chat" | "admin"
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const chat = useChat({
    domainId,
    defaultStyle: user.preferences.defaultStyle,
    onAuthError: logout,
  });

  // Load the list of assistants and chat styles once.
  useEffect(() => {
    let cancelled = false;
    setConfigError("");
    api
      .getConfig()
      .then((data) => {
        if (cancelled) return;
        setConfig(data);
        setDomainId((current) => (data.domains.some((d) => d.id === current) ? current : data.domains[0].id));
      })
      .catch((err) => !cancelled && setConfigError(err.message));
    return () => {
      cancelled = true;
    };
  }, []);

  const domain = config?.domains.find((d) => d.id === domainId);

  // Remember the last assistant, and give each assistant its own accent colour.
  useEffect(() => {
    if (!domain) return;
    writeStored(DOMAIN_KEY, domain.id);
    document.documentElement.style.setProperty("--accent", domain.color);
  }, [domain]);

  if (configError) {
    return (
      <div className="grid h-dvh place-items-center bg-stone-100 p-6 dark:bg-stone-950">
        <div className="max-w-sm text-center">
          <p className="mb-4 text-stone-700 dark:text-stone-300">{configError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-xl bg-stone-900 px-4 py-2 text-sm font-semibold text-white dark:bg-stone-100 dark:text-stone-900"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!config) {
    return (
      <div className="grid h-dvh place-items-center bg-stone-100 text-stone-500 dark:bg-stone-950 dark:text-stone-400">
        Loading assistants…
      </div>
    );
  }

  const isAdmin = user.role === "admin";

  return (
    <div className="flex h-dvh bg-stone-100 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      <Sidebar
        domains={config.domains}
        domainId={domainId}
        chats={chat.chats}
        chatId={chat.chatId}
        user={user}
        isAdmin={isAdmin}
        view={view}
        live={chat.live}
        busy={chat.sending}
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onSelectDomain={(id) => {
          setDomainId(id);
          setView("chat");
        }}
        onSelectChat={(id) => {
          setView("chat");
          setMenuOpen(false);
          chat.selectChat(id);
        }}
        onNewChat={() => {
          setView("chat");
          setMenuOpen(false);
          chat.newChat();
        }}
        onDeleteChat={chat.removeChat}
        onOpenSettings={() => {
          setMenuOpen(false);
          setSettingsOpen(true);
        }}
        onOpenAdmin={() => {
          setMenuOpen(false);
          setView("admin");
        }}
        onLogout={logout}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        {view === "admin" && isAdmin ? (
          <AdminDashboard onBack={() => setView("chat")} onOpenMenu={() => setMenuOpen(true)} />
        ) : (
          <ChatWindow
            domain={domain}
            botName={user.preferences.botName}
            styles={config.styles}
            style={chat.style}
            onStyleChange={chat.setStyle}
            messages={chat.messages}
            sending={chat.sending}
            error={chat.error}
            onSend={chat.send}
            onRate={chat.rate}
            onOpenMenu={() => setMenuOpen(true)}
            onDismissError={() => chat.setError("")}
          />
        )}
      </main>

      {settingsOpen && (
        <SettingsModal
          user={user}
          styles={config.styles}
          onSave={savePreferences}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
