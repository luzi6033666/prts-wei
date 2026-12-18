import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { GradeLetter, PageHead, Prov, Section, TableWrap } from '@/components/ui';
import { CONF_DESC } from '@/lib/format';
import type { Confidence } from '@/lib/schema';
import { allSources, getView } from '@/lib/view';
import { getIndex } from '@/lib/data';
import { currentBlock, hasUpdate } from '@/lib/versions';
import { cnDay, prtsSourcePages } from '@/lib/prts';

export const metadata: Metadata = { title: '来源清单', description: '站内每条卫戍协议数据都指向这里的一个来源，附可信度等级的定义。' };

const TYPE_LABEL: Record<string, string> = { official: '官方公告', unpacked: '客户端解包', wiki: 'Wiki', third_party_tool: '第三方工具', media: '媒体', player: '玩家', analysis: '推算' };
const APPLIES: Record<Confidence, string> = {
  A: '官方公告原文，以及实测确认的条目',
  B: '解包表内文本与数值，且与 PRTS 记录一致',
  C: '仅 PRTS 有、或仅解包有的条目（如部分机变条目）',
  D: '媒体或玩家攻略、经验结论，以及引擎推算的结论',
};
/** How each grade is shown elsewhere on the site: the letters live only on this page. */
const SHOWN: Record<Confidence, ReactNode> = {
  A: <span className="text-muted">不标</span>,
  B: <span className="inline-flex flex-wrap items-center gap-1 text-muted">图鉴里不标；攻略里引用时标 <Prov k="data" /> <Prov k="text" /></span>,
  C: <span className="inline-flex flex-wrap items-center gap-1"><Prov k="single" /><Prov k="guess" /></span>,
  D: <span className="inline-flex flex-wrap items-center gap-1 text-muted"><Prov k="exp" /><Prov k="calc" /><span>攻略区页首说明一次，区内只在混排处标</span></span>,
};

export default function Page() {
  const all = allSources();
  const isCommunity = (id: string) => /^src-(bili|skland|skimg|community)-/.test(id);
  const src = all.filter((s) => !isCommunity(s.id));
  // PRTS pages fetched one by one: each page's own revision, and whether it was edited since the update in force
  const S = getView(getIndex().current).d.season;
  const cb = hasUpdate(S) ? currentBlock(S) : null;
  const pagesCell = (id: string) => {
    const pages = prtsSourcePages(id);
    if (!pages || pages.length < 2) return null;
    return (
      <ul className="mt-1 space-y-0.5 text-[11px] text-dim" data-prts-pages={pages.length}>
        {pages.map((p) => {
          const old = !!cb && Date.parse(p.timestamp) < Date.parse(cb.from);
          return <li key={p.section} data-old={old ? 1 : undefined}>{p.section} rev {p.revid} · {cnDay(p.timestamp)}{old && <span className="text-warn">（{cb!.label}后还没改过）</span>}</li>;
        })}
      </ul>
    );
  };
  const communityCount = all.length - src.length;
  return (
    <div>
      <PageHead kicker="SOURCE REGISTRY" title="来源清单" sub="站内每条数据都指向这里的一个来源。等级定义见下。" />
      <Section title="可信度等级" code="L-01">
        <TableWrap>
          <table className="tbl">
            <thead><tr><th>等级</th><th>定义</th><th>适用对象</th><th>站内显示为</th></tr></thead>
            <tbody>{(['A', 'B', 'C', 'D'] as Confidence[]).map((c) => <tr key={c} data-grade={c}><td><GradeLetter c={c} /></td><td>{CONF_DESC[c].replace(/^.级：/, '')}</td><td className="text-xs text-muted">{APPLIES[c]}</td><td className="text-xs">{SHOWN[c]}</td></tr>)}</tbody>
          </table>
        </TableWrap>
        <p className="mt-2 text-xs text-muted">独立性说明：PRTS 与 SquadPool 的数据同出一源（2026-11-12 核对时两者都是解包 26-11-06-12-56-09 版本）。交叉一致只能说明提取无误，不代表游戏实测行为，因此解包最高记为 B 级。</p>
        <p className="mt-1 text-xs text-muted">分级字母仅供本页核对。图鉴默认是游戏数据，攻略区默认是玩家经验与推算，例外情况才会特别标注。</p>
      </Section>
      {communityCount > 0 && (
        <Section title="社区来源" code="L-02">
          <p className="text-sm text-muted">社区流派引用了 {communityCount} 个 B 站视频和森空岛帖子（D 级），这里不逐条列。每条社区结论旁都有原文和链接，见 <a className="lnk" href="/regulation-s1/guides/community/">社区流派</a>。</p>
        </Section>
      )}
      <Section id="artwork" title="美术素材" code="L-01">
        <div className="space-y-1 text-sm text-muted">
          <p>干员头像、策略发起人图标、敌人图标、装备图标、地图画面等游戏美术素材的版权归<b className="text-ink">上海鹰角网络科技有限公司</b>所有。非商业同人站：图标仅使用小尺寸缩略图（≤96px，转为 webp），地图转存自 PRTS 战场一览（910×512）用于对照地形，不提供原图下载。</p>
          <p>获取途径：干员与敌人图标来自 <a className="lnk" href="https://github.com/yuanyan3060/ArknightsGameResource" target="_blank" rel="noreferrer noopener">yuanyan3060/ArknightsGameResource</a>（固定提交解包素材）。策略发起人、装备图标与地图截图来自 PRTS 文件页，原图地址记录在 data/assets/&lt;赛季&gt;.json。</p>
          <p className="mt-2">盟约图标来自 PRTS 文件页（“卫戍协议：盟约 icon …”），职业图标来自 PRTS 文件页（“图标_职业_…_大图_白”），地图装置图标是各装置 PRTS 页上的技能图标（“技能_…”），同样只保留小尺寸。首页的赛季主题图来自 PRTS 文件页（“活动名称_卫戍协议·规程”），按原尺寸（441×202）使用；模式页的联合模拟奖杯图标来自 PRTS 文件页（“卫戍协议·规程 trophy_level…”），64×64 原尺寸。界面字体：文字使用读者设备的系统字体；代码与 ID 使用 JetBrains Mono（SIL Open Font License 1.1，随站点自托管）。</p>
          <p>如权利方要求，会立即移除相关素材，请在 <a className="lnk" href="https://github.com/luzi6033666/prts-wei/issues/new/choose" target="_blank" rel="noopener noreferrer">GitHub 提 issue</a>。</p>
        </div>
      </Section>
      <Section id="license" title="内容许可与署名" code="L-00">
        <div className="space-y-2 border border-line bg-panel p-4 text-sm">
          <p>
            部分文本来自 <a href="https://prts.wiki/" target="_blank" rel="noreferrer noopener" className="lnk">PRTS（明日方舟中文 Wiki）</a>，按其许可
            {' '}<a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noreferrer noopener license" className="lnk">知识共享 署名-非商业性使用-相同方式共享 4.0 国际（CC BY-NC-SA 4.0）</a>{' '}
            使用。
          </p>
          <p>包含带公式的盟约效果、装备 PRTS 原文等。各条目具体出处见下表和详情页来源区。</p>
          <p>文本版权归 PRTS 原作者所有。依「相同方式共享」条款，拆分与字段化改动同样适用 CC BY-NC-SA 4.0。</p>
          <p className="text-xs text-muted">
            许可名称与链接核实方式：PRTS MediaWiki API <span className="num">meta=siteinfo&amp;siprop=rightsinfo</span> 返回“知识共享署名-非商业性使用-相同方式共享”，链接 creativecommons.org/licenses/by-nc-sa/4.0/（核实于 2026-11-12）。
          </p>
          <p className="text-xs text-muted">游戏文本、数值与名称版权归鹰角网络（Hypergryph）所有。这是非官方、非商业的玩家资料站，美术素材只用缩略图，见上方「美术素材」。</p>
        </div>
      </Section>
      <Section title={'来源（' + src.length + '）'} code="L-02">
        <TableWrap>
          <table className="tbl min-w-[760px]">
            <thead><tr><th>等级</th><th>名称</th><th>类型</th><th>版本 / 修订</th><th>访问日期</th><th>备注</th><th>sourceId</th></tr></thead>
            <tbody>
              {src.map((s) => (
                <tr key={s.id}>
                  <td><GradeLetter c={s.grade} /></td>
                  <td>{s.url ? <a href={s.url} target="_blank" rel="noreferrer noopener" className="underline decoration-line2 underline-offset-2 hover:text-accent">{s.name}</a> : s.name}</td>
                  <td className="whitespace-nowrap text-xs">{TYPE_LABEL[s.type] ?? s.type}</td>
                  <td className="num text-xs text-muted">{s.version ?? '—'}{pagesCell(s.id)}</td>
                  <td className="num whitespace-nowrap text-xs">{s.accessedAt}</td>
                  <td className="text-xs text-muted">{s.note ?? ''}</td>
                  <td className="num text-[11px] text-dim">{s.id}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      </Section>
    </div>
  );
}