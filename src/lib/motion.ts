/**
 * Motion helpers (DESIGN.md §6). Only transform and opacity are animated, through the browser's own animation API; every
 * helper does nothing when the visitor asks for reduced motion, and none of them delays or hides content for scripts.
 */
import { useLayoutEffect, useRef, type RefObject } from 'react';

export const EASE = 'cubic-bezier(0.2, 0.7, 0.2, 1)';
export const reducedMotion = () => typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Box { x: number; y: number; w: number; h: number }
/** offset* ignores running transforms, so a second change mid-animation still measures the resting place */
const boxOf = (el: HTMLElement): Box => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });

/**
 * A marker (selected-option thumb, tab underline) that glides from where it was. Put the ref on the container; the marker is
 * the element matching `sel` inside the selected item, so without scripts it is simply drawn in place.
 */
export function useGlide<T extends HTMLElement>(sel: string, dep: unknown): RefObject<T | null> {
  const ref = useRef<T>(null);
  const last = useRef<Box | null>(null);
  useLayoutEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>(sel);
    const host = el?.parentElement;
    if (!el || !host) { last.current = null; return; }
    const to = boxOf(host), from = last.current;
    last.current = to.w ? to : null;
    if (!from || !to.w || (from.x === to.x && from.y === to.y) || reducedMotion()) return;
    el.animate([{ transformOrigin: '0 0', transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) scaleX(${from.w / to.w})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 220, easing: EASE });
  }, [sel, dep]);
  return ref;
}

/** Items of a re-sorted list slide to their new place. Children carry data-k; long lists are left alone. */
export function useReorder<T extends HTMLElement>(dep: unknown, max = 40): RefObject<T | null> {
  const ref = useRef<T>(null);
  const last = useRef(new Map<string, Box>());
  useLayoutEffect(() => {
    const kids = ref.current ? [...ref.current.children].filter((c): c is HTMLElement => c instanceof HTMLElement && !!c.dataset.k) : [];
    const now = new Map(kids.map((k) => [k.dataset.k!, boxOf(k)]));
    const before = last.current;
    last.current = now;
    if (kids.length > max || !before.size || reducedMotion()) return;
    for (const k of kids) {
      const a = before.get(k.dataset.k!), b = now.get(k.dataset.k!)!;
      if (a && (a.x !== b.x || a.y !== b.y)) k.animate([{ transform: `translate(${a.x - b.x}px, ${a.y - b.y}px)` }, { transform: 'none' }], { duration: 260, easing: EASE });
    }
  }, [dep, max]);
  return ref;
}
