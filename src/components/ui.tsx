import type { ReactNode } from 'react';
import type { Confidence } from '@/lib/schema';
import { PROF_NAME, tierLabel } from '@/lib/format';
import { ProfIcon } from './ProfIcon';

export function Panel({ children, className = '', inner = '', title, right }: { children: ReactNode; className?: string; inner?: string; title?: ReactNode; code?: string; right?: ReactNode }) {
  return (
    <div className={'frame' + (className ? ' ' + className : '')}>
      <div className={'pnl' + (inner ? ' ' + inner : '')}>
        {title !== undefined && (
          <div className="pnl-h">
            <div>{title}</div>
            {right}
          </div>
        )}
        {title !== undefined ? <div className="p-4">{children}</div> : children}
      </div>
    </div>
  );
}

/** `code` (the v2 “01 //” section numbers) is accepted but no longer shown. */
export function Section({ id, title, children, note }: { id?: string; title: string; code?: string; children: ReactNode; note?: ReactNode }) {
  return (
    <section id={id} className="sec">
      <div className="sec-h">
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
  guess: { label: '推测', tone: 'c', title: '推测：从字段名或文本推断的，没实测过' },
  exp: { label: '玩家经验', tone: 'd', title: '玩家经验：来自玩家攻略和帖子，没实测过' },
  calc: { label: '推算', tone: 'd', title: '推算：引擎按游戏数据算的，没实测过' },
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
      <span>{children ?? '攻略区是玩家经验和推算，没实测过。'}</span>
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
  return <span className="prof"><ProfIcon prof={prof} />{label}</span>;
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
    <div className="rounded-[var(--r-lg)] border border-line bg-panel px-4 py-3">
      <div className="text-xs text-dim">{label}</div>
      <div className="num mt-0.5 text-[22px] font-semibold leading-tight text-ink">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-dim">{sub}</div>}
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
  return <div className="max-w-full overflow-x-auto rounded-[var(--r-lg)] border border-line bg-panel [&_.tbl]:min-w-[560px]">{children}</div>;
}

/** Renders game text: line breaks kept, 【盟约】 and <条件> highlighted. */
export function GameText({ text, className = '' }: { text: string | null | undefined; className?: string }) {
  if (!text) return <Missing reason="未收录" />;
  const parts = text.split(/(【[^】]+】|<[^>]+>|\{[a-z_0-9]+\})/g);
  return (
    <span className={'prose-game ' + className}>
      {parts.map((p, i) =>
        p.startsWith('【') ? <span key={i} className="hl-bond">{p}</span>
          : p.startsWith('<') ? <span key={i} className="hl-cond">{'‹' + p.slice(1, -1) + '›'}</span>
            // a value the game fills in at run time ({showtag_value_1}): shown as N, the key in the tooltip
            : /^\{[a-z_0-9]+\}$/.test(p) ? <span key={i} className="num cursor-help rounded-[3px] bg-panel2 px-1 text-ink" title={'游戏里这里显示实时数值（' + p.slice(1, -1) + '）'}>N</span>
              : p,
      )}
    </span>
  );
}

/** English section words of the v2 kickers → the Chinese eyebrow shown in v3 (unknown words are dropped). */
const KICKER_ZH: Record<string, string> = {
  START: '开局', GUIDES: '攻略', 'BOND GUIDE': '攻略', COMMUNITY: '攻略', COMBOS: '计算器', STACKING: '计算器', CALCULATOR: '计算器',
  WIKI: '图鉴', 'BOND INDEX': '图鉴', BOND: '图鉴', 'OPERATOR INDEX': '图鉴', OPERATOR: '图鉴', 'STRATEGY INDEX': '图鉴', STRATEGY: '图鉴',
  'EQUIPMENT INDEX': '图鉴', EQUIPMENT: '图鉴', 'ENEMY INDEX': '图鉴', 'MAP INDEX': '图鉴', BATTLEFIELD: '图鉴', 'MODE INDEX': '图鉴',
  'EVENT INDEX': '图鉴', ENEMY: '图鉴', 'DIY OPERATORS': '图鉴', 'RELATION GRAPH': '图鉴', SEARCH: '搜索', 'SOURCE REGISTRY': '参考', METHODOLOGY: '参考', 'DATA STATUS': '参考',
};
export function eyebrowOf(kicker?: string): string | null {
  if (!kicker) return null;
  const out: string[] = [];
  for (const t of kicker.split(/\s*[·/]+\s*/)) {
    const z = /[\u4e00-\u9fff]/.test(t) ? t : KICKER_ZH[t.trim().toUpperCase()];
    if (z && !out.includes(z)) out.push(z);
  }
  return out.length ? out.join(' / ') : null;
}

export function PageHead({ kicker, title, sub, right }: { kicker?: string; title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  const eyebrow = eyebrowOf(kicker);
  return (
    <header className="scan mb-8 mt-8 md:mt-10">
      {eyebrow && <div className="eyebrow mb-2">{eyebrow}</div>}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-[26px] leading-tight md:text-[28px]">{title}</h1>
        {right}
      </div>
      {sub && <div className="mt-3 max-w-3xl text-[15px] leading-relaxed text-muted">{sub}</div>}
    </header>
  );
}
/** an unpacked key / field path (camelCase, snake_case or a dotted path), as opposed to a word */
const IDENT_PART = /([A-Za-z][A-Za-z0-9_.]*[A-Za-z0-9_](?:\[\d+\])?(?:\.[A-Za-z0-9_]+)*)/;
const isIdent = (w: string) => /^[a-z]/.test(w) && (w.includes('_') || /[a-z][A-Z]/.test(w) || (/\.[A-Za-z]/.test(w) && w.length > 6) || /\[\d+\]/.test(w));
/**
 * Research notes that name unpacked keys (evidence, model notes, review records): the keys are set as code so they
 * read as references rather than prose. Plain text otherwise; no markup is interpreted.
 */
export function TechText({ text }: { text: string }) {
  const parts = text.split(IDENT_PART);
  return <>{parts.map((w, i) => (i % 2 === 1 && isIdent(w) ? <code key={i} className="dev rounded-[3px] bg-panel2 px-1">{w}</code> : w))}</>;
}
/** Raw unpacked fields (keys, codes, IDs) folded away from players. */
export function DevData({ rows, children, title = '开发者数据' }: { rows?: [string, ReactNode][]; children?: ReactNode; title?: string }) {
  return (
    <details className="mt-10 rounded-[var(--r-lg)] border border-dashed border-line2 p-3 text-xs">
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
  return <pre className="dev max-h-96 overflow-auto whitespace-pre-wrap break-all rounded-[var(--r-md)] border border-line bg-panel p-2 text-[11px] text-muted">{lines.join('\n')}</pre>;
}
const fmtRaw = (v: number) => (Number.isInteger(v) ? String(v) : String(Math.round(v * 1e6) / 1e6));