import type { Metadata } from 'next';
import Link from 'next/link';
import { MECH_STATUS, MechList, asMechFile } from '@/components/MechanicsBlock';
import { Missing, PageHead, Panel, Section } from '@/components/ui';
import { getIndex } from '@/lib/data';
import { loadMechanics } from '@/lib/view';

export const metadata: Metadata = { title: '方法说明' };

export default function Page() {
  const season = getIndex().current;
  const mf = asMechFile(loadMechanics(season));
  const general = mf ? mf.items.filter((i) => i.subjectIds.length === 0) : [];
  const byStatus: Record<string, number> = {};
  for (const i of mf?.items ?? []) byStatus[i.status] = (byStatus[i.status] ?? 0) + 1;
  return (
    <div className="max-w-3xl">
      <PageHead kicker="METHODOLOGY" title="方法说明" />
      <Section title="数据从哪里来" code="M-01">
        <div className="space-y-2 text-sm leading-relaxed text-muted">
          <p>结构化数据（盟约、干员、策略、装备、模式）取自客户端解包仓库 Kengxxiao/ArknightsGameData，并与 yuanyan3060/ArknightsGameResource 逐字段核对；盟约带公式的效果文本、机变阶段条目取自 PRTS。数据库由构建脚本从原始存档生成，页面不手工改写数据。</p>
          <p>官方公告只用于赛季名称、开放时间、赛季制度等官方明确说明的内容。</p>
        </div>
      </Section>
      <Section title="可信度怎么定" code="M-02">
        <div className="space-y-2 text-sm leading-relaxed text-muted">
          <p>A：官方明确说明或游戏内实测；B：多个可靠来源一致；C：单一可靠来源；D：推测或未经验证。完整说明见 <Link href="/sources/" className="text-accent hover:underline">来源清单</Link>。</p>
          <p>PRTS 与解包同源于客户端数据，所以“已交叉核实”只说明提取无误，不说明游戏实际运行就是这样。表内不存在的机制语义（加算还是乘算、基础攻击还是最终攻击、层数上限、结算顺序）一律标为未知。</p>
          <p>标有“推测”的字段解释（例如盟约激活判定范围、装备主题盟约）是根据字段名与游戏文本对照得出的，未经实测。</p>
        </div>
      </Section>
      <Section title="评分不是游戏内属性" code="M-03">
        <Panel>
          <div className="p-4 text-sm leading-relaxed text-muted">
            <p>攻略与计算器中出现的评分、推荐度均由本站引擎根据游戏数据推算（站内标「推算」，来源记为 src-lab-analysis），用于比较与决策参考，<strong className="text-ink">不是游戏内数值</strong>。本站没有玩家使用率数据，因此不提供“热门”排行。</p>
          </div>
        </Panel>
      </Section>
      <Section title="攻略引擎算法" code="M-03b" note="完整版本见仓库 docs/algorithm.md">
        <div className="space-y-5 text-sm leading-relaxed text-muted">
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-ink">① 特质组件解析</h3>
            <p>把每条干员特质、策略和装备效果文本解析为结构化组件：触发时机、事件、目标盟约、层数、每回合/每场上限、是否需已激活、是否为临时层数。</p>
            <p>构建时与解包 blackboard 的 bond_add_count / max_add_count_per_battle 逐条比对，当前赛季 0 差异。</p>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-ink">② 叠层模型</h3>
            <p>每个叠层来源给出四个数：一次性、保底/回合、典型/回合、上限/回合，并标注可靠性（确定触发 / 依赖技能循环 / 依赖战斗条件 / 依赖运营状态）。</p>
            <ul className="list-disc pl-5 text-xs">
              <li>技能类按自然回复技力模型估算开启次数：1 + ⌊(T − (技力消耗 − 初始技力)) / (技力消耗 + 持续时间)⌋。</li>
              <li>条件触发类按“上限 × 达成比例”估算。</li>
              <li>运营类按可调假设估算（每回合获得干员数、刷新次数等）。</li>
              <li>临时层数不计入固定层数（含装备给的临时层数）。</li>
              <li>盟约自身效果带来的层数：【助力】激活时，休整期结束给每个已激活且有层数的盟约 +2（3 名不同助力 +4）；【阿戈尔】开战吞噬身前一格的干员，吞噬方叠加被吞者等阶的层数。</li>
              <li>吞噬按站位配对安排，但只安排一种：场上 6 名不同阿戈尔时“阿戈尔吞阿戈尔”，至多 3 次（前 3 名被击倒的阿戈尔立刻复活，被吞的一方不损失）。吞其他干员也能叠层，但被吞者开战受 5000 物理伤害、这场基本无法作战，这是战斗上的取舍，本站不做战斗模拟，不替你安排。吞来的攻击力和阻挡数不在计算内。被吞的阿戈尔（含调和干员）会让吞噬沿它的朝向继续：每名被吞者叠一次等阶层数，链头吞掉整条链，攻击力与阻挡都归链头（模板与玩家视频一致），链上第 k 个被吞者承受 k×5000 点伤害。阿戈尔激活时，调和干员也会吞身前的干员。</li>
              <li>回合推演的最后一回合是领袖轮：战斗内效果不能叠层（PRTS 帮助页），只计休整期叠层。</li>
            </ul>
            <p>这些假设都不是游戏数据，计算器中可以修改。</p>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-ink">③ 盟约激活</h3>
            <p>按场上不同干员计数。【远见】【投资人】整备区也计入；【绝技】按精锐数；【独行】在场 2 名及以上即失效。【调和】使场上已有成员的核心盟约 +1，但默认不计入“6 名不同”阶段（该点未知，可切换）。</p>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-ink">④ 盟约组合评分（205 组）。由以下各项相加：</h3>
            <ul className="list-disc pl-5 text-xs">
              <li>干员重合（×2.5，上限 10）；</li>
              <li>交叉叠层（双向 ×2，单向 ×0.75）；</li>
              <li>事件联动（一侧产生的事件被另一侧特质消费，每个消费方 ×2，上限 6）；</li>
              <li>叠层效率（上限 3）；</li>
              <li>成型难度（所需战场位越少越高，上限 2）；</li>
              <li>盟约效果叠层：一方的盟约效果直接给另一方加层数（目前只有【助力】，每回合 +2，按“层数 / 8”计，与叠层效率同一尺度）。</li>
            </ul>
            <p>泛用叠层干员（层数最多的盟约、全部核心盟约等）不计入联动。</p>
            <p>按分位数分级：S 前 10%、A 前 30%、B 前 60%，其余为 C。同分的一组如果跨在分界线上，整组归到多数成员所在的一侧。</p>
            <p>另有“特定条件成立”（满编时放不下）和“不推荐”（零联动）两档。</p>
            <p>“叠层速度排行”只比较每回合叠几层，不是强度：不同盟约每层的价值不同，不能跨盟约当强度比较。</p>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-ink">⑤ 阵容计算器</h3>
            <ul className="list-disc pl-5 text-xs">
              <li>候选集：目标盟约成员、目标盟约叠层者、位置类或泛用叠层干员、锁定干员。</li>
              <li>对 7 个目标（综合、叠层、成本、成型难度、代理战斗力、多盟约、满编）分别做束搜索，宽度 40、深度等于战场位数。</li>
              <li>所有阵容用同一套指标评价；目标盟约必须激活，这是硬约束。</li>
              <li>输出每个目标的最优阵容和 Pareto 前沿（比较维度：叠层、资金、难度、代理战斗力、激活数）。</li>
              <li>同时给出每名成员的边际贡献、移除后是否失效、最佳替代，以及落选干员的最佳换入结果和原因。</li>
            </ul>
            <p>“战斗力”是代理指标（阶级和 + 阶段数 + 激活数），不是伤害计算。</p>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-ink">⑥ 策略反向推荐</h3>
            <p>策略与盟约的亲和度只来自三类证据：解包 relateBondList 或文本点名；事件产生→消费；触发族（获得时、休整期结束时、精锐、装备、刷新、单名干员所有盟约）。</p>
            <p>取亲和度最高的核心盟约，配上最佳附加盟约，再运行计算器，得到四条路线：理论最优、实战稳定（保底占比最高）、低成本、高上限（满编）。</p>
            <p>与任何盟约都无联动的策略会明确标注为“通用策略”。</p>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-ink">⑦ 测试</h3>
            <p>tests/engine.test.ts 共 27 项，覆盖激活条件、叠层计算、多盟约、人数上限、已拥有限制、替换后结果变化、策略联动、关系双向一致。</p>
          </div>
        </div>
      </Section>
      <Section id="mechanics" title="通用机制规则（当前赛季）" code="M-05" note={mf ? '共 ' + mf.items.length + ' 条机制条目：' + Object.entries(byStatus).map(([k, n]) => (MECH_STATUS[k]?.label ?? k) + ' ' + n).join(' / ') : undefined}>
        {mf ? (
          <>
            {mf._meta?.basis && <p className="mb-3 text-xs text-muted">研究依据：{mf._meta.basis}</p>}
            {general.length ? <MechList items={general} legend={mf._meta?.statusLegend} /> : <Missing reason="暂无通用规则条目" />}
            <p className="mt-2 text-[11px] text-dim">针对具体盟约 / 干员 / 策略 / 装备的条目显示在各自的详情页。</p>
          </>
        ) : <div className="text-sm text-muted">机制语义研究进行中。</div>}
      </Section>

      <Section title="素材与版权" code="M-04">
        <p className="text-sm text-muted">游戏图标、立绘、头像版权归鹰角网络所有。本站对干员、策略、敌人只使用自托管的小尺寸缩略图（来源与说明见“来源”页的美术素材一节），盟约仍用文字与色块标识；不使用立绘原图，也不盗链外部图片。</p>
      </Section>
    </div>
  );
}