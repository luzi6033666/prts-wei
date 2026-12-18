import type { Metadata } from 'next';
import { clip, seasonName } from '@/lib/pageMeta';
import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { DeviceIcon, MapGrid, TILE_STYLE } from '@/components/MapGrid';
import { Provenance } from '@/components/Sources';
import { DevData, KV, PageHead, Section, Tag } from '@/components/ui';
import { assetEntry } from '@/lib/assets';
import { mapHref, mapSlug, modesText } from '@/lib/enemies';
import EntityChange from '@/components/EntityChange';
import type { GameMap, MapField } from '@/lib/schema';
import { getView, seasonIds } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() {
  return seasonIds().flatMap((season) => (getView(season).d.maps ?? []).map((m) => ({ season, slug: mapSlug(m) })));
}
type P = { params: Promise<{ season: string; slug: string }> };
const find = (season: string, s: string): GameMap | undefined => (getView(season).d.maps ?? []).find((m) => mapSlug(m) === decodeURIComponent(s));
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { season, slug } = await params;
  const m = find(season, slug);
  if (!m) return { title: '地图' };
  const { d } = getView(season);
  const terrain = m.specialTerrain.map((t) => t.name).filter(Boolean);
  return {
    title: '战场 ' + m.code + ' · 地图',
    description: clip(`${seasonName(d.season)}战场 ${m.code}，含 ${m.fields.length} 个场地${terrain.length ? '，特殊地块有' + terrain.join('、') : ''}。可出现的模式：${modesText(m.modeIds, d.modes)}。`),
  };
}

const DEPLOY_LABEL: Record<string, string> = { 'any:LOWLAND': '地面可部署格（近战/远程均可）', 'any:HIGHLAND': '高地可部署格（近战/远程均可）', 'ranged:HIGHLAND': '高台（仅远程）', 'melee:LOWLAND': '地面（仅近战）' };

function Field({ f, m, season }: { f: MapField; m: GameMap; season: string }) {
  const kinds = new Set(f.palette.map((p) => p.kind));
  const terrain = f.palette.filter((p) => p.kind === 'terrain');
  const units = f.units.filter((u) => !u.hidden);
  const devices = [...new Map(units.map((u) => [u.key, u.name ?? u.key])).entries()].map(([k, name]) => ({ k, name, n: units.filter((u) => u.key === k).length }));
  const hiddenN = f.units.length - units.length;
  const shot = assetEntry(season, 'map', m.id + '_' + f.index);
  return (
    <Section id={'field-' + f.index} title={'场地 ' + f.index} code={m.code + '-' + f.index} note={f.width + ' 列 × ' + f.height + ' 行'}>
      {shot && (
        <figure className="mb-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={shot.path} alt={'战场 ' + m.code + ' 场地 ' + f.index + ' 游戏内画面'} width={910} height={512} loading="lazy" decoding="async" className="block h-auto w-full max-w-[910px] border border-line bg-panel2" />
          <figcaption className="mt-1 text-[11px] text-dim">游戏内画面，图片来自 PRTS 战场一览（<a className="lnk" href={shot.sourceUrl} target="_blank" rel="noopener noreferrer nofollow">原图</a>，版权归上海鹰角网络所有）。下面的格子图由关卡数据绘制，用来对照坐标、出发点和防守点。</figcaption>
        </figure>
      )}
      <div className="max-w-full overflow-x-auto border border-line bg-panel p-2" tabIndex={0} aria-label="地图格子示意（可横向滚动）">
        <MapGrid f={f} cell={30} title={m.code + ' 场地' + f.index} />
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted">
        {TILE_STYLE.filter((t) => kinds.has(t.kind)).map((t) => (
          <span key={t.kind} className="inline-flex items-center gap-1" title={t.note}><span className="inline-block h-3 w-3" style={{ background: t.fill }} />{t.kind === 'terrain' && terrain[0]?.terrainName ? terrain[0].terrainName : t.label}</span>
        ))}
        {devices.map((v) => <span key={v.k} className="inline-flex items-center gap-1"><DeviceIcon k={v.k} size={14} />{v.name}</span>)}
      </div>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <KV rows={[
          ...Object.entries(f.deployCounts).map(([k, n]) => [DEPLOY_LABEL[k] ?? k, <span key={k} className="num">{n} 格</span>] as [string, ReactNode]),
          ['敌人出发点', <span key="s" className="num">{f.spawns.map(([r, c]) => '(' + r + ',' + c + ')').join(' ') || '—'}</span>],
          ['防守点', <span key="g" className="num">{f.goals.map(([r, c]) => '(' + r + ',' + c + ')').join(' ') || '—'}</span>],
          ...(f.teleIn.length ? [['传送入口 / 出口', <span key="t" className="num">{f.teleIn.map(([r, c]) => '(' + r + ',' + c + ')').join(' ')} → {f.teleOut.map(([r, c]) => '(' + r + ',' + c + ')').join(' ')}</span>] as [string, ReactNode]] : []),
        ]} />
        <KV rows={[
          ['整备区段', <span key="b">{f.benchSegments.length} 段（{f.benchSegments.map((s) => s.size).join(' + ')} 格）</span>],
          ['装备区段', <span key="e">{f.equipSegments.length ? f.equipSegments.length + ' 段（' + f.equipSegments.map((s) => s.size).join(' + ') + ' 格）' : '无'}</span>],
          ['玩家分区', <span key="p" className="text-xs" title={'关卡文件的 playerSideMask 全为 ' + f.playerSideMasks.join('/')}>整备区段数大概就是这个场地的玩家数（每段 10 格，整备区上限 10）。每名玩家能部署哪些格，关卡文件里没标，<b>未知</b></span>],
          ['预置装置', devices.length ? <span key="d" className="flex flex-wrap gap-x-3 gap-y-1">{devices.map((v) => <span key={v.k} className="inline-flex items-center gap-1"><DeviceIcon k={v.k} size={16} />{v.name}<span className="num text-dim">×{v.n}</span></span>)}</span> : '无'],
          ...(hiddenN ? [['隐藏装置', hiddenN + ' 个（图上不画）']] as [string, ReactNode][] : []),
          ['部署上限 / 初始生命', (f.options.characterLimit ?? '—') + ' / ' + (f.options.maxLifePoint ?? '—')],
        ]} />
      </div>
    </Section>
  );
}

export default async function Page({ params }: P) {
  const { season, slug } = await params;
  const { d } = getView(season);
  const m = find(season, slug);
  if (!m) notFound();
  const modeName = new Map(d.modes.map((x) => [x.id, x.name]));
  const byShare = new Map<string, string[]>();
  for (const id of m.modeIds) { const k = String(Math.round((m.weightShare[id] ?? 0) * 1000) / 10); byShare.set(k, [...(byShare.get(k) ?? []), id]); }
  const shareGroups = [...byShare.entries()].sort((a, b) => Number(b[0]) - Number(a[0]));
  const deviceKey = new Map(m.fields.flatMap((f) => f.units).filter((u) => u.name).map((u) => [u.name as string, u.key]));
  const terrainParams = m.fields.flatMap((f) => f.palette.filter((t) => t.kind === 'terrain' && t.blackboard)
    .map((t) => ['场地 ' + f.index + ' 地形参数', Object.entries(t.blackboard ?? {}).map(([k, v]) => k + '=' + v).join('，')] as [string, ReactNode]));
  return (
    <div>
      <PageHead kicker="BATTLEFIELD" title={'战场 ' + m.code}
        sub={<span className="flex flex-wrap items-center gap-2">
          {m.specialTerrain.map((t) => <Tag key={t.tileKey} tone="yellow">{t.name ?? '特殊地块'}</Tag>)}
          {(m.prts?.devices ?? []).map((x) => <Tag key={x}><span className="inline-flex items-center gap-1">{deviceKey.get(x) && <DeviceIcon k={deviceKey.get(x)!} size={14} />}{x}</span></Tag>)}
          <a className="lnk text-xs" href={'/' + season + '/maps/'}>← 地图一览</a>
        </span>} />
      <EntityChange season={season} id={m.id} at={(s) => mapHref(s, m)} />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0">
          <Section title="可出现的模式" code="01" note="百分比是本图在该模式候选战场里的权重占比，假设按权重随机抽，没实测过">
            <ul className="space-y-1 text-sm">
              {shareGroups.map(([share, ids]) => <li key={share}><span className="num text-accent">{share}%</span><span className="text-muted"> · </span>{modesText(ids, d.modes)}</li>)}
            </ul>
            {m.prts && <p className="mt-2 text-xs text-muted">PRTS：{m.prts.modeText.join(' ')} {m.prts.modesMatch ? <span className="text-accent">（与解包一致）</span> : <span className="text-warn">（与解包不一致）</span>}</p>}
          </Section>
          {m.prts && (m.prts.terrain.length > 0 || m.prts.deviceNotes.length > 0) && (
            <Section title="地图机制（PRTS）" code="02">
              <ul className="space-y-1 text-sm">
                {m.prts.terrain.map((t) => <li key={t.name}><b>{t.name}</b>：{t.text}</li>)}
                {m.prts.deviceNotes.map((t) => <li key={t}>装置备注：{t}</li>)}
              </ul>
            </Section>
          )}
          <p className="mb-2 mt-6 text-xs text-dim">坐标写作 (行,列)，从左上角 0 开始数，整备区在画面下方。三个场地各在什么情况下用，目前未知。</p>
          {m.fields.map((f) => <Field key={f.index} f={f} m={m} season={season} />)}
        </div>
        <aside className="space-y-6">
          <Section title="来源" code="03"><Provenance p={m} /></Section>
          <Section title="合成关卡" code="04" note="用途未知">
            <p className="text-xs text-muted">解包里另有一张 {m.composite.width}×{m.composite.height} 的拼合地图，逐格比对后，里面有：</p>
            <ul className="mt-1 text-xs">{[...new Set(m.composite.placements.map((p) => p.field))].map((fi) => <li key={fi}>场地 {fi} × {m.composite.placements.filter((p) => p.field === fi).length}（左上角 {m.composite.placements.filter((p) => p.field === fi).map((p) => '(' + p.r + ',' + p.c + ')').join(' ')}）</li>)}</ul>
            <p className="mt-1 text-xs text-dim">推测与联合模拟中多名玩家的场地拼合有关，未核实。</p>
          </Section>
        </aside>
      </div>
      <DevData rows={[['stageId', m.stageId], ['weight', String(m.weight)], ['modes', m.modeIds.map((x) => modeName.get(x) ?? x).join('、')], ['fields', m.fields.map((f) => f.levelId).join(' ')], ['composite', m.composite.levelId], ...terrainParams]} />
    </div>
  );
}