import { useEffect } from "react";

const THEME_KEY = "chat.theme";

export function readStoredTheme() {
  try {
    return localStorage.getItem(THEME_KEY);
  } catch {
    return null;
  }
}

// theme: "light" | "dark" | "system". Adds or removes the "dark" class on <html>.
export function useTheme(theme) {
  const effective = theme ?? readStoredTheme() ?? "system";

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = effective === "dark" || (effective === "system" && media.matches);
      document.documentElement.classList.toggle("dark", dark);
    };

    apply();
    try {
      localStorage.setItem(THEME_KEY, effective); // read by the script in index.html on the next visit
    } catch {
      // ignore
    }

    // In "system" mode, follow the operating system when it switches.
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [effective]);
}
