import type { MetadataRoute } from 'next';
import { slug } from '@/lib/relations';
import { getIndex } from '@/lib/data';
import { getView, seasonIds } from '@/lib/view';
import { mapSlug } from '@/lib/enemies';
import { loadCommunity, communityHref } from '@/components/analysis/community';
import { loadRunGuides, loadUpdates, runHref, updatesByDay } from '@/lib/research';
import { loadMultiBond, multiHref } from '@/lib/multiBond';

export const dynamic = 'force-static';
const BASE = 'https://prts.luzi66.de';
const SECTIONS = ['', 'bonds/', 'operators/', 'diy/', 'strategies/', 'equipment/', 'events/', 'enemies/', 'maps/', 'modes/', 'graph/', 'guides/', 'guides/ban/', 'guides/combos/', 'guides/stacking/', 'guides/community/', 'guides/run/', 'guides/core-stacks/', 'guides/updates/', 'guides/multi/', 'calculator/', 'builder/', 'tools/', 'wiki/'];

export default function sitemap(): MetadataRoute.Sitemap {
  const current = getIndex().current;
  const urls: MetadataRoute.Sitemap = ['/', '/search/', '/sources/', '/data-status/', '/methodology/'].map((p) => ({ url: BASE + p, priority: p === '/' ? 1 : 0.5 }));
  for (const s of seasonIds()) {
    const { d } = getView(s);
    if (d.season.archive) continue;   // noindex, see [season]/layout.tsx
    const pr = s === current ? 0.8 : 0.3;
    for (const sec of SECTIONS) urls.push({ url: BASE + '/' + s + '/' + sec, priority: pr });
    for (const b of d.bonds) {
      urls.push({ url: BASE + '/' + s + '/bonds/' + slug(b.id) + '/', priority: pr });
      urls.push({ url: BASE + '/' + s + '/guides/bonds/' + slug(b.id) + '/', priority: pr * 0.5 });
    }
    for (const o of d.operators) urls.push({ url: BASE + '/' + s + '/operators/' + slug(o.id) + '/', priority: pr });
    for (const x of d.strategies) urls.push({ url: BASE + '/' + s + '/strategies/' + slug(x.id) + '/', priority: pr });
    for (const e of d.equipment) urls.push({ url: BASE + '/' + s + '/equipment/' + slug(e.id) + '/', priority: pr });
    for (const b of d.bosses ?? []) urls.push({ url: BASE + '/' + s + '/enemies/' + b.bossId + '/', priority: pr * 0.5 });
    for (const m of d.maps ?? []) urls.push({ url: BASE + '/' + s + '/maps/' + mapSlug(m) + '/', priority: pr * 0.5 });
    for (const it of loadCommunity(s)?.items ?? []) urls.push({ url: BASE + communityHref(s, it.id), priority: pr * 0.5 });
    for (const a of loadRunGuides(s)?.archetypes ?? []) urls.push({ url: BASE + runHref(s, a.archetypeId), priority: pr * 0.5 });
    for (const it of loadMultiBond(s)?.items ?? []) urls.push({ url: BASE + multiHref(s, it.id), priority: pr * 0.5 });
    const u = loadUpdates(s);
    for (const d of u ? updatesByDay(u) : []) urls.push({ url: BASE + '/' + s + '/guides/updates/' + d.day + '/', priority: pr * 0.3 });
  }
  return urls;
}