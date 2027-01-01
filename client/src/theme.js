// Light / dark theme. Saved in localStorage; falls back to the OS setting.
const KEY = "pw-theme";

export function getTheme() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    /* storage blocked: ignore */
  }
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

// Call once before React renders so there is no flash of the wrong theme.
export function initTheme() {
  document.documentElement.dataset.theme = getTheme();
}

export function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* storage blocked: ignore */
  }
}
