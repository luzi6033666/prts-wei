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

export function ConfidenceBadge({ c, crossVerified }: { c: Confidence | null | undefined; crossVerified?: boolean }) {
  if (!c) return <span className="cb" title="无可信度：数据未公布">—</span>;
  const b = <span className={'cb ' + c} title={c + ' 级（等级定义见“来源”页）'}>{c}</span>;
  return crossVerified ? <span className="inline-flex gap-1">{b}<span className="tg" title="解包表与 PRTS 逐条比对一致（二者同源于客户端数据）">已交叉核实</span></span> : b;
}

export function GuessBadge({ title = '推测：由字段名与文本对照得出，未经实测' }: { title?: string }) {
  return <span className="tg y ml-1" title={title}>推测</span>;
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