import { seasonMeta } from '@/lib/pageMeta';
import DiyBrowser, { type DiyRow } from '@/components/DiyBrowser';
import { SourceList } from '@/components/Sources';
import { ConfidenceBadge, Missing, PageHead, Section, TableWrap } from '@/components/ui';
import { loadCurated, loadDiy } from '@/lib/data';
import { seasonKw } from '@/lib/keywords';
import { profRank, tierLabel } from '@/lib/format';
import { aliasesByEntity } from '@/lib/nicknames';
import type { AliasFile, DiyRule } from '@/lib/schema';
import { getView, seasonParams } from '@/lib/view';

export const dynamicParams = false;
export function generateStaticParams() { return seasonParams(); }
export const generateMetadata = seasonMeta('自选干员', ({ d }, name) => {
  const n = loadDiy(d.season.id)?.candidates.length;
  return n ? `${name}的自选槽位能放哪些 6★ 干员，各算哪个盟约，共 ${n} 名候选。盟约归属是推测的。` : `${name}没有自选干员数据。`;
});

const STATUS: Record<DiyRule['status'], { label: string; cls: string; title: string }> = {
  confirmed: { label: '确认', cls: 'tg a', title: '游戏数据或 PRTS 原文直接写的' },
  inferred: { label: '推导', cls: 'tg y', title: '从游戏数据推出来的，没实测过' },
  unknown: { label: '未知', cls: 'tg w', title: '没有可用来源' },
};

export default async function Page({ params }: { params: Promise<{ season: string }> }) {
  const { season } = await params;
  const { d } = getView(season);
  const diy = loadDiy(season);
  if (!diy) {
    return (
      <div>
        <PageHead kicker="DIY OPERATORS" title="自选干员" sub="本赛季未生成自选干员数据。" />
        <Missing reason={'这个赛季没有自选干员数据（游戏数据里写着 ' + d.season.diySlots + ' 个自选槽位）'} />
      </div>
    );
  }
  const nick = aliasesByEntity(loadCurated<Pick<AliasFile, 'items'>>(season, 'aliases.json', { items: [] }));
  const pw = (p: { nationId: string | null; groupId: string | null; teamId: string | null; main: boolean }) =>
    (p.main ? '' : '副:') + [p.nationId, p.groupId, p.teamId].filter(Boolean).join('/');
  const kw = seasonKw(season);
  const rows: DiyRow[] = diy.candidates.map((c) => ({
    kw: kw(c.id, c.name, c.appellation), id: c.id, charId: c.charId, name: c.name, en: c.appellation, prof: c.profession, profName: c.professionName, position: c.position,
    bondIds: c.bondIds, altBondIds: c.altBondIds, via: c.bondVia, system: c.isSystem, nick: nick.get(c.id) ?? [],
    powers: c.powers.map(pw).filter((x) => x && x !== '副:').join(' · ') || '—', community: c.checks.community, communityNote: c.checks.communityNote, prts: c.checks.prtsPage,
  })).sort((a, b) => Number(a.system) - Number(b.system) || profRank(a.prof) - profRank(b.prof) || a.name.localeCompare(b.name, 'zh'));
  const bonds = d.bonds.map((b) => ({ id: b.id, name: b.name, kind: b.kind }));
  const tiers = [...new Set(diy.slots.map((s) => s.tier))].sort();
  const lim = d.season.constants.diyLimitPerTier ?? {};
  const st = (x: (typeof diy.slots)[number]['states']['base']) => '精英' + x.elite + ' Lv.' + x.level + ' · 技能 ' + x.skillLevel + ' · ' + (x.moduleLevel ? '模组 Stg.' + x.moduleLevel : '无模组');
  const br = diy.bondRule;
  const bname = (id: string) => d.bonds.find((b) => b.id === 'bond.' + id || b.id === id)?.name ?? id;

  return (
    <div>
      <PageHead kicker="DIY OPERATORS" title="自选干员（自选六星）"
        sub={<>第Ⅴ、Ⅵ阶各有自选槽位，玩家把自己持有的 6★ 干员放进去，每局开局时每阶最多带 {Object.values(lim)[0] ?? '?'} 名。下面的候选名单是“可能被自选的全部 6★”（{diy.counts.candidates} 名，含 {diy.counts.system} 名系统特派干员），实际可选取决于你的持有情况。盟约归属是推导的（推测），{diy.counts.disputed} 名存疑。</>} />

      <Section title="候选名单（按盟约分组）" code="C" note="一名干员有两个核心盟约时会出现在两组；昵称来自社区语料（玩家经验），依据见昵称词典">
        <DiyBrowser season={season} rows={rows} bonds={bonds} />
      </Section>

      <Section id="rules" title="规则" note="“确认”是游戏数据或 PRTS 原文直接写的，“推导”是从游戏数据推出来的">
        <div className="space-y-3">
          {diy.rules.map((r) => (
            <div key={r.id} id={'rule-' + r.id} className="border-l-2 border-line2 pl-3">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <b className="text-ink">{r.title}</b>
                <span className={STATUS[r.status].cls} title={STATUS[r.status].title}>{STATUS[r.status].label}</span>
                <ConfidenceBadge c={r.confidence} />
              </div>
              <p className="mt-1 text-sm leading-relaxed">{r.text}</p>
              {r.sources.length > 0 && <details className="mt-1"><summary className="cursor-pointer text-xs text-dim hover:text-ink">来源（{r.sources.length}）</summary><div className="mt-1"><SourceList refs={r.sources} /></div></details>}
            </div>
          ))}
        </div>
      </Section>

      <Section title="槽位与养成状态" code="S" note="游戏数据">
        <TableWrap>
          <table className="tbl min-w-[680px]">
            <thead><tr><th>阶级</th><th className="text-right">槽位</th><th className="text-right">每局上限</th><th>星级要求</th><th>初始状态</th><th>精锐状态</th><th className="text-right">买 / 卖</th><th className="text-right">装备栏</th></tr></thead>
            <tbody>
              {tiers.map((t) => {
                const ss = diy.slots.filter((s) => s.tier === t);
                const s = ss[0];
                return (
                  <tr key={t}>
                    <td>{tierLabel(t)} 阶</td>
                    <td className="num text-right">{ss.length}</td>
                    <td className="num text-right">{lim[String(t)] ?? '—'}</td>
                    <td className="num text-xs">{[...new Set(ss.map((x) => x.rarityRequired))].map((r) => (r && /^TIER_(\d)$/.test(r) ? r.slice(5) + '★' : r ?? '—')).join(' / ')}</td>
                    <td className="text-xs">{st(s.states.base)}</td>
                    <td className="text-xs">{st(s.states.elite)}（{s.states.elite.upgradeFrom ?? '?'} 合 1）</td>
                    <td className="num text-right">{s.states.base.price ? s.states.base.price.buy + ' / ' + s.states.base.price.sell : '—'}</td>
                    <td className="num text-right">{s.states.base.equipSlots ?? '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableWrap>
      </Section>

      <Section title="盟约推导核对" code="V" note="社区名单是玩家经验，只作交叉参考">
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>森空岛 {br.community.posts.map((x) => x.postId.replace('skland:', '') + '《' + x.title + '》').join('、')}（图片转录）：两图都与这里的推导一致 {br.community.match} 人，两图有分歧 {br.community.split.length} 人，两图都不一致 {br.community.mismatch.length} 人{[...br.community.split, ...br.community.mismatch].length > 0 && '：' + [...br.community.split, ...br.community.mismatch].map((m) => m.name + '（' + m.detail + '；这里推导为 ' + (m.derived.join('/') || '协防干员') + '）').join('；')}。</li>
          <li>固定名单中的 {br.calibration.fixedSixStars} 名 6★（盟约由设计者指定）用同一规则复算：不一致 {br.calibration.mismatchSpecific.length} 人{br.calibration.mismatchSpecific.length > 0 && '（' + br.calibration.mismatchSpecific.map((m) => m.name + '：游戏数据 ' + m.table.map(bname).join('/') + '，推导 ' + m.derived.map(bname).join('/')).join('；') + '）'}。</li>
          <li>{diy.counts.disputed} 名候选在“只取最具体一级阵营字段”与“各级字段都参与匹配”两种写法下结果不同，表中标“存疑”。这里用前者，因为它和社区名单一致。</li>
        </ul>
      </Section>
    </div>
  );
}