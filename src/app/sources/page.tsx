import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { GradeLetter, PageHead, Prov, Section, TableWrap } from '@/components/ui';
import { CONF_DESC } from '@/lib/format';
import type { Confidence } from '@/lib/schema';
import { allSources } from '@/lib/view';

export const metadata: Metadata = { title: '来源清单' };

const TYPE_LABEL: Record<string, string> = { official: '官方公告', unpacked: '客户端解包', wiki: 'Wiki', third_party_tool: '第三方工具', media: '媒体', player: '玩家', analysis: '本站推导' };
const APPLIES: Record<Confidence, string> = {
  A: '官方公告原文；以及今后游戏内实测确认的条目',
  B: '解包表内文本与数值，且与 PRTS 记录一致',
  C: '仅 PRTS 有、或仅解包有的条目（如部分机变条目）',
  D: '媒体或玩家攻略、经验结论；本站引擎推导结论',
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
  const communityCount = all.length - src.length;
  return (
    <div>
      <PageHead kicker="SOURCE REGISTRY" title="来源清单" sub="每条数据通过 sourceId 引用本表（含机制研究层登记的补充来源）。等级定义与站内的显示方式见下（来源：docs/research/source-list.md）。" />
      <Section title="可信度等级" code="L-01">
        <TableWrap>
          <table className="tbl">
            <thead><tr><th>等级</th><th>定义</th><th>本站适用对象</th><th>站内显示为</th></tr></thead>
            <tbody>{(['A', 'B', 'C', 'D'] as Confidence[]).map((c) => <tr key={c} data-grade={c}><td><GradeLetter c={c} /></td><td>{CONF_DESC[c].replace(/^.级：/, '')}</td><td className="text-xs text-muted">{APPLIES[c]}</td><td className="text-xs">{SHOWN[c]}</td></tr>)}</tbody>
          </table>
        </TableWrap>
        <p className="mt-2 text-xs text-muted">独立性说明：PRTS 记录页与 SquadPool 的数据都来自同一份客户端数据（版本 26-11-06-12-56-09）。交叉一致能证明提取没有出错，但不能证明游戏实际运行行为，因此解包数据最高记为 B 级。</p>
        <p className="mt-1 text-xs text-muted">字母只在本页用于核对。其它页面默认不标：图鉴里的内容默认是游戏数据，攻略区默认是玩家经验与本站推算；只有例外才用上表最后一列的文字标出。</p>
      </Section>
      {communityCount > 0 && (
        <Section title="社区来源" code="L-02">
          <p className="text-sm text-muted">社区流派引用了 {communityCount} 个 B 站视频 / 森空岛帖子（D 级）。为控制页面体积，不在此逐条列出：每条社区结论旁都附原文引用与链接，见 <a className="lnk" href="/regulation-s1/guides/community/">社区流派</a>；完整清单在仓库 data/curated/&lt;赛季&gt;/sources-extra.json。</p>
        </Section>
      )}
      <Section id="artwork" title="美术素材" code="L-01">
        <div className="space-y-1 text-sm text-muted">
          <p>干员头像、策略发起人图标、敌人图标、装备图标、地图画面等游戏美术素材的版权归<b className="text-ink">上海鹰角网络科技有限公司</b>所有。本站为非商业同人资料站：图标只以小尺寸缩略图（≤96px，本站转存为 webp）用于识别；地图画面按 PRTS 战场一览的尺寸（910×512）转存，用于对照地形。不提供原图下载。</p>
          <p>获取途径：干员与敌人图标来自 <a className="lnk" href="https://github.com/yuanyan3060/ArknightsGameResource" target="_blank" rel="noreferrer noopener">yuanyan3060/ArknightsGameResource</a>（固定提交，游戏解包素材）；策略发起人图标、装备图标与地图游戏内画面来自 PRTS 文件页（“卫戍协议：盟约 策略发起人 …”“卫戍协议 道具 …”“卫戍协议规程 战场NN 场地K 地图”）。每张图的原始地址记录在仓库 data/assets/&lt;赛季&gt;.json。</p>
          <p className="mt-2">盟约图标来自 PRTS 文件页（“卫戍协议：盟约 icon …”），同样只保留小尺寸。界面字体：标题中的拉丁字母与数字使用 Oswald，数字与代码使用 JetBrains Mono（均为 SIL Open Font License 1.1，随站点自托管）；中文使用读者设备的系统字体。</p>
          <p>如权利方要求，本站将立即移除相关素材。</p>
        </div>
      </Section>
      <Section id="license" title="内容许可与署名" code="L-00">
        <div className="space-y-2 border border-line bg-panel p-4 text-sm">
          <p>
            本站部分文本来自 <a href="https://prts.wiki/" target="_blank" rel="noreferrer noopener" className="lnk">PRTS（明日方舟中文 Wiki）</a>，按其许可
            {' '}<a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noreferrer noopener license" className="lnk">知识共享 署名-非商业性使用-相同方式共享 4.0 国际（CC BY-NC-SA 4.0）</a>{' '}
            使用。
          </p>
          <p>涉及的内容包括盟约带公式的效果文本、装备的 PRTS 原文等；每条数据引用了哪些来源，见下表与各详情页的来源区。</p>
          <p>这些文本的版权归 PRTS 的原作者所有；依该许可的“相同方式共享”条款，本站对这些文本的改编（拆分、字段化）同样适用 CC BY-NC-SA 4.0。</p>
          <p className="text-xs text-muted">
            许可名称与链接核实方式：PRTS MediaWiki API <span className="num">meta=siteinfo&amp;siprop=rightsinfo</span> 返回“知识共享署名-非商业性使用-相同方式共享”，链接 creativecommons.org/licenses/by-nc-sa/4.0/（核实日期 2026-11-12）。
          </p>
          <p className="text-xs text-muted">游戏本身的文本、数值与名称版权归鹰角网络（Hypergryph）所有；本站为非官方、非商业玩家资料站；美术素材仅以缩略图形式使用，见上方“美术素材”。</p>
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
                  <td className="num text-xs text-muted">{s.version ?? '—'}</td>
                  <td className="num text-xs">{s.accessedAt}</td>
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