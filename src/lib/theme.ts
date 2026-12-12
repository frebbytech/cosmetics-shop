/** Theme helpers shared by the no-flash boot script and the toggle. */
export const THEME_STORAGE_KEY = 'beauten-theme';
export const THEME_EVENT = 'beauten-theme-change';

export type ThemeChoice = 'light' | 'dark';

/**
 * Runs inline in <head> before first paint so the page never flashes the wrong
 * theme. A saved choice wins; otherwise the device setting decides.
 */
export const themeBootScript = `(function(){try{var s=localStorage.getItem('${THEME_STORAGE_KEY}');var d=s==='dark'||(s!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;if(d)r.classList.add('dark');r.style.colorScheme=d?'dark':'light';}catch(e){}})();`;

export function applyTheme(theme: ThemeChoice) {
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function getSavedTheme(): ThemeChoice | null {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'dark' || saved === 'light' ? saved : null;
  } catch {
    return null;
  }
}

export function saveTheme(theme: ThemeChoice) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* private mode: the choice still applies for this visit */
  }
}
