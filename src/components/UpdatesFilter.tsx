'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Seg } from './filters';

/**
 * “只看” one kind of claim (流派 / 运营 / 干员 …) in a list of 攻略动态 posts. The posts stay server-rendered: the
 * filter sets a data attribute and a small style rule hides the other claims and the posts without a match, and
 * opens the “另有 N 条结论” folds so a match inside one is not missed.
 */
export default function UpdatesFilter({ types, children }: { types: { v: string; label: string; n: number }[]; children: ReactNode }) {
  const [t, setT] = useState('');
  const [shown, setShown] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.querySelectorAll<HTMLDetailsElement>('details[data-more]').forEach((d) => { d.open = !!t && !!d.querySelector('[data-claim-type="' + t + '"]'); });
    setShown(t ? el.querySelectorAll('[data-update-post]:has([data-claim-type="' + t + '"])').length : null);
  }, [t]);
  const css = t ? `[data-type-filter="${t}"] [data-claim-type]:not([data-claim-type="${t}"]),[data-type-filter="${t}"] [data-update-post]:not(:has([data-claim-type="${t}"])),[data-type-filter="${t}"] [data-day-group]:not(:has([data-claim-type="${t}"])){display:none}` : '';
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1" id="updates-filter">
        <Seg label="只看" value={t} onChange={setT} options={[{ v: '', label: '全部' }, ...types.map((x) => ({ v: x.v, label: x.label + ' ' + x.n }))]} />
        {shown !== null && <span className="num text-xs text-muted">{shown} 篇帖子有这类结论</span>}
      </div>
      {css && <style>{css}</style>}
      <div ref={box} data-type-filter={t || undefined}>{children}</div>
    </div>
  );
}
