import { updateLabel } from '@/lib/eras';
import { entityChange } from '@/lib/impact';

/**
 * On an entity's own 图鉴 page: what the balance update in force changed about it (src/lib/impact.ts entityChange),
 * with the same page in the archived version. The page itself always shows the current data; this says what moved,
 * for readers who knew the old values or follow an older guide. Nothing is shown for entities the update left alone.
 * `at` gives this entity's page in another version (the archive keeps the old one).
 */
export default function EntityChange({ season, id, at }: { season: string; id: string; at?: (season: string) => string }) {
  const label = updateLabel(season);
  const c = label ? entityChange(season, id) : null;
  if (!label || !c) return null;
  return (
    <p className="mb-4 border-l-2 border-warn bg-warn/5 px-3 py-2 text-sm leading-relaxed text-ink" id="entity-change" data-added={c.added || undefined}>
      <span className="tg y mr-2">{label}</span>
      {c.added ? '这次调整新加入。' : <>这次调整改了这里：{c.what}。</>}
      {!c.added && at && <> <a className="lnk" href={at(c.old)}>调整前的这一页 →</a></>}
      {' '}<a className="lnk" href={`/${season}/changes/#${c.section}`}>{label}改了什么 →</a>
    </p>
  );
}
