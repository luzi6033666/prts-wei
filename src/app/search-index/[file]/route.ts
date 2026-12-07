import { pinyin } from 'pinyin-pro';
import { buildSearchIndex } from '@/lib/search';
import { assetPath } from '@/lib/assets';
import { loadCurated, loadDiy } from '@/lib/data';
import { aliasesByEntity } from '@/lib/nicknames';
import type { AliasFile } from '@/lib/schema';
import { getView, seasonIds } from '@/lib/view';
import type { SearchDoc } from '@/lib/search';
import { loadCommunity } from '@/components/analysis/community';
import { eraOfItem, updateLabel } from '@/lib/eras';
import { previousVersion, removedIds } from '@/lib/impact';
import { href } from '@/lib/format';

export const dynamic = 'force-static';
export const dynamicParams = false;
export function generateStaticParams() {
  return seasonIds().map((s) => ({ file: s + '.json' }));
}

/** Chinese characters of the name only (English appellations and punctuation dropped). */
function py(name: string): { py: string; pi: string } | null {
  const zh = name.replace(/[^\u4e00-\u9fff]/g, '');
  if (!zh) return null;
  const syl = pinyin(zh, { toneType: 'none', type: 'array', v: true }).map((x) => x.toLowerCase());
  return { py: syl.join(''), pi: syl.map((x) => x[0]).join('') };
}

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const season = file.replace(/\.json$/, '');
  const { d } = getView(season);
  const aliases = aliasesByEntity(loadCurated<Pick<AliasFile, 'items'>>(season, 'aliases.json', { items: [] }));
  const nameOf = new Map<string, string>([...d.operators.map((o) => [o.id, o.name] as const)]);
  const docs = buildSearchIndex(d).map((doc) => {
    const p = doc.t === 'event' ? null : py(nameOf.get(doc.id) ?? doc.n);
    const al = aliases.get(doc.id);
    const KIND = { op: 'op', strat: 'strat', equip: 'equip' } as const;
    const im = doc.t in KIND ? assetPath(season, KIND[doc.t as keyof typeof KIND], doc.id) : null;
    return { ...doc, ...(p ?? {}), ...(al ? { al } : {}), ...(im ? { im } : {}) };
  });
  // 自选干员候选 (data/seasons/<season>/diy.json, C 级：盟约由阵营推导)
  const diy = loadDiy(season);
  const bondName = new Map(d.bonds.map((b) => [b.id, b.name]));
  const diyDocs: SearchDoc[] = (diy?.candidates ?? []).map((c) => {
    const p = py(c.name);
    const al = aliases.get(c.id);
    return {
      t: 'diy', id: c.id, n: c.name + (c.appellation ? ' ' + c.appellation : ''),
      s: ['自选 6★', c.professionName ?? c.profession, c.bondIds.map((b) => bondName.get(b) ?? b).join('/'), c.isSystem ? '系统特派' : ''].filter(Boolean).join(' · '),
      x: '', g: [], h: '/' + season + '/diy/#' + encodeURIComponent(c.charId),
      ...(p ?? {}), ...(al ? { al } : {}),
    };
  });
  // what the latest update took out (矩、乌有 after 12.02) is still searched for: list it, linked to the version before
  const label = updateLabel(season);
  const prev = previousVersion(season);
  const still = new Set([...d.operators, ...d.bonds, ...d.strategies, ...d.equipment].map((x) => x.name));   // a renumbered id is not gone
  const gone: SearchDoc[] = !label || !prev ? [] : Object.entries(removedIds(season)).filter(([, e]) => !still.has(e.name)).map(([id, e]) => {
    const p = py(e.name);
    const im = e.kind === 'bond' ? null : assetPath(prev, e.kind, id);
    return {
      t: e.kind, id, n: e.name, s: `${label}后${e.kind === 'op' ? '暂离' : '移除'}了，链接是调整前的资料`, x: '', g: [], h: href[e.kind](prev, id),
      ...(p ?? {}), ...(aliases.get(id) ? { al: aliases.get(id) } : {}), ...(im ? { im } : {}), gone: true,
    };
  });
  // community archetypes (grade D, data/curated/<season>/community.json); skipped when the file is absent
  const community: SearchDoc[] = (loadCommunity(season)?.items ?? []).map((it) => {
    const p = py(it.name);
    const era = label ? eraOfItem(season, it.sources) : 'current';
    const when = era === 'before' ? ` · ${label}前写的` : era === 'mixed' ? ` · 部分写于 ${label}前` : '';
    return {
      t: 'community', id: it.id, n: it.name, s: '社区流派' + when + ' · 玩家经验，没实测过',
      x: [it.winCondition, ...(it.claims ?? [])].filter(Boolean).join('\n'), g: [],
      h: '/' + season + '/guides/community/#' + encodeURIComponent(it.id),
      ...(p ?? {}), ...(it.aliases?.length ? { al: it.aliases } : {}),
    };
  });
  return Response.json([...docs, ...gone, ...diyDocs, ...community]);
}