'use client';
import { useEffect, useState } from 'react';

const KEY = 'pl-theme';
const systemTheme = (): 'dark' | 'light' => (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

/** Light / dark switch. With nothing stored the site follows the system setting (see globals.css), and so does the
 *  icon, also when the system switches while the page is open. A click switches to the other theme. Picking the theme
 *  the system already uses clears the stored choice, so the site follows the system again. A stored choice is applied
 *  before first paint by the inline script in the root layout, so there is no flash. */
export default function ThemeToggle() {
  const [theme, setTheme] = useState<'dark' | 'light'>('light');
  useEffect(() => {
    const read = () => {
      const t = document.documentElement.dataset.theme;
      setTheme(t === 'dark' || t === 'light' ? t : systemTheme());
    };
    read();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', read);
    return () => mq.removeEventListener('change', read);
  }, []);
  const flip = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    const el = document.documentElement;
    const follow = next === systemTheme();
    el.classList.add('theming');
    if (follow) delete el.dataset.theme;
    else el.dataset.theme = next;
    try {
      if (follow) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, next);
    } catch { /* private mode */ }
    setTheme(next);
    window.setTimeout(() => el.classList.remove('theming'), 250);
  };
  const label = theme === 'dark' ? '切换到浅色主题' : '切换到深色主题';
  return (
    <button type="button" id="theme-toggle" onClick={flip} aria-label={label} title={label}
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--r-md)] text-muted hover:bg-panel2 hover:text-ink">
      {theme === 'dark' ? (
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <circle cx="10" cy="10" r="3.6" />
          <path d="M10 2.2v1.7M10 16.1v1.7M2.2 10h1.7M16.1 10h1.7M4.5 4.5l1.2 1.2M14.3 14.3l1.2 1.2M4.5 15.5l1.2-1.2M14.3 5.7l1.2-1.2" />
        </svg>
      ) : (
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
          <path d="M16.2 12.4A6.6 6.6 0 0 1 7.6 3.8a6.6 6.6 0 1 0 8.6 8.6Z" />
        </svg>
      )}
    </button>
  );
}
