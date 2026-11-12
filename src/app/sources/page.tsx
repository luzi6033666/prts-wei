import type { Metadata } from 'next';
import { ConfidenceBadge, PageHead, Section, TableWrap } from '@/components/ui';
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

export default function Page() {
  const src = allSources();
  return (
    <div>
      <PageHead kicker="SOURCE REGISTRY" title="来源清单" sub="每条数据通过 sourceId 引用本表（含机制研究层登记的补充来源）。等级定义见下（来源：docs/research/source-list.md）。" />
      <Section title="可信度等级" code="L-01">
        <TableWrap>
          <table className="tbl">
            <thead><tr><th>等级</th><th>定义</th><th>本站适用对象</th></tr></thead>
            <tbody>{(['A', 'B', 'C', 'D'] as Confidence[]).map((c) => <tr key={c}><td><ConfidenceBadge c={c} /></td><td>{CONF_DESC[c].replace(/^.级：/, '')}</td><td className="text-xs text-muted">{APPLIES[c]}</td></tr>)}</tbody>
          </table>
        </TableWrap>
        <p className="mt-2 text-xs text-muted">独立性说明：PRTS 记录页与 SquadPool 的数据都来自同一份客户端数据（版本 26-11-06-12-56-09）。交叉一致能证明提取没有出错，但不能证明游戏实际运行行为，因此解包数据最高记为 B 级。</p>
      </Section>
      <Section id="license" title="内容许可与署名" code="L-00">
        <div className="space-y-2 border border-line bg-panel p-4 text-sm">
          <p>
            本站部分文本来自 <a href="https://prts.wiki/" target="_blank" rel="noreferrer noopener" className="lnk">PRTS（明日方舟中文 Wiki）</a>，按其许可
            {' '}<a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noreferrer noopener license" className="lnk">知识共享 署名-非商业性使用-相同方式共享 4.0 国际（CC BY-NC-SA 4.0）</a>{' '}
            使用。涉及的内容包括盟约带公式的效果文本、装备的 PRTS 原文等；每条数据引用了哪些来源，见下表与各详情页的来源区。这些文本的版权归 PRTS 的原作者所有；依该许可的“相同方式共享”条款，本站对这些文本的改编（拆分、字段化）同样适用 CC BY-NC-SA 4.0。
          </p>
          <p className="text-xs text-muted">
            许可名称与链接核实方式：PRTS MediaWiki API <span className="num">meta=siteinfo&amp;siprop=rightsinfo</span> 返回“知识共享署名-非商业性使用-相同方式共享”，链接 creativecommons.org/licenses/by-nc-sa/4.0/（核实日期 2026-11-12）。
          </p>
          <p className="text-xs text-muted">游戏本身的文本、数值与名称版权归鹰角网络（Hypergryph）所有；本站为非官方、非商业玩家资料站，不使用官方图片、立绘与图标。</p>
        </div>
      </Section>
      <Section title={'来源（' + src.length + '）'} code="L-02">
        <TableWrap>
          <table className="tbl min-w-[760px]">
            <thead><tr><th>等级</th><th>名称</th><th>类型</th><th>版本 / 修订</th><th>访问日期</th><th>备注</th><th>sourceId</th></tr></thead>
            <tbody>
              {src.map((s) => (
                <tr key={s.id}>
                  <td><ConfidenceBadge c={s.grade} /></td>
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