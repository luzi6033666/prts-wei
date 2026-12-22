'use client';
import { BondBlock } from './BondChip';
import { Skeleton } from './feedback';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { DOC_TYPE_LABEL, DOC_TYPE_ORDER, runSearch, type SearchDoc, type DocType } from '@/lib/search';

export interface TagInfo { tag: string; desc: string }

const EXAMPLES = ['叠层', '层数', '法术伤害', '资金', '技力', '冻结', 'yinhui', 'wnwdly'];

function Highlight({ text, q }: { text: string; q: string }) {
  const terms = q.trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return <>{text}</>;
  const lower = text.toLowerCase();
  let idx = -1, len = 0;
  for (const t of terms) { const i = lower.indexOf(t.toLowerCase()); if (i >= 0 && (idx < 0 || i < idx)) { idx = i; len = t.length; } }
  if (idx < 0) return <>{text.length > 90 ? text.slice(0, 90) + '…' : text}</>;
  const start = Math.max(0, idx - 30);
  return <>{start > 0 ? '…' : ''}{text.slice(start, idx)}<mark className="bg-accent/25 text-ink">{text.slice(idx, idx + len)}</mark>{text.slice(idx + len, idx + len + 60)}{idx + len + 60 < text.length ? '…' : ''}</>;
}

export default function SearchClient({ seasons, current, tags }: { seasons: { id: string; name: string; isCurrent: boolean }[]; current: string; tags: TagInfo[] }) {
  const [season, setSeason] = useState(current);
  const [docs, setDocs] = useState<SearchDoc[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string[]>([]);
  const [type, setType] = useState<DocType | ''>('');

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const qq = p.get('q'); if (qq) setQ(qq);
    const tg = p.get('tag'); if (tg) setSel(tg.split(',').filter((t) => tags.some((x) => x.tag === t)));
    const s = p.get('season'); if (s && seasons.some((x) => x.id === s)) setSeason(s);
    // a search typed into the header while this page is open
    const onSite = (e: Event) => {
      const d = (e as CustomEvent<{ q: string; season: string | null }>).detail;
      setQ(d.q);
      if (d.season && seasons.some((x) => x.id === d.season)) setSeason(d.season);
    };
    window.addEventListener('site-search', onSite);
    return () => window.removeEventListener('site-search', onSite);
  }, [seasons, tags]);

  useEffect(() => {
    let alive = true;
    setDocs(null); setErr(null);
    fetch('/search-index/' + season + '.json')
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() as Promise<SearchDoc[]>; })
      .then((d) => { if (alive) setDocs(d); })
      .catch((e: unknown) => { if (alive) setErr(String(e)); });
    return () => { alive = false; };
  }, [season]);

  const hits = useMemo(() => (docs ? runSearch(docs, q, sel) : []), [docs, q, sel]);
  const grouped = useMemo(() => {
    const m = new Map<DocType, typeof hits>();
    for (const h of hits) { if (type && h.doc.t !== type) continue; m.set(h.doc.t, [...(m.get(h.doc.t) ?? []), h]); }
    return DOC_TYPE_ORDER.filter((t) => m.has(t)).map((t) => [t, m.get(t) ?? []] as const);
  }, [hits, type]);
  const counts = useMemo(() => { const c: Partial<Record<DocType, number>> = {}; for (const h of hits) c[h.doc.t] = (c[h.doc.t] ?? 0) + 1; return c; }, [hits]);
  const toggle = (t: string) => setSel((s) => (s.includes(t) ? s.filter((x) => x !== t) : [...s, t]));
  const active = q.trim() !== '' || sel.length > 0;   // a boolean: `0` would render as text

  return (
    <div>
      <div className="flex flex-col gap-3 rounded-[var(--r-lg)] border border-line bg-panel p-3 sm:p-4">
        <div className="flex flex-col gap-2 md:flex-row md:items-center">
          <input autoFocus aria-label="全站搜索" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="输入名称、效果或机制关键词（空格分隔多个词）" className="h-10 w-full flex-1 rounded-[var(--r-md)] border border-line2 bg-panel px-3 py-2 text-base placeholder:text-dim" />
          <select aria-label="搜索范围：赛季" value={season} onChange={(e) => setSeason(e.target.value)} className="h-10 rounded-[var(--r-md)] border border-line2 bg-panel px-2 text-sm outline-none focus:border-accent">
            {seasons.map((s) => <option key={s.id} value={s.id}>{s.name}{s.isCurrent ? '（当前）' : '（历史）'}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <span className="mr-1 text-[11px] text-muted">机制标签</span>
          {tags.map((t) => (
            <button key={t.tag} type="button" title={t.desc} onClick={() => toggle(t.tag)} aria-pressed={sel.includes(t.tag)} className={'rounded-[var(--r-sm)] border px-2 py-0.5 text-xs ' + (sel.includes(t.tag) ? 'border-accent/50 bg-accent/10 text-ink' : 'border-line bg-panel2 text-muted hover:text-ink')}>{t.tag}</button>
          ))}
          {sel.length > 0 && <button type="button" onClick={() => setSel([])} className="mini ml-2">清除标签</button>}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <span className="mr-1 text-[11px] text-muted">类型</span>
          <button type="button" aria-pressed={!type} onClick={() => setType('')} className={'rounded-[var(--r-sm)] border px-2 py-0.5 text-xs ' + (!type ? 'border-accent/50 bg-accent/10 text-ink' : 'border-line bg-panel2 text-muted hover:text-ink')}>全部 {hits.length}</button>
          {DOC_TYPE_ORDER.map((t) => <button key={t} type="button" onClick={() => setType(t)} aria-pressed={type === t} className={'rounded-[var(--r-sm)] border px-2 py-0.5 text-xs ' + (type === t ? 'border-accent/50 bg-accent/10 text-ink' : 'border-line bg-panel2 text-muted hover:text-ink')}>{DOC_TYPE_LABEL[t]} {counts[t] ?? 0}</button>)}
        </div>
      </div>

      <div className="mt-4">
        {err && <p className="text-sm text-warn">索引加载失败：{err}</p>}
        {!docs && !err && <Skeleton rows={6} h={52} label="正在加载索引" />}
        {docs && !active && (
          <div className="text-sm text-muted">
            已载入 <span className="num text-ink">{docs.length}</span> 条记录。试试：
            {EXAMPLES.map((e) => <button key={e} type="button" onClick={() => setQ(e)} className="chip ml-2 hover:border-line2 hover:text-accent">{e}</button>)}
            <p className="mt-2 text-xs text-dim">名字可以打拼音全拼或首字母（yinhui、yh），也认常见简称。名字对上的排最前，其次是机制标签，最后是效果文字。机制标签按特质和效果文字自动打的，鼠标停在标签上能看规则。</p>
          </div>
        )}
        {docs && active && !hits.length && <p className="text-sm text-muted">没有匹配结果。换个简称、拼音首字母，或者去掉一个词试试。</p>}
        {grouped.map(([t, list]) => (
          <section key={t} className="mb-6">
            <h2 className="mb-2 text-sm font-semibold">{DOC_TYPE_LABEL[t]} <span className="num text-xs text-muted">{list.length}</span></h2>
            <ul className="divide-y divide-line overflow-hidden rounded-[var(--r-lg)] border border-line bg-panel">
              {list.slice(0, 200).map((h) => (
                <li key={h.doc.id}>
                  <Link href={h.doc.h} className="block px-3 py-2.5 hover:bg-panel2">
                    <div className="flex flex-wrap items-baseline gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}{h.doc.im && <img src={h.doc.im} alt="" loading="lazy" className="th self-center" />}{h.doc.t === 'bond' && <BondBlock id={h.doc.id} name={h.doc.n} kind={h.doc.s.startsWith('核心') ? 'core' : 'additional'} size={20} />}<span className="font-medium text-ink">{h.doc.n}</span>
                      <span className={'text-[11px] ' + (h.doc.gone ? 'text-warn' : 'text-muted')} data-gone={h.doc.gone ? 1 : undefined}>{h.doc.s}</span>
                      {h.doc.al && <span className="text-[11px] text-dim">别名 {h.doc.al.join('、')}</span>}
                      {h.doc.g.map((g) => <span key={g} className={'tg ' + (sel.includes(g) ? 'a' : '')}>{g}</span>)}
                    </div>
                    {h.doc.x && <div className="mt-0.5 text-xs text-muted"><Highlight text={h.doc.x.replace(/\n/g, ' ')} q={q} /></div>}
                  </Link>
                </li>
              ))}
            </ul>
            {list.length > 200 && <p className="mt-1 text-[11px] text-dim">仅显示前 200 条</p>}
          </section>
        ))}
      </div>
    </div>
  );
}