import { create } from 'zustand';

type ThemeMode = 'light' | 'dark';

interface ThemeState {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
}

function applyTheme(theme: ThemeMode) {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }
  try {
    localStorage.setItem('smartprocure_theme', theme);
  } catch {
    // ignore storage errors in restricted environments
  }
}

const initialTheme: ThemeMode = (() => {
  try {
    const saved = localStorage.getItem('smartprocure_theme');
    if (saved === 'dark' || saved === 'light') {
      applyTheme(saved);
      return saved;
    }
  } catch {
    // ignore
  }
  return 'light';
})();

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: initialTheme,
  setTheme: (theme) => {
    applyTheme(theme);
    set({ theme });
  },
  toggleTheme: () => {
    const next: ThemeMode = get().theme === 'light' ? 'dark' : 'light';
    applyTheme(next);
    set({ theme: next });
  },
}));
