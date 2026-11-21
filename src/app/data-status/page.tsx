import fs from 'node:fs';
import path from 'node:path';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Missing, PageHead, Panel, Section, Stat, TableWrap, Tag } from '@/components/ui';
import { getIndex } from '@/lib/data';
import { href } from '@/lib/format';
import { getView, loadValidation, seasonValidation } from '@/lib/view';

export const metadata: Metadata = { title: '数据状态' };

/**
 * 原清单抄自 docs/research/data-completeness.md §3「尚未获取的数据（待办）」（2026-11-12）。
 * 现按 2026-11-13 的当前构建逐条核对维护（构建脚本从解包/PRTS 存档生成、npm run validate:data 校验），
 * 不再是 2026-11-12 的静态快照。状态词：已完成 / 已处理 / 等待版本更新 / 监控中 / 未知。
 */
const PENDING: { item: string; status: string }[] = [
  { item: '干员原本的技能与模组（character_table / skill_table / uniequip_table）', status: '已完成 — 143 名干员全部收录默认技能（普通/精锐态，gameSkill.base / elite），默认模组字段齐备（gameSkill.module）；其中 5 名干员（云迹、风絮、冻河、克莱门莎、塔露拉）在解包数据中本就没有模组，字段为空值，属正确记录。见干员页「干员原本技能」；不再是 P1 待办' },
  { item: '自选（DIY）可选干员名单', status: '已完成 — data/seasons/regulation-s1/diy.json 已生成（构建输出 diy: 12 slots、75 candidates，含 32 阵营候选、6 条归属存疑），/diy 页展示；不再是 P1 待办' },
  { item: '机变阶段 PRTS 条目与解包事件的映射', status: '已完成 — 机变事件逐条与解包 effectInfoDataDict 文本比对（build_data.py），145/146 条与 PRTS 一致（已交叉核对），仅 1 条（圆仔·悬赏）只有单一来源并记入 season.json buildIssues；「全部只有单一来源」已不成立' },
  { item: '领袖与特训敌人的完整数值', status: '已完成 — bosses.json 16、enemies.json 261、maps.json 10 均已收录，含 maxHp/atk/def/法抗等属性及领袖逐模式 hp（stats 字段）；不再是低优先级待办' },
  { item: '机制语义（加算/乘算、层数上限、触发优先级、同帧结算顺序）', status: '未知 — 配置表中不存在，保持未知、不猜测填充；不再列为 P3 研究待办。详见下方「未知项」表与方法论页' },
  { item: '修订期禁用的策略名单', status: '等待版本更新 — 官方称修订期会禁用部分策略，但具体名单需等修订期开启才能确认；当前配置表仅有 inactiveModeIds（按模式禁用），无修订期字段，保持监控' },
  { item: '序列Ⅰ内容更新的内容与日期', status: '等待版本更新 — 当前赛季为序列Ⅰ，配置表未收录任何内容更新条目或日期；待官方后续更新后补录' },
  { item: '开服后热更新的数值变动', status: '监控中 — 以当前解包存档为基准尚无数值热更新证据；持续监控解包仓库提交，有变动再逐字段核对' },
  { item: '图标与头像', status: '已处理 — 本站自托管小尺寸缩略图（≤96px webp，共 551 张：干员头像 143、策略发起人 61、敌人 277、装备 70）和地图游戏内画面 30 张（910×512，每张战场 3 个场地），见 public/img/{op,strat,enemy,equip,map} 与 data/assets/regulation-s1.json；干员/敌人图标取自 yuanyan3060/ArknightsGameResource 解包素材，策略发起人图标、装备图标与地图画面取自 PRTS 文件页；/sources 页署名「版权归上海鹰角网络（Hypergryph）所有，非商业同人识别用途」。未主张官方授权，不提供原图下载' },
];

/** 客户端数据 / 社区语料中无依据、保持未知、不猜测填充的项。 */
const UNKNOWN: { item: string; detail: string }[] = [
  { item: '站位推荐的范围与时序建模', detail: '基于 range_table 的静态攻击范围（游戏数据）给出位置/朝向建议；不建模技能改变的攻击范围（技能态），也不推演敌人路线与出现时序（见 src/engine/placement.ts）。' },
  { item: '每回合金币收入曲线', detail: '不在客户端数据中；「电表倒转」等社区经济说法只是玩家经验，引擎不推演资金曲线（见社区攻略页「已知差异」）。' },
  { item: '单机模式三块战场的用途与玩家区域归属', detail: '三个场地分别在何种情况下使用、哪一块属于玩家区域未在客户端数据中说明；引擎按「场地 1 含 1 个整备席 → 视为单人区域」假设（见 maps 页说明与 src/engine/placement.ts）。' },
  { item: '盟约阶段效果的实际结算顺序、层数上限、加算/乘算语义', detail: '配置表中不存在；methodology 页已记为未知，这里保持未知，不猜测填充。' },
  { item: '社区攻略中未能确认的昵称 / 黑话', detail: 'data/curated/regulation-s1/aliases.json 的 _meta.unresolved 约 20 条（如 冬将军、蒂蒂、源源、卡羊 等）保持「待确认」，不猜测映射。' },
];

const CHECK_LABEL: Record<string, string> = {
  'not-cross-verified': '未交叉核实（单一来源）',
  'trait-unparsed': '叠层特质未解析出叠层组件',
  'unlisted-item': '特质提及的物品不在商店装备表',
};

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
    <Section title="上游游戏数据核对" code="SYNC" note={'每天检查 Kengxxiao/ArknightsGameData 是否有新版本；有新版本时只比对本站用到的部分：' + u.scope}>
      <div className={'border-l-2 px-3 py-2 text-sm ' + (u.needsResync ? 'border-warn bg-warn/10' : 'border-line2 bg-panel')}>
        <div>本站数据：<span className="num">{u.pinned.slice(0, 10)}</span> · 上游最新：<span className="num">{u.latest.sha.slice(0, 10)}</span>（{u.latest.date.slice(0, 10)}，{u.latest.message}） · 最近核对 <span className="num">{u.checkedAt.slice(0, 16).replace('T', ' ')}</span></div>
        <div className="mt-1">
          {same ? '本站已是最新版本。'
            : u.needsResync ? <b className="text-warn">上游有 {open.length} 处与本站相关的改动尚未同步，相关页面可能已过时。</b>
              : u.differences.length ? `与本站相关的 ${u.differences.length} 处改动已人工核对，无需同步（见下）。` : '新版本里本站用到的部分没有改动，无需同步。'}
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
      <PageHead kicker="DATA STATUS" title="数据状态" sub={rep ? <>校验报告生成于 <span className="num">{rep.generatedAt}</span>（npm run validate:data）</> : <Missing reason="校验报告未生成" />} />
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
          <Section key={s.id} title={s.name + (s.sequence ? ' 序列' + s.sequence : '')} code={s.isCurrent ? 'CUR' : 'HIS'} note={'数据版本 ' + s.dataVersion}>
            <div className="grid gap-4 lg:grid-cols-2">
              <TableWrap>
                <table className="tbl">
                  <thead><tr><th>级别</th><th>检查项</th><th className="text-right">条数</th></tr></thead>
                  <tbody>
                    {v && Object.keys(v.byCheck).length ? Object.entries(v.byCheck).sort().map(([k, x]) => (
                      <tr key={k}><td><Tag tone={x.level === 'error' ? 'warn' : x.level === 'warn' ? 'yellow' : 'muted'}>{x.level}</Tag></td><td>{CHECK_LABEL[k.split(':')[1]] ?? k.split(':')[1]}<span className="num ml-1 text-[10px] text-dim">{k.split(':')[1]}</span></td><td className="num text-right">{x.n}</td></tr>
                    )) : <tr><td colSpan={3}><Missing reason="无校验记录" /></td></tr>}
                  </tbody>
                </table>
              </TableWrap>
              <div className="space-y-2 text-sm">
                <div><span className="text-muted">构建问题：</span>{d.season.buildIssues.length ? <ul className="list-disc pl-5 text-warn">{d.season.buildIssues.map((x, i) => <li key={i}>{x}</li>)}</ul> : '无'}</div>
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
      <Section title="待办清单 · 当前状态" code="TODO" note="对照当前构建逐条核对（构建脚本生成、npm run validate:data 校验），持续维护；原清单出处 docs/research/data-completeness.md 第 3 节，不再是 2026-11-12 的静态快照。">
        <TableWrap>
          <table className="tbl">
            <thead><tr><th>#</th><th>条目</th><th>状态</th></tr></thead>
            <tbody>{PENDING.map((p, i) => <tr key={i}><td className="num text-muted">{i + 1}</td><td>{p.item}</td><td className="text-xs text-muted">{p.status}</td></tr>)}</tbody>
          </table>
        </TableWrap>
        <p className="mt-2 text-xs text-muted">状态词：「已完成 / 已处理」=已收录进当前数据库或已落地；「等待版本更新 / 监控中」=依赖官方后续版本或尚无证据，非本站待办；「未知」=客户端数据与社区语料中均没有依据，按数据准确性优先原则不猜测填充。机制语义、资金曲线、站位时序等未知项见下表；推荐装备、适合玩法属攻略层内容，不在此列。</p>
      </Section>

      <Section title="未知项（不猜测填充）" code="未知" note="客户端数据与社区语料中没有依据，一律标为未知；引擎不推演、攻略不补齐。来源：docs/reports/P11-review5-guide-corrections.md §5 与站点复查，已对照仓库核对。">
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
