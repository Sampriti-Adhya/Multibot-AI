import { createContext, useContext, useEffect, useMemo, useState } from "react";
import * as api from "../api.js";

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

// Holds "who is logged in" for the whole app.
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // true while we check whether the saved token is still valid (right after a page refresh)
  const [loading, setLoading] = useState(Boolean(api.getToken()));

  const value = useMemo(() => {
    const logout = () => {
      api.setToken(null);
      setUser(null);
    };

    const startSession = ({ token, user: loggedIn }) => {
      api.setToken(token);
      setUser(loggedIn);
    };

    return {
      user,
      loading,
      logout,
      login: async (email, password) => startSession(await api.login(email, password)),
      register: async (name, email, password) => startSession(await api.register(name, email, password)),
      savePreferences: async (changes) => {
        const { user: updated } = await api.updatePreferences(changes);
        setUser(updated);
      },
    };
  }, [user, loading]);

  // If any request comes back "401 expired", log out automatically.
  useEffect(() => {
    api.setUnauthorizedHandler(value.logout);
  }, [value.logout]);

  // Restore the session after a refresh.
  useEffect(() => {
    if (!api.getToken()) return;
    api
      .getMe()
      .then(({ user: me }) => setUser(me))
      .catch(() => {}) // a 401 already logged us out; for a network error the login screen is shown
      .finally(() => setLoading(false));
  }, []);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
