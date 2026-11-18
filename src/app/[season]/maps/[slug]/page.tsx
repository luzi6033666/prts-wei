import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { MapGrid, TILE_STYLE } from '@/components/MapGrid';
import { Provenance } from '@/components/Sources';
import { DevData, KV, PageHead, Section, Tag } from '@/components/ui';
import { assetEntry } from '@/lib/assets';
import { mapSlug, modesText } from '@/lib/enemies';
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
  return { title: m ? '战场 ' + m.code + ' · 地图' : '地图' };
}

const DEPLOY_LABEL: Record<string, string> = { 'any:LOWLAND': '地面可部署格（近战/远程均可）', 'any:HIGHLAND': '高地可部署格（近战/远程均可）', 'ranged:HIGHLAND': '高台（仅远程）', 'melee:LOWLAND': '地面（仅近战）' };

function Field({ f, m, season }: { f: MapField; m: GameMap; season: string }) {
  const kinds = new Set(f.palette.map((p) => p.kind));
  const terrain = f.palette.filter((p) => p.kind === 'terrain');
  const units = f.units.filter((u) => !u.hidden);
  const unitNames = [...new Set(units.map((u) => u.name ?? u.key))];
  const hiddenN = f.units.length - units.length;
  const shot = assetEntry(season, 'map', m.id + '_' + f.index);
  return (
    <Section id={'field-' + f.index} title={'场地 ' + f.index} code={m.code + '-' + f.index} note={f.width + ' 列 × ' + f.height + ' 行 · ' + f.levelId}>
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
        {units.length > 0 && <span className="inline-flex items-center gap-1"><span className="inline-block h-3 w-3 bg-accent2" />预置装置（首字）</span>}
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
          ['玩家分区', <span key="p" className="text-xs">整备区段数推断为该场地的玩家数（每段 10 格 = 整备区上限 10）；各玩家可部署格的归属未在关卡文件中标注（playerSideMask 全为 {f.playerSideMasks.join('/')}），<b>未知</b></span>],
          ['预置装置', unitNames.length ? unitNames.join('、') + '（' + units.length + ' 个）' : '无'],
          ...(hiddenN ? [['隐藏装置', hiddenN + ' 个（hidden=true，未绘制）']] as [string, ReactNode][] : []),
          ['部署上限 / 初始生命', (f.options.characterLimit ?? '—') + ' / ' + (f.options.maxLifePoint ?? '—')],
        ]} />
      </div>
      {terrain.some((t) => t.blackboard) && <p className="mt-2 text-xs text-muted">地形参数（解包 blackboard）：{terrain.map((t) => Object.entries(t.blackboard ?? {}).map(([k, v]) => k + '=' + v).join('，')).join('；')}</p>}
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
  return (
    <div>
      <PageHead kicker="BATTLEFIELD" title={'战场 ' + m.code}
        sub={<span className="flex flex-wrap items-center gap-2">
          {m.specialTerrain.map((t) => <Tag key={t.tileKey} tone="yellow">{t.name ?? t.tileKey}</Tag>)}
          {(m.prts?.devices ?? []).map((x) => <Tag key={x}>{x}</Tag>)}
          <a className="lnk text-xs" href={'/' + season + '/maps/'}>← 地图一览</a>
        </span>} />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0">
          <Section title="可出现的模式" code="01" note="stageDatasDict.mode；百分比 = 本图 weight / 该模式全部候选战场 weight 之和（假设按权重随机抽取，未实测）">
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
          <p className="mb-2 mt-6 text-xs text-dim">坐标 (行,列)：行号从画面上方 0 开始，列号从左 0 开始。方向依据：关卡文件中每条敌人路线都从出发点走到防守点，且 PRTS 地图截图中整备区位于画面下方。三个场地各自的使用场景未知。</p>
          {m.fields.map((f) => <Field key={f.index} f={f} m={m} season={season} />)}
        </div>
        <aside className="space-y-6">
          <Section title="来源" code="03"><Provenance p={m} /></Section>
          <Section title="合成关卡" code="04" note="用途未知">
            <p className="text-xs text-muted">解包另有一张 {m.composite.width}×{m.composite.height} 的合成关卡 <span className="num">{m.composite.levelId}</span>，按格子逐一比对，其中包含：</p>
            <ul className="mt-1 text-xs">{[...new Set(m.composite.placements.map((p) => p.field))].map((fi) => <li key={fi}>场地 {fi} × {m.composite.placements.filter((p) => p.field === fi).length}（左上角 {m.composite.placements.filter((p) => p.field === fi).map((p) => '(' + p.r + ',' + p.c + ')').join(' ')}）</li>)}</ul>
            <p className="mt-1 text-xs text-dim">推测与联合模拟中多名玩家的场地拼合有关，未核实。</p>
          </Section>
        </aside>
      </div>
      <DevData rows={[['stageId', m.stageId], ['weight', String(m.weight)], ['modes', m.modeIds.map((x) => modeName.get(x) ?? x).join('、')], ['fields', m.fields.map((f) => f.levelId).join(' ')]]} />
    </div>
  );
}