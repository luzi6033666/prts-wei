import { seasonMeta } from '@/lib/pageMeta';
import MapsFilter from '@/components/MapsFilter';
import { DeviceIcon, MapGrid } from '@/components/MapGrid';
import { SourceList } from '@/components/Sources';
import { Missing, PageHead, Tag } from '@/components/ui';
import { assetPath } from '@/lib/assets';
import { mapHref, modesText } from '@/lib/enemies';
import { getView, seasonParams } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() { return seasonParams(); }
export const generateMetadata = seasonMeta('地图一览', ({ d }, name) => d.maps?.length
  ? `${name}的 ${d.maps.length} 张战场，每张的场地画面和可出现的模式。`
  : `${name}没有收录地图数据。`);

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const { d } = getView(season);
  const maps = d.maps ?? [];
  if (!maps.length) return <div><PageHead kicker="MAP INDEX" title="地图一览" /><Missing reason="该赛季未收录地图数据" /></div>;
  const srcIds = [...new Set(maps.flatMap((m) => m.sources.map((s) => s.sourceId)))];
  const shots = new Map(maps.map((m) => [m.id, assetPath(season, 'map', m.id + '_' + m.fields[0].index)]));
  const deviceKey = new Map(maps.flatMap((m) => m.fields.flatMap((f) => f.units)).filter((u) => u.name).map((u) => [u.name as string, u.key]));
  const sameWeight = new Set(maps.map((m) => m.weight)).size === 1;
  const fieldCounts = [...new Set(maps.map((m) => m.fields.length))];
  const fieldsText = fieldCounts.length === 1 ? ` ${fieldCounts[0]} 个` : '几个';
  return (
    <div>
      <PageHead kicker="MAP INDEX" title="地图一览"
        sub={<span>共 {maps.length} 张战场，每张含 {[...new Set(maps.map((m) => m.fields.length))].join('/')} 个场地。可出现模式与 PRTS 战场一览逐张比对{maps.every((m) => m.crossVerified) ? '一致。' : '，有差异，见详情。'}</span>} />
      <div className="mb-4 text-xs"><SourceList refs={srcIds} /></div>
      <MapsFilter total={maps.length} modes={d.modes.filter((x) => maps.some((m) => m.modeIds.includes(x.id))).map((x) => ({ id: x.id, name: x.name, n: maps.filter((m) => m.modeIds.includes(x.id)).length }))}
        devices={[...deviceKey.keys()].filter((x) => maps.some((m) => m.prts?.devices?.includes(x)))}>
        {maps.map((m) => (
          <a key={m.id} href={mapHref(season, m)} data-map-modes={m.modeIds.join(' ')} data-map-devices={(m.prts?.devices ?? []).join('|')} className="frame cut frame-hover block">
            <div className="cut pnl p-3">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="num text-lg text-accent">{m.code}</span>
                {m.specialTerrain.map((t) => <Tag key={t.tileKey} tone="yellow">{t.name ?? '特殊地块'}</Tag>)}
                {(m.prts?.devices ?? []).map((x) => <Tag key={x}><span className="inline-flex items-center gap-1">{deviceKey.get(x) && <DeviceIcon k={deviceKey.get(x)!} size={14} />}{x}</span></Tag>)}
              </div>
              <div className="mt-1 text-xs text-muted">{modesText(m.modeIds, d.modes)}</div>
              <div className="mt-2 max-w-full overflow-hidden">
                {shots.get(m.id)
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={shots.get(m.id)!} alt={'战场 ' + m.code + ' 场地 ' + m.fields[0].index + ' 游戏内画面'} width={910} height={512} loading="lazy" decoding="async" className="block h-auto w-full rounded-[var(--r-md)] bg-panel2" />
                  : <MapGrid f={m.fields[0]} cell={12} labels={false} title={m.code + ' 场地1'} />}
              </div>
              <div className="mt-1 text-[11px] text-dim">场地 {m.fields[0].index} · {shots.get(m.id) ? '游戏内画面，图源 PRTS' : '格子预览'}{sameWeight ? '' : ' · 权重 ' + m.weight}</div>
            </div>
          </a>
        ))}
      </MapsFilter>
      <p className="mt-4 text-xs text-dim">每局按权重从这个模式的候选战场里抽一张（{sameWeight ? `目前每张权重都是 ${maps[0].weight}` : '各张权重不同，卡片上标了各自的权重'}）。每张战场的{fieldsText}场地各在什么情况下用，游戏数据里没写，未知。</p>
    </div>
  );
}
