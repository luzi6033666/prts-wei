'use client';
import { useEffect } from 'react';

/**
 * Folded lists (`<details>`) must not hide a link target: when the URL fragment points inside a closed fold, open
 * every fold around it and scroll to it. Rendered once in the root layout, so it covers every page.
 */
export default function HashOpen() {
  useEffect(() => {
    const sync = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id) return;
      const el = document.getElementById(id);
      if (!el) return;
      let opened = false;
      for (let p = el.parentElement; p; p = p.parentElement) {
        if (p instanceof HTMLDetailsElement && !p.open) { p.open = true; opened = true; }
      }
      if (el instanceof HTMLDetailsElement && !el.open) { el.open = true; opened = true; }
      if (opened) el.scrollIntoView({ block: 'start' });
    };
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  return null;
}
