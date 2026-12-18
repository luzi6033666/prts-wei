import fs from 'node:fs';
import path from 'node:path';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Missing, PageHead, Panel, Section, Stat, TableWrap, Tag } from '@/components/ui';
import { assetIds, type AssetKind } from '@/lib/assets';
import { archivesOf, getIndex, loadDiy } from '@/lib/data';
import { href } from '@/lib/format';
import { getView, loadValidation, seasonValidation } from '@/lib/view';
import { currentBlock, hasUpdate } from '@/lib/versions';

export const metadata: Metadata = { title: '数据状态', description: '各赛季卫戍协议数据的版本和校验结果：错误、警告和提示各有几条。' };

/**
 * 待办清单。原清单抄自 docs/research/data-completeness.md §3（2026-11-12）。数量和“等不等版本更新”都在构建时从当前数据算，
 * 不写死：12.02 调整后，这里曾经还写着 143 名干员、75 名自选候选、“等待版本更新”。
 * 状态词：已完成 / 已处理 / 等待版本更新 / 监控中 / 未知。
 */
function pendingRows(season: string): { item: string; status: string }[] {
  const { d } = getView(season);
  const S = d.season;
  const cur = currentBlock(S);
  const updated = hasUpdate(S);
  const noModule = d.operators.filter((o) => !o.gameSkill?.module).map((o) => o.name);
  const diy = loadDiy(season);
  const evOk = d.events.filter((e) => e.crossVerified);
  const evSingle = d.events.filter((e) => !e.crossVerified).map((e) => e.name);
  const icons = (k: AssetKind) => assetIds(season, k).length;
  const archive = archivesOf(season)[0];
  const nFields = new Set((d.maps ?? []).map((m) => m.fields.length));
  const fieldsPer = nFields.size === 1 ? [...nFields][0] : null;
  return [
    { item: '干员原本的技能与模组（character_table / skill_table / uniequip_table）', status: `已完成。${d.operators.length} 名干员都有默认技能（普通 / 精锐，gameSkill.base / elite）和模组字段（gameSkill.module）${noModule.length ? `；${noModule.join('、')}在解包数据里本来就没有模组` : ''}。见干员页「干员原本技能」。` },
    ...(diy ? [{ item: '自选（DIY）可选干员名单', status: `已完成。${diy.slots.length} 个槽位、${diy.candidates.length} 名候选，其中 ${diy.candidates.filter((c) => c.bondVia === 'faction').length} 名按阵营推出、${diy.candidates.filter((c) => c.altBondIds).length} 名存疑，见「自选干员」页。` }] : []),
    { item: '机变阶段 PRTS 条目与解包事件的映射', status: `已完成。机变事件逐条和解包 effectInfoDataDict 的文本对过，${evOk.length}/${d.events.length} 条与 PRTS 一致。${evSingle.length ? `${evSingle.slice(0, 3).join('、')}${evSingle.length > 3 ? ` 等 ${evSingle.length} 条` : ''}是单一来源，列在上方的“构建问题”里。` : ''}` },
    { item: '领袖与特训敌人的完整数值', status: `已完成。领袖 ${(d.bosses ?? []).length} 个、敌人 ${(d.enemies ?? []).length} 个、地图 ${(d.maps ?? []).length} 张，含生命、攻击、防御、法抗等属性，领袖每个模式的生命值也有。` },
    { item: '机制语义（加算/乘算、层数上限、触发优先级、同帧结算顺序）', status: '未知。配置表中不存在，不去猜。见下方「未知项」表与方法论页。' },
    { item: '修订期禁用的策略名单', status: S.phase === 'open' ? '等待版本更新。官方称修订期会禁用部分策略，名单待开启后确认。当前配置表只有 inactiveModeIds（按模式禁用），无修订期字段。' : '待核对。赛季已不在开放期，禁用名单要按当前游戏数据重新核对。' },
    { item: `序列${S.sequence ?? ''}的版本调整`, status: updated && cur
      ? `已处理。${cur.label}（${cur.from.slice(0, 16).replace('T', ' ')}）起换成游戏数据里的版本块 ${cur.id}，版本更新流程按新数据逐条复核了文本改动、代码里写死的规则和机制考据；改了什么见「版本变化」页${archive ? '，调整前的数据另存为存档版本' : ''}。`
      : '等待版本更新。当前游戏数据只有开放时的版本块，没有调整。' },
    { item: '后续的数值调整', status: `监控中。每天比对解包仓库的新提交，游戏数据出现新的版本块或用到的数值有变化时，由版本更新流程重建数据，并逐条复核文本改动和代码里写死的规则（docs/version-workflow.md）。当前数据版本 ${S.dataVersion}。` },
    { item: '图标与头像', status: `已处理。自托管的小尺寸缩略图共 ${icons('op') + icons('strat') + icons('enemy') + icons('equip')} 张（≤96px webp：干员头像 ${icons('op')}、策略发起人 ${icons('strat')}、敌人 ${icons('enemy')}、装备 ${icons('equip')}），另有地图游戏内画面 ${icons('map')} 张（910×512${fieldsPer ? `，每张战场 ${fieldsPer} 个场地` : ''}）。干员和敌人图标取自 yuanyan3060/ArknightsGameResource 解包素材，策略发起人、装备图标和地图画面取自 PRTS 文件页。/sources 页署名「版权归上海鹰角网络（Hypergryph）所有，非商业同人识别用途」。没有主张官方授权，不提供原图下载` },
  ];
}

/** 客户端数据 / 社区语料中无依据、保持未知、不去猜的项。 */
const UNKNOWN: { item: string; detail: string }[] = [
  { item: '站位推荐的范围与时序建模', detail: '按游戏数据里的静态攻击范围给站位和朝向建议，不推演技能范围、出怪时序和路线。' },
  { item: '每回合金币收入曲线', detail: '不在客户端数据中。「电表倒转」属于玩家经验，这里不推演资金曲线（见社区攻略页「已知差异」）。' },
  { item: '单机模式三块战场的用途与玩家区域归属', detail: '三个场地各在什么情况下用、哪一块是玩家区域，客户端数据里没写。引擎假设「场地 1 有 1 个整备席 → 单人区域」（见地图页说明）。' },
  { item: '盟约阶段效果的实际结算顺序、层数上限、加算/乘算语义', detail: '配置表中不存在，标为未知，不去猜。见 methodology 页。' },
  { item: '社区攻略中未能确认的昵称 / 黑话', detail: '约 20 个（如冬将军、蒂蒂、源源、卡羊）还没确认指谁，先不对应到干员。' },
];

const CHECK_LABEL: Record<string, string> = {
  'not-cross-verified': '未交叉核实（单一来源）',
  'trait-unparsed': '叠层特质未解析出叠层组件',
  'trait-combat-only': '特质只影响战斗、无叠层（未解析）',
  'mechanics-asof': '机制考据没写按哪个版本核对',
  'derived-stale': '引擎阵容或干员数值不是按当前数据算的',
  'strategy-units': '策略赠送的干员和游戏数据对不上',
  'source-stale': '来源清单里的 PRTS 修订和实际抓取的不一致',
  'unlisted-item': '特质提及的物品不在商店装备表',
  'diy-disputed': '自选干员的盟约存疑',
  'diy-community-split': '社区两张图对自选干员说法不一',
  'phase-unknown': '修订期日期未公布',
};
const LEVEL_ZH: Record<string, string> = { error: '错误', warn: '警告', info: '提示' };

/** The build scripts log these in English; show them in Chinese. Unknown patterns stay as written. */
const ISSUE_ZH: [RegExp, string][] = [
  [/^operator (.+) not in PRTS$/, '干员 $1：PRTS 数据里没找到'],
  [/^trait text differs PRTS vs gamedata: (.+)$/, '$1：特质文字 PRTS 与解包不一致'],
  [/^bond (.+): PRTS formula numbers not all matched blackboard \((\d+)\/(\d+)\)$/, '盟约 $1：PRTS 公式里的数字只有 $2/$3 个对上解包参数'],
  [/^(.+): component references unknown bond (.+)$/, '$1：叠层组件引用了未知盟约 $2'],
  [/^event (.+): PRTS text differs from gamedata$/, '事件 $1：PRTS 文字与解包不一致'],
];
const issueZh = (s: string) => { for (const [re, t] of ISSUE_ZH) if (re.test(s)) return s.replace(re, t); return s; };

type UpstreamCheck = {
  checkedAt: string; pinned: string; scope: string; needsResync: boolean;
  latest: { sha: string; date: string; message: string };
  differences: { path: string; kind: string; old?: string; new?: string; reviewed: string | null }[];
};

/** raw/gamedata/upstream_check.json, written by scripts/research/gamedata_watch.py (daily) */
function UpstreamCheckSection() {
  const p = path.join(process.cwd(), 'raw', 'gamedata', 'upstream_check.json');
  const u = fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, 'utf8')) as UpstreamCheck) : null;
  if (!u) return null;
  const same = u.latest.sha === u.pinned;
  const open = u.differences.filter((x) => !x.reviewed);
  return (
    <Section title="上游游戏数据核对" code="SYNC" note={'每天检查 Kengxxiao/ArknightsGameData 是否有新版本，只比对用到的部分：' + u.scope}>
      <div className={'border-l-2 px-3 py-2 text-sm ' + (u.needsResync ? 'border-warn bg-warn/10' : 'border-line2 bg-panel')}>
        <div>当前数据：<span className="num">{u.pinned.slice(0, 10)}</span> · 上游最新：<span className="num">{u.latest.sha.slice(0, 10)}</span>（{u.latest.date.slice(0, 10)}，{u.latest.message}） · 最近核对 <span className="num">{u.checkedAt.slice(0, 16).replace('T', ' ')}</span></div>
        <div className="mt-1">
          {same ? '这里已是最新版本。'
            : u.needsResync ? <b className="text-warn">上游有 {open.length} 处用到的数据改了，还没同步，相关页面可能过时。</b>
              : u.differences.length ? `${u.differences.length} 处相关改动已人工核对，无需同步（见下）。` : '新版本里用到的部分没有改动，无需同步。'}
        </div>
      </div>
      {u.differences.length > 0 && (
        <ul className="mt-2 space-y-1 text-xs text-muted">
          {u.differences.slice(0, 30).map((x, i) => (
            <li key={i}><span className="num text-dim">{x.path}</span> · {x.kind === 'changed' ? '改动' : x.kind === 'added' ? '新增' : '删除'}{x.reviewed ? <span>：已核对 — {x.reviewed}</span> : <span className="text-warn">：未核对</span>}</li>
          ))}
        </ul>
      )}
    </Section>
  );
}

export default function Page() {
  const idx = getIndex();
  const rep = loadValidation();
  return (
    <div>
      <PageHead kicker="DATA STATUS" title="数据状态" sub={rep ? <>数据校验于 <span className="num">{rep.generatedAt.slice(0, 16).replace('T', ' ')}</span>（UTC）</> : <Missing reason="校验报告未生成" />} />
      {rep && (
        <Panel>
          <div className="flex flex-wrap gap-6 p-4">
            <Stat label="错误" value={<span className={rep.counts.error ? 'text-warn' : ''}>{rep.counts.error ?? 0}</span>} />
            <Stat label="警告" value={rep.counts.warn ?? 0} />
            <Stat label="提示" value={rep.counts.info ?? 0} />
          </div>
        </Panel>
      )}

      {idx.seasons.map((s) => {
        const v = seasonValidation(s.id);
        const { d, r } = getView(s.id);
        const unparsed = (v?.findings ?? []).filter((f) => f.check === 'trait-unparsed');
        return (
          <Section key={s.id} title={s.name + (s.label ? ' ' + s.label : s.sequence ? ' 序列' + s.sequence : '')} code={s.isCurrent ? 'CUR' : 'HIS'} note={'数据版本 ' + s.dataVersion}>
            <div className="grid items-start gap-4 lg:grid-cols-2">
              <TableWrap>
                <table className="tbl">
                  <thead><tr><th>级别</th><th>检查项</th><th className="text-right">条数</th></tr></thead>
                  <tbody>
                    {v && Object.keys(v.byCheck).length ? Object.entries(v.byCheck).sort().map(([k, x]) => (
                      <tr key={k}><td><Tag tone={x.level === 'error' ? 'warn' : x.level === 'warn' ? 'yellow' : 'muted'}>{LEVEL_ZH[x.level] ?? x.level}</Tag></td><td title={k.split(':')[1]}>{CHECK_LABEL[k.split(':')[1]] ?? k.split(':')[1]}</td><td className="num text-right">{x.n}</td></tr>
                    )) : <tr><td colSpan={3}><Missing reason="无校验记录" /></td></tr>}
                  </tbody>
                </table>
              </TableWrap>
              <div className="space-y-2 text-sm">
                <div><span className="text-muted">构建问题：</span>{d.season.buildIssues.length ? (() => {
                  const all = [...new Set(d.season.buildIssues)];
                  const li = (x: string) => <li key={x}>{issueZh(x)}</li>;
                  return <><ul className="list-disc pl-5 text-ink">{all.slice(0, 8).map(li)}</ul>{all.length > 8 && <details className="mt-1"><summary className="cursor-pointer pl-5 text-xs text-accent">其余 {all.length - 8} 条</summary><ul className="mt-1 list-disc pl-5 text-ink">{all.slice(8).map(li)}</ul></details>}</>;
                })() : '无'}</div>
                {unparsed.length > 0 && (
                  <div>
                    <div className="text-muted">叠层特质未解析的干员（{unparsed.length}）：</div>
                    <div className="mt-1 flex flex-wrap gap-1">{unparsed.map((f) => { const o = f.id ? r.op.get(f.id) : undefined; return o ? <Link key={f.id} href={href.op(s.id, o.id)} className="border border-line2 px-1.5 text-xs hover:border-accent">{o.name}</Link> : <span key={f.id} className="num text-xs">{f.id}</span>; })}</div>
                  </div>
                )}
              </div>
            </div>
          </Section>
        );
      })}

      <UpstreamCheckSection />
      <Section title="待办清单 · 当前状态" code="TODO" note="逐条对照当前数据核对过。">
        <TableWrap>
          <table className="tbl">
            <thead><tr><th>#</th><th>条目</th><th>状态</th></tr></thead>
            <tbody>{pendingRows(idx.current).map((p, i) => <tr key={i}><td className="num text-muted">{i + 1}</td><td>{p.item}</td><td className="text-xs text-muted">{p.status}</td></tr>)}</tbody>
          </table>
        </TableWrap>
        <p className="mt-2 text-xs text-muted">「已完成 / 已处理」表示已经收录。「等待版本更新 / 监控中」表示要等官方更新，或者还没有依据。「未知」表示解包和社区里都没有依据，不去猜。机制语义、资金曲线、站位这些未知项见下表，攻略推荐不在这里。</p>
      </Section>

      <Section title="未知项" code="未知" note="解包和社区里都没有依据的，标未知，不去推。">
        <TableWrap>
          <table className="tbl">
            <thead><tr><th>#</th><th>条目</th><th>现状</th></tr></thead>
            <tbody>{UNKNOWN.map((u, i) => <tr key={i}><td className="num text-muted">{i + 1}</td><td>{u.item}</td><td className="text-xs text-muted"><Tag tone="yellow">未知</Tag> {u.detail}</td></tr>)}</tbody>
          </table>
        </TableWrap>
      </Section>
    </div>
  );
}
