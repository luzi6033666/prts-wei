'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { reducedMotion } from '@/lib/motion';

/** A result number that counts from its last value to the new one. The final text is what assistive technology reads. */
export function Num({ v, digits = 0 }: { v: number; digits?: number }) {
  const [now, setNow] = useState(v);
  const from = useRef(v);
  useEffect(() => {
    const a = from.current;
    from.current = v;
    if (a === v || reducedMotion()) { setNow(v); return; }
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 360);
      setNow(k === 1 ? v : a + (v - a) * (1 - (1 - k) ** 3));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); setNow(v); };
  }, [v]);
  return <span className="num" aria-label={v.toFixed(digits)}>{now.toFixed(digits)}</span>;
}

/** Placeholder rows while a client-loaded list is on its way: the same block sizes, so the page does not jump. */
export function Skeleton({ rows = 6, h = 72, cols = '', label }: { rows?: number; h?: number; cols?: string; label: string }) {
  return (
    <div role="status" aria-label={label} className={'grid gap-2 ' + cols}>
      {Array.from({ length: rows }, (_, i) => <span key={i} aria-hidden="true" className="skel block rounded-[var(--r-lg)]" style={{ height: h, animationDelay: i * 80 + 'ms' }} />)}
      <span className="sr-only">{label}</span>
    </div>
  );
}

/** Copies a link and says whether it worked; when the browser refuses, the link is shown to copy by hand. */
export function CopyButton({ text, children, className = 'btn h-8 min-h-0 text-xs', id }: { text: () => string; children: ReactNode; className?: string; id?: string }) {
  const [st, setSt] = useState<'idle' | 'ok' | 'no'>('idle');
  const [url, setUrl] = useState('');
  useEffect(() => { if (st !== 'ok') return; const t = setTimeout(() => setSt('idle'), 1800); return () => clearTimeout(t); }, [st]);
  const copy = async () => {
    const s = text();
    try { await navigator.clipboard.writeText(s); setSt('ok'); } catch { setUrl(s); setSt('no'); }
  };
  return (
    <>
      <button type="button" id={id} className={className + (st === 'ok' ? ' !text-conf-a' : '')} onClick={copy}>
        {st === 'ok' ? <><svg viewBox="0 0 12 12" width={12} height={12} aria-hidden="true" className="pop"><path d="M2 6.5 4.8 9.2 10 3.4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" /></svg>已复制</> : children}
      </button>
      <span role="status" className="sr-only">{st === 'ok' ? '链接已复制' : ''}</span>
      {st === 'no' && <label className="flex w-full items-center gap-2 text-xs text-muted">浏览器不让自动复制，手动复制：<input readOnly value={url} onFocus={(e) => e.target.select()} autoFocus className="h-7 min-w-0 flex-1 border bg-panel px-2 text-ink" /></label>}
    </>
  );
}
