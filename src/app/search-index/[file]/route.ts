import { pinyin } from 'pinyin-pro';
import { buildSearchIndex } from '@/lib/search';
import { loadCurated } from '@/lib/data';
import { getView, seasonIds } from '@/lib/view';
import type { SearchDoc } from '@/lib/search';
import { loadCommunity } from '@/components/analysis/community';

export const dynamic = 'force-static';
export const dynamicParams = false;
export function generateStaticParams() {
  return seasonIds().map((s) => ({ file: s + '.json' }));
}

interface AliasFile { items: { entityId: string; aliases: string[] }[] }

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
  const aliases = new Map<string, string[]>();
  for (const it of loadCurated<AliasFile>(season, 'aliases.json', { items: [] }).items) aliases.set(it.entityId, [...(aliases.get(it.entityId) ?? []), ...it.aliases]);
  const nameOf = new Map<string, string>([...d.operators.map((o) => [o.id, o.name] as const)]);
  const docs = buildSearchIndex(d).map((doc) => {
    const p = doc.t === 'event' ? null : py(nameOf.get(doc.id) ?? doc.n);
    const al = aliases.get(doc.id);
    return { ...doc, ...(p ?? {}), ...(al ? { al } : {}) };
  });
  // community archetypes (grade D, data/curated/<season>/community.json); skipped when the file is absent
  const community: SearchDoc[] = (loadCommunity(season)?.items ?? []).map((it) => {
    const p = py(it.name);
    return {
      t: 'community', id: it.id, n: it.name, s: '社区流派 · D 级（玩家经验，未经实测）',
      x: [it.winCondition, ...(it.claims ?? [])].filter(Boolean).join('\n'), g: [],
      h: '/' + season + '/guides/community/#' + encodeURIComponent(it.id),
      ...(p ?? {}), ...(it.aliases?.length ? { al: it.aliases } : {}),
    };
  });
  return Response.json([...docs, ...community]);
}