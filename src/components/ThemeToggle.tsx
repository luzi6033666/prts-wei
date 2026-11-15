'use client';
import { useEffect, useState } from 'react';

/** Dark (official-site look) / light (PRTS look). The choice is stored locally and applied before first paint by the
 *  inline script in the root layout, so there is no flash. */
export default function ThemeToggle() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  useEffect(() => { setTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'); }, []);
  const flip = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    const el = document.documentElement;
    el.classList.add('theming');
    el.dataset.theme = next;
    try { localStorage.setItem('pl-theme', next); } catch { /* private mode */ }
    setTheme(next);
    window.setTimeout(() => el.classList.remove('theming'), 300);
  };
  return (
    <button type="button" id="theme-toggle" onClick={flip} aria-label={theme === 'dark' ? '切换到浅色主题' : '切换到深色主题'} title={theme === 'dark' ? '切换到浅色主题' : '切换到深色主题'}
      className="disp flex shrink-0 items-center border border-line2 text-[11px] font-bold leading-none tracking-[0.12em] hover:border-ink">
      <span className={'px-1.5 py-1.5 ' + (theme === 'dark' ? 'bg-ink text-bg' : 'text-dim')}>DARK</span>
      <span className={'px-1.5 py-1.5 ' + (theme === 'light' ? 'bg-ink text-bg' : 'text-dim')}>LIGHT</span>
    </button>
  );
}
