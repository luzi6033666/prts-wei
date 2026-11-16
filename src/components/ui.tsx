import type { ReactNode } from 'react';
import type { Confidence } from '@/lib/schema';
import { PROF_NAME, tierLabel } from '@/lib/format';

export function Panel({ children, className = '', inner = '', title, code, right }: { children: ReactNode; className?: string; inner?: string; title?: ReactNode; code?: string; right?: ReactNode }) {
  return (
    <div className={'frame cut' + (className ? ' ' + className : '')}>
      <div className={'cut pnl' + (inner ? ' ' + inner : '')}>
        {title !== undefined && (
          <div className="pnl-h">
            <div>{code && <code>{code}</code>}{title}</div>
            {right}
          </div>
        )}
        {title !== undefined ? <div className="p-4">{children}</div> : children}
      </div>
    </div>
  );
}

export function Section({ id, title, code, children, note }: { id?: string; title: string; code?: string; children: ReactNode; note?: ReactNode }) {
  return (
    <section id={id} className="sec">
      <div className="sec-h">
        {code && <code>{code}</code>}
        <h2>{title}</h2>
        {note && <small>{note}</small>}
      </div>
      {children}
    </section>
  );
}

/**
 * Where a piece of content comes from, in words. The A–D grade letters are an audit label and appear only on
 * the sources page (GradeLetter); everywhere else the default is silent and only exceptions get a label:
 * the wiki is game data unless marked, the guides are player experience / engine output unless marked.
 */
export type ProvKind = 'data' | 'text' | 'single' | 'guess' | 'exp' | 'calc';
export const PROV: Record<ProvKind, { label: string; tone: 'b' | 'c' | 'd'; title: string }> = {
  data: { label: '游戏数据', tone: 'b', title: '游戏数据：解包客户端数据，与 PRTS 一致' },
  text: { label: '游戏原文', tone: 'b', title: '游戏原文：游戏内 / PRTS 的规则原文' },
  single: { label: '单一来源', tone: 'c', title: '单一来源：只有一个来源，未能交叉核对' },
  guess: { label: '推测', tone: 'c', title: '推测：由字段名或文本推断，未经实测' },
  exp: { label: '玩家经验', tone: 'd', title: '玩家经验：来自玩家攻略与帖子，未经实测' },
  calc: { label: '推算', tone: 'd', title: '推算：本站引擎根据游戏数据计算，未经实测' },
};

export function Prov({ k, title, className }: { k: ProvKind; title?: string; className?: string }) {
  const p = PROV[k];
  return <span className={'pv ' + p.tone + (className ? ' ' + className : '')} data-prov={k} title={title ?? p.title}>{p.label}</span>;
}

/** Item-level marker: silent for the default (A/B game data, or no grade); C → 单一来源 (or 推测), D → 玩家经验. */
export function ConfidenceBadge({ c, guess, title }: { c: Confidence | null | undefined; guess?: boolean; title?: string }) {
  if (c === 'C') return <Prov k={guess ? 'guess' : 'single'} title={title} />;
  if (c === 'D') return <Prov k="exp" title={title} />;
  return null;
}

/** Says once what a whole guide area is, so blocks inside need no per-block label. */
export function GuideZoneNote({ kinds = ['exp', 'calc'], children }: { kinds?: ProvKind[]; children?: ReactNode }) {
  return (
    <span className="zone-note" data-zone="guide">
      <span className="inline-flex gap-1">{kinds.map((k) => <Prov key={k} k={k} />)}</span>
      <span>{children ?? '攻略区的内容是玩家经验和本站推算，未经游戏内实测，仅供参考'}</span>
    </span>
  );
}

/** The raw audit letter. Only for the sources page, which explains the grades. */
export function GradeLetter({ c }: { c: Confidence }) {
  return <span className={'cb ' + c} title={c + ' 级'}>{c}</span>;
}

export function GuessBadge({ title }: { title?: string }) {
  return <Prov k="guess" title={title} className="ml-1" />;
}

export function Missing({ reason = '未知' }: { reason?: string }) {
  return <span className="missing inline-flex items-center gap-1 text-xs text-dim" title={reason}><span className="num">∅</span><span>{reason}</span></span>;
}

export function ProfBadge({ prof, name }: { prof: string | null; name?: string | null }) {
  const label = name ?? (prof ? PROF_NAME[prof] : null);
  if (!label) return <Missing reason="职业未知" />;
  return <span className="prof">{label}</span>;
}

export function TierBadge({ tier }: { tier: number }) {
  return <span className="tier">{tierLabel(tier)}阶</span>;
}

export function Rarity({ r }: { r: number | null }) {
  if (r === null) return <Missing reason="星级未知" />;
  return <span className="num text-[11px] text-muted">{r}★</span>;
}

export function Tag({ children, title, tone = 'muted' }: { children: ReactNode; title?: string; tone?: 'muted' | 'accent' | 'warn' | 'yellow' }) {
  const cls = { muted: 'tg', accent: 'tg a', warn: 'tg w', yellow: 'tg y' }[tone];
  return <span className={cls} title={title}>{children}</span>;
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="border-l-2 border-line2 pl-3">
      <div className="text-[11px] tracking-wider text-muted">{label}</div>
      <div className="num text-xl text-ink">{value}</div>
      {sub && <div className="text-[11px] text-dim">{sub}</div>}
    </div>
  );
}

export function KV({ rows }: { rows: [ReactNode, ReactNode][] }) {
  return (
    <dl className="kv">
      {rows.map(([k, v], i) => <div key={i}><dt>{k}</dt><dd>{v}</dd></div>)}
    </dl>
  );
}

export function TableWrap({ children }: { children: ReactNode }) {
  return <div className="max-w-full overflow-x-auto border border-line bg-panel [&_.tbl]:min-w-[560px]">{children}</div>;
}

/** Renders game text: line breaks kept, 【盟约】 and <条件> highlighted. */
export function GameText({ text, className = '' }: { text: string | null | undefined; className?: string }) {
  if (!text) return <Missing reason="未收录" />;
  const parts = text.split(/(【[^】]+】|<[^>]+>)/g);
  return (
    <span className={'prose-game ' + className}>
      {parts.map((p, i) =>
        p.startsWith('【') ? <span key={i} className="hl-bond">{p}</span>
          : p.startsWith('<') ? <span key={i} className="hl-cond">{'‹' + p.slice(1, -1) + '›'}</span>
            : p,
      )}
    </span>
  );
}

export function PageHead({ kicker, title, sub, right }: { kicker?: string; title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <header className="scan mb-6 border-b border-line pb-4 pt-2">
      {kicker && /[A-Za-z]{3,}/.test(kicker) && <span className="ghost" aria-hidden="true">{kicker.match(/[A-Za-z]{3,}(?: [A-Za-z]+)?/)![0]}</span>}
      {kicker && <div className="disp mt-2 text-xs font-bold uppercase tracking-[0.22em] text-accent">{kicker.replace(/\s*·\s*/g, ' // ')}</div>}
      <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl font-extrabold tracking-wide md:text-4xl">{title}</h1>
        {right}
      </div>
      {sub && <div className="mt-2 text-sm text-muted">{sub}</div>}
    </header>
  );
}
/** Raw unpacked fields (keys, codes, IDs) folded away from players. */
export function DevData({ rows, children, title = '开发者数据' }: { rows?: [string, ReactNode][]; children?: ReactNode; title?: string }) {
  return (
    <details className="mt-8 border border-dashed border-line2 p-3 text-xs">
      <summary className="cursor-pointer text-muted hover:text-ink">{title}<span className="ml-2 text-[11px] text-dim">解包原始键名、代码与 ID，供核对使用</span></summary>
      {rows && rows.length > 0 && (
        <dl className="mt-2 grid grid-cols-[minmax(7rem,auto)_1fr] gap-x-4 gap-y-1">
          {rows.map(([k, v], i) => <div key={i} className="contents"><dt className="text-muted">{k}</dt><dd className="num min-w-0 break-all">{v}</dd></div>)}
        </dl>
      )}
      {children && <div className="mt-2 space-y-3">{children}</div>}
    </details>
  );
}
/** Raw key = value dump as one text node (tiny markup; for developer sections only). */
export function RawKV({ obj }: { obj: Record<string, unknown> }) {
  const lines = Object.entries(obj).map(([k, v]) => k + ' = ' + (typeof v === 'number' ? fmtRaw(v) : typeof v === 'string' ? v : JSON.stringify(v)));
  return <pre className="num max-h-96 overflow-auto whitespace-pre-wrap break-all border border-line bg-panel p-2 text-[11px] text-muted">{lines.join('\n')}</pre>;
}
const fmtRaw = (v: number) => (Number.isInteger(v) ? String(v) : String(Math.round(v * 1e6) / 1e6));