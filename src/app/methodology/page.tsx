import type { Metadata } from 'next';
import Link from 'next/link';
import { MECH_STATUS, MechList, asMechFile } from '@/components/MechanicsBlock';
import { Missing, PageHead, Panel, Section } from '@/components/ui';
import { getIndex } from '@/lib/data';
import { loadDerived } from '@/lib/derived';
import { loadMechanics } from '@/lib/view';

export const metadata: Metadata = { title: '方法说明', description: '卫戍协议数据从哪里来、可信度怎么定、攻略里的推算怎么算。' };

export default function Page() {
  const season = getIndex().current;
  const pairCount = loadDerived(season)?.pairs.length;
  const mf = asMechFile(loadMechanics(season));
  const general = mf ? mf.items.filter((i) => i.subjectIds.length === 0) : [];
  const byStatus: Record<string, number> = {};
  for (const i of mf?.items ?? []) byStatus[i.status] = (byStatus[i.status] ?? 0) + 1;
  return (
    <div className="max-w-3xl">
      <PageHead kicker="METHODOLOGY" title="方法说明" />
      <Section title="数据从哪里来" code="M-01">
        <div className="space-y-2 text-sm leading-relaxed text-muted">
          <p>盟约、干员、策略、装备、模式数据取自解包仓库 Kengxxiao/ArknightsGameData，并与 yuanyan3060/ArknightsGameResource 逐字段核对。带公式的盟约效果与机变条目取自 PRTS。数据由脚本从原始存档生成，不手工修改。</p>
          <p>官方公告只用于赛季名称、开放时间、赛季制度等官方明确说明的内容。</p>
        </div>
      </Section>
      <Section title="可信度怎么定" code="M-02">
        <div className="space-y-2 text-sm leading-relaxed text-muted">
          <p>A：官方明确说明或实测。B：多来源一致。C：单一可靠来源。D：推测或未验证。完整说明见 <Link href="/sources/" className="text-accent hover:underline">来源清单</Link>。</p>
          <p>PRTS 与解包同源，「已交叉核实」只说明提取无误，不代表游戏实测表现。加算乘算、攻击基准、层数上限、结算顺序等数据里没有的机制一律标为未知。</p>
          <p>标有“推测”的字段（如盟约激活判定范围、装备主题盟约）由字段名与文本对照得出，没实测过。</p>
        </div>
      </Section>
      <Section title="评分不是游戏内属性" code="M-03">
        <Panel>
          <div className="p-4 text-sm leading-relaxed text-muted">
            <p>攻略与计算器的评分、推荐度由游戏数据推算得出（标「推算」），用于横向对比，<strong className="text-ink">不是游戏内数值</strong>。没有玩家使用率数据，不提供「热门」排行。</p>
          </div>
        </Panel>
      </Section>
      <Section title="攻略引擎算法" code="M-03b">
        <div className="space-y-5 text-sm leading-relaxed text-muted">
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-ink">① 特质组件解析</h3>
            <p>把干员特质、策略和装备效果拆成这些字段：触发时机、事件、目标盟约、层数、回合/每场上限、是否需激活、是否临时层数。</p>
            <p>每次上线前都拿解析出的层数和上限，与解包 blackboard 的 bond_add_count / max_add_count_per_battle 逐条比对，游戏数据里的每个版本块都要对得上，否则不能上线。</p>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-ink">② 叠层模型</h3>
            <p>每个叠层来源给出四个数值：一次性、保底/回合、典型/回合、上限/回合，并标注可靠性（确定触发、依赖技能循环、依赖战斗条件、依赖运营状态）。</p>
            <ul className="list-disc pl-5 text-xs">
              <li>技能类按自然回复技力模型估算开启次数：1 + ⌊(T − (技力消耗 − 初始技力)) / (技力消耗 + 持续时间)⌋。</li>
              <li>条件触发类按“上限 × 达成比例”估算。</li>
              <li>运营类按可调假设估算（每回合获得干员数、刷新次数等）。</li>
              <li>临时层数不计入固定层数（含装备给的临时层数）。</li>
              <li>盟约自身层数效果：【助力】激活时休整期结束给每个已激活且有层数的盟约 +2（3 名不同助力 +4）；【阿戈尔】开战吞噬身前一格干员，叠加上被吞者的等阶层数。</li>
              <li>站位只安排 6 名不同阿戈尔时的「阿戈尔吞阿戈尔」，至多 3 次（前 3 名被击倒立刻复活，不损失）。吞其他干员受 5000 物理伤害基本打不了，不做战斗模拟，不替你安排。吞来的攻击力和阻挡不计入。被吞阿戈尔（含调和）沿朝向连环吞：每人叠一次等阶层数，链头继承攻击与阻挡，第 k 人受 k×5000 伤害。调和干员激活时也会吞身前干员。</li>
              <li>最后一回合是领袖轮：战斗内效果不叠层（PRTS 帮助页），只算休整期叠层。</li>
            </ul>
            <p>这些假设都不是游戏数据，计算器中可以修改。</p>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-ink">③ 盟约激活</h3>
            <p>按场上不同干员计数。【远见】【投资人】整备区也算；【绝技】按精锐数；【独行】在场 2 人及以上失效。【调和】给已有成员的核心盟约 +1，默认不算入“6 名不同”阶段（未知项，可切换）。</p>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-ink">④ 盟约组合评分{pairCount ? `（${pairCount} 组）` : ''}。由以下各项相加：</h3>
            <ul className="list-disc pl-5 text-xs">
              <li>干员重合（×2.5，上限 10）；</li>
              <li>交叉叠层（双向 ×2，单向 ×0.75）；</li>
              <li>事件联动（一侧产生的事件被另一侧特质消费，每个消费方 ×2，上限 6）；</li>
              <li>叠层效率（上限 3）；</li>
              <li>成型难度（所需战场位越少越高，上限 2）；</li>
              <li>盟约效果叠层：一方直接给另一方加层数。目前只有【助力】每回合 +2，按“层数 / 8”折算，与叠层效率同尺度。</li>
            </ul>
            <p>泛用叠层干员（层数最多的盟约、全部核心盟约等）不计入联动。</p>
            <p>按分位数分级：S 前 10%、A 前 30%、B 前 60%，其余为 C。同分跨界的按多数成员归类。</p>
            <p>另有“特定条件成立”（满编时放不下）和“不推荐”（零联动）两档。</p>
            <p>“叠层速度排行”只比每回合叠层数。不同盟约每层价值不同，不能跨盟约比强度。</p>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-ink">⑤ 阵容计算器</h3>
            <ul className="list-disc pl-5 text-xs">
              <li>候选集：目标盟约成员、目标盟约叠层者、位置类或泛用叠层干员、锁定干员。</li>
              <li>对 7 个目标（综合、叠层、成本、成型难度、代理战斗力、多盟约、满编）分别做束搜索，宽度 40、深度等于战场位数。</li>
              <li>所有阵容用同一套指标评价，目标盟约必须激活。</li>
              <li>输出各目标的最优阵容与 Pareto 前沿（维度：叠层、资金、难度、代理战斗力、激活数）。</li>
              <li>同时给出每名成员的边际贡献、移除后是否失效、最佳替代，以及落选干员的最佳换入结果和原因。</li>
            </ul>
            <p>“战斗力”是代理指标（阶级和 + 阶段数 + 激活数），不是伤害计算。</p>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-ink">⑥ 策略反向推荐</h3>
            <p>策略与盟约的亲和度取自三类依据：解包 relateBondList 或文本点名；事件产生与消费；触发类型（获得时、休整期结束时、精锐、装备、刷新、单干员所有盟约）。</p>
            <p>核心盟约搭配最佳附加盟约后计算，给出四条路线：理论最优、实战稳定（保底最高）、低成本、高上限（满编）。</p>
            <p>与任何盟约都无联动的策略会明确标注为“通用策略”。</p>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-ink">⑦ 测试</h3>
            <p>引擎有自动测试，覆盖激活条件、叠层计算、多盟约、人数上限、已拥有限制、替换后的结果变化、策略联动和关系双向一致，每次更新数据都会跑。</p>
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
        <p className="text-sm text-muted">游戏图标、立绘、头像版权归鹰角网络所有。干员、策略、敌人、装备、盟约和职业图标都只用自托管的小尺寸缩略图（见「来源」页美术素材一节）；不用立绘原图，不盗链外部图片。</p>
      </Section>
    </div>
  );
}