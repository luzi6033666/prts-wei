import type { ReactNode } from 'react';
import type { Confidence } from '@/lib/schema';
import { CONF_DESC, PROF_NAME, tierLabel } from '@/lib/format';

export function Panel({ children, className = '', inner = '', title, code, right }: { children: ReactNode; className?: string; inner?: string; title?: ReactNode; code?: string; right?: ReactNode }) {
  return (
    <div className={'frame cut ' + className}>
      <div className={'cut bg-panel h-full ' + inner}>
        {title !== undefined && (
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2">
            <div className="flex items-center gap-2 text-sm font-medium text-ink">
              {code && <span className="num text-[10px] text-accent">{code}</span>}
              {title}
            </div>
            {right}
          </div>
        )}
        <div className={title !== undefined ? 'p-4' : ''}>{children}</div>
      </div>
    </div>
  );
}

export function Section({ id, title, code, children, note }: { id?: string; title: string; code?: string; children: ReactNode; note?: ReactNode }) {
  return (
    <section id={id} className="mt-8 scroll-mt-20">
      <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-line pb-2">
        {code && <span className="num text-xs text-accent">{code}</span>}
        <h2 className="text-base font-semibold tracking-wide text-ink">{title}</h2>
        {note && <span className="text-xs text-muted">{note}</span>}
      </div>
      {children}
    </section>
  );
}

const CONF_CLS: Record<Confidence, string> = {
  A: 'border-conf-a text-conf-a', B: 'border-conf-b text-conf-b', C: 'border-conf-c text-conf-c', D: 'border-conf-d text-conf-d',
};
export function ConfidenceBadge({ c, crossVerified }: { c: Confidence | null | undefined; crossVerified?: boolean }) {
  if (!c) return <span className="num inline-flex items-center border border-line2 px-1.5 text-[11px] text-dim" title="无可信度：数据未公布">—</span>;
  return (
    <span className="inline-flex items-center gap-1">
      <span className={'num inline-flex items-center border px-1.5 text-[11px] leading-5 ' + CONF_CLS[c]} title={CONF_DESC[c]}>{c}</span>
      {crossVerified && <span className="border border-line2 px-1.5 text-[11px] leading-5 text-muted" title="解包表与 PRTS 逐条比对一致（注意：二者同源于客户端数据）">已交叉核实</span>}
    </span>
  );
}

export function GuessBadge({ title = '推测：由字段名与文本对照得出，未经实测' }: { title?: string }) {
  return <span className="ml-1 inline-flex border border-accent2/60 px-1 text-[10px] leading-4 text-accent2" title={title}>推测</span>;
}

export function Missing({ reason = '未知' }: { reason?: string }) {
  return <span className="missing inline-flex items-center gap-1 text-xs text-dim" title={reason}><span className="num">∅</span><span>{reason}</span></span>;
}

export function ProfBadge({ prof, name }: { prof: string | null; name?: string | null }) {
  const label = name ?? (prof ? PROF_NAME[prof] : null);
  if (!label) return <Missing reason="职业未知" />;
  return <span className="inline-flex border border-line2 bg-panel2 px-1.5 text-[11px] leading-5 text-ink" title={prof ?? ''}>{label}</span>;
}

export function TierBadge({ tier }: { tier: number }) {
  return <span className="num inline-flex min-w-7 justify-center border border-accent/50 px-1 text-[11px] leading-5 text-accent" title={'卫戍阶级 ' + tier + '（不是星级）'}>{tierLabel(tier)}阶</span>;
}

export function Rarity({ r }: { r: number | null }) {
  if (r === null) return <Missing reason="星级未知" />;
  return <span className="num text-[11px] text-muted" title={'干员原本星级 ' + r + '★（与卫戍阶级无关）'}>{r}★</span>;
}

export function Tag({ children, title, tone = 'muted' }: { children: ReactNode; title?: string; tone?: 'muted' | 'accent' | 'warn' | 'yellow' }) {
  const cls = { muted: 'border-line2 text-muted', accent: 'border-accent/60 text-accent', warn: 'border-warn/60 text-warn', yellow: 'border-accent2/60 text-accent2' }[tone];
  return <span className={'inline-flex items-center border px-1.5 text-[11px] leading-5 ' + cls} title={title}>{children}</span>;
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
    <dl className="grid grid-cols-[minmax(6rem,auto)_1fr] gap-x-4 gap-y-1.5 text-sm">
      {rows.map(([k, v], i) => (
        <div key={i} className="contents">
          <dt className="text-muted">{k}</dt>
          <dd className="min-w-0 break-words">{v}</dd>
        </div>
      ))}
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
      {kicker && <div className="num mt-2 text-[11px] uppercase tracking-[0.2em] text-accent">{kicker}</div>}
      <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-wide md:text-3xl">{title}</h1>
        {right}
      </div>
      {sub && <div className="mt-2 text-sm text-muted">{sub}</div>}
    </header>
  );
}