/**
 * Static JSON payload for the ban-position decision tool (ban 位决策器).
 * data/derived/<season>/strategy-affinity.json is produced by scripts/build/build-analysis.ts;
 * only seasons that have derived data get a file. Client fetches /ban-data/<season>/strategy-affinity.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { assetPath } from '@/lib/assets';
import { loadDerived } from '@/lib/derived';
import { updateLabel } from '@/lib/eras';
import { archetypeNotes } from '@/lib/start';
import { seasonIds } from '@/lib/view';

export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
  return seasonIds().filter((season) => loadDerived(season)).map((season) => ({ season, file: 'strategy-affinity.json' }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ season: string; file: string }> }) {
  const { season } = await params;
  const p = path.join(process.cwd(), 'data', 'derived', season, 'strategy-affinity.json');
  if (!fs.existsSync(p)) return new Response('strategy-affinity.json 尚未生成', { status: 404 });
  const data = JSON.parse(fs.readFileSync(p, 'utf8')) as { strategies?: { strategyId: string }[] };
  // 策略发起人图标路径（自托管缩略图，见 data/assets/<赛季>.json）
  const stratImg = Object.fromEntries((data.strategies ?? []).flatMap((s) => { const im = assetPath(season, 'strat', s.strategyId); return im ? [[s.strategyId, im]] : []; }));
  // 速览卡 and the ban notes quote community archetypes: say which predate the latest update and what it changed
  const impact = { label: updateLabel(season), guides: Object.fromEntries(archetypeNotes(season)) };
  return Response.json({ ...data, stratImg, impact });
}
