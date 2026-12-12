/**
 * Operator page, 推算与玩家经验 tab: for operators whose trait stacks 自身所属盟约, what a 变形同构体 conversion adds
 * (talent rows from the game data), the stacking inference, and curated player notes (op-notes.json) when there are any.
 */
import Link from 'next/link';
import { BondChip } from '@/components/BondChip';
import { isomorphOptions } from '@/engine/lineup';
import { VersionChip } from '@/components/VersionChip';
import { eraOfDates, updateLabel } from '@/lib/eras';
import { previousVersion } from '@/lib/impact';
import { getView } from '@/lib/view';
import { GameText } from '@/components/ui';
import { href } from '@/lib/format';
import { loadOpNotes, opNoteFor, stacksOwnBonds } from '@/lib/opNotes';
export { hasConversionNote } from '@/lib/opNotes';
import type { Operator, SeasonData } from '@/lib/schema';

const platform = (postId: string) => (postId.startsWith('bili:') ? 'B 站' : '森空岛');

export function ConversionNote({ season, o, d }: { season: string; o: Operator; d: SeasonData }) {
  const iso = d.equipment.find((e) => e.isomorph);
  const opts = isomorphOptions(d).filter((r) => !o.bondIds.includes(r.bondId));
  if (!iso || !opts.length || !stacksOwnBonds(o)) return null;
  const file = loadOpNotes(season);
  const note = opNoteFor(season, o.id);
  const bond = new Map(d.bonds.map((b) => [b.id, b]));
  const label = updateLabel(season);
  // notes citing posts from before the update in force, about an operator whose trait that update changed: show the old trait
  const prev = previousVersion(season);
  const oldOp = prev ? getView(prev).r.op.get(o.id) : undefined;
  const oldTrait = oldOp && (oldOp.trait.elite ?? oldOp.trait.base) !== (o.trait.elite ?? o.trait.base) ? oldOp.trait.elite ?? oldOp.trait.base : null;
  const citesBefore = !!note?.points.some((p) => p.refs.some((r) => eraOfDates(season, [r.date]) === 'before'));
  return (
    <div className="space-y-4 text-sm" id="op-convert">
      <p className="leading-relaxed text-muted">
        {o.name}的特质给<b className="font-medium text-ink">自身所属盟约</b>加层。<Link href={href.equip(season, iso.id)} className="lnk">变形同构体</Link>的天赋写明：带上它和另一件对应装备，就多一个盟约。转职后{o.name}算这个盟约的成员，吃得到它的效果；按字面，特质加的层数也会加到新盟约上（这一点是推断，本站没实测）。
      </p>
      <details className="text-xs">
        <summary className="cursor-pointer text-muted">想多哪个盟约，带哪件装备（{opts.length} 个可选）</summary>
        <ul className="mt-2 grid gap-1 sm:grid-cols-2">{opts.map((r) => { const b = bond.get(r.bondId); return (
          <li key={r.bondId} className="flex flex-wrap items-center gap-1">{b ? <BondChip season={season} id={b.id} name={b.name} kind={b.kind} small /> : r.bondId}<span className="text-muted">带{r.label}</span></li>); })}</ul>
      </details>
      {note && (
        <div data-op-notes={o.id}>
          <h3 className="text-sm font-medium text-ink">{note.title}</h3>
          {oldTrait && citesBefore && label && (
            <div className="mt-2 rounded-[var(--r-sm)] border border-warn/50 bg-warn/5 px-2.5 py-2 text-xs leading-relaxed text-muted" data-old-trait>
              {o.name}的特质在{label}里改过，调整前（精锐）是：<GameText text={oldTrait} />。标“{label}前”的帖子是按旧特质玩的。
            </div>
          )}
          <ul className="mt-2 space-y-3">{note.points.map((p, i) => (
            <li key={i}>
              <p className="text-ink">{p.text}</p>
              <ul className="mt-1 space-y-0.5 border-l-2 border-line2 pl-2 text-xs text-muted">{p.refs.map((r, k) => (
                <li key={k} className="break-words">{r.quote ? <span className="text-ink">“{r.quote}”</span> : <span>{r.image}</span>}<span className="text-dim"> · </span><a className="lnk" href={r.url} target="_blank" rel="noopener noreferrer nofollow">{platform(r.postId)} · {r.author}</a><span className="num whitespace-nowrap text-dim"> · {r.date}</span> <VersionChip era={eraOfDates(season, [r.date])} label={label} /></li>))}</ul>
            </li>))}</ul>
          <p className="mt-2 text-[11px] text-dim">从玩家帖子整理，引号里是原话；截图一条是本站对截图的描述。核对于 {file?._meta.checkedAt}。</p>
        </div>
      )}
      <Link href={`/${season}/calculator/?lock=${encodeURIComponent(o.id)}`} className="inline-block text-xs text-accent hover:underline">在阵容计算器里试：③ 里有“变形同构体转职” →</Link>
    </div>
  );
}
