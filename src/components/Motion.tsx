'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { EASE, reducedMotion } from '@/lib/motion';

/** blocks that fade in once when they scroll into view; what is on the first screen is never touched */
const REVEAL = 'main .frame, main .sec-h, main figure, main [data-reveal]';
const STEP = 35, MAX_STEP = 7;

/**
 * Page-level motion, rendered once in the root layout (DESIGN.md §6):
 *  - after an in-site navigation the new page's content fades up (full page loads use the cross-document view transition);
 *  - blocks below the first screen fade in as they scroll into view, a few at a time;
 *  - html[data-live] turns on the @starting-style entrances (globals.css) once the page has settled, so nothing animates
 *    on the first paint;
 *  - the back-to-top button on long pages.
 */
export default function Motion() {
  const path = usePathname() ?? '/';
  const seen = useRef<string | null>(null);
  const [far, setFar] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => { document.documentElement.dataset.live = ''; }, 500);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const main = document.querySelector('main');
    if (!main || reducedMotion()) { seen.current = path; return; }
    if (seen.current !== null && seen.current !== path) main.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: EASE });
    seen.current = path;

    const wait = new Set<HTMLElement>();
    const show = (el: HTMLElement) => { el.classList.remove('rv'); wait.delete(el); };
    const io = new IntersectionObserver((es) => {
      let i = 0;
      for (const e of es) {
        if (!e.isIntersecting) continue;
        const el = e.target as HTMLElement;
        io.unobserve(el); show(el);
        // jumped past (End key, a link to the bottom): already above the screen, nothing to show
        if (e.boundingClientRect.bottom < 0) continue;
        el.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: Math.min(i++, MAX_STEP) * STEP, easing: EASE, fill: 'backwards' });
      }
    }, { rootMargin: '0px 0px -24px 0px' });
    const fold = window.innerHeight;
    for (const el of main.querySelectorAll<HTMLElement>(REVEAL)) {
      const r = el.getBoundingClientRect();
      // inside a closed fold: it is shown by opening the fold, not by scrolling
      if (!r.height || r.top < fold || el.parentElement?.closest('.rv, details:not([open])')) continue;
      el.classList.add('rv'); wait.add(el); io.observe(el);
    }
    const all = () => wait.forEach(show);
    window.addEventListener('beforeprint', all);
    return () => { io.disconnect(); all(); window.removeEventListener('beforeprint', all); };
  }, [path]);

  useEffect(() => {
    let tick = 0;
    const on = () => { tick ||= requestAnimationFrame(() => { tick = 0; setFar(window.scrollY > window.innerHeight * 1.5); }); };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => { window.removeEventListener('scroll', on); cancelAnimationFrame(tick); };
  }, [path]);

  // the calculator keeps its own button at the bottom of the screen
  if (!far || /\/calculator\/?$/.test(path)) return null;
  return (
    <button type="button" id="to-top" aria-label="回到顶部" title="回到顶部" onClick={() => window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' })}
      className="enter fixed bottom-[calc(var(--run-h)+16px)] right-4 z-20 grid h-10 w-10 place-items-center rounded-full border border-line2 bg-panel text-muted hover:border-field hover:text-ink md:right-6">
      <svg viewBox="0 0 16 16" width={16} height={16} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round"><path d="M8 13V3.5M3.8 7.5 8 3.3l4.2 4.2" /></svg>
    </button>
  );
}
