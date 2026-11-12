import type { Metadata } from 'next';
import Link from 'next/link';
import { Missing, PageHead, Panel, Section, Stat, TableWrap, Tag } from '@/components/ui';
import { getIndex } from '@/lib/data';
import { href } from '@/lib/format';
import { getView, loadValidation, seasonValidation } from '@/lib/view';

export const metadata: Metadata = { title: '数据状态' };

/** Copied from docs/research/data-completeness.md §3「尚未获取的数据（待办）」, 2026-11-12. */
const PENDING: { item: string; status: string }[] = [
  { item: '干员原本的技能与模组（character_table / skill_table / uniequip_table）', status: '原列为待办；当前数据库已收录默认技能与默认模组（gameSkill 字段），以干员页实际显示为准' },
  { item: '自选（DIY）可选干员名单', status: '可获取，P1 处理' },
  { item: '机变阶段 PRTS 条目与解包事件的映射', status: 'P1 处理；当前机变条目均为 C 级单一来源' },
  { item: '领袖与特训敌人的完整数值', status: '可获取，低优先级' },
  { item: '机制语义（加算/乘算、层数上限、触发优先级、同帧结算顺序）', status: '表内不存在，P3 研究；无法确认的保持“未知”' },
  { item: '修订期禁用的策略名单', status: '目前不存在，要等修订期开始' },
  { item: '序列Ⅰ内容更新的内容与日期', status: '目前不存在' },
  { item: '开服后热更新的数值变动', status: '目前没有证据表明发生过，持续监控解包仓库' },
  { item: '图标与头像', status: '等待版权决策；本站目前不使用任何官方图片' },
];

const CHECK_LABEL: Record<string, string> = {
  'not-cross-verified': '未交叉核实（单一来源）',
  'trait-unparsed': '叠层特质未解析出叠层组件',
  'unlisted-item': '特质提及的物品不在商店装备表',
};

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

      <Section title="尚未获取的数据" code="TODO" note="来源：docs/research/data-completeness.md 第 3 节（2026-11-12）">
        <TableWrap>
          <table className="tbl">
            <thead><tr><th>#</th><th>条目</th><th>状态</th></tr></thead>
            <tbody>{PENDING.map((p, i) => <tr key={i}><td className="num text-muted">{i + 1}</td><td>{p.item}</td><td className="text-xs text-muted">{p.status}</td></tr>)}</tbody>
          </table>
        </TableWrap>
        <p className="mt-2 text-xs text-muted">另：盟约层数上限、加算/乘算等在配置表中不存在（❓），推荐装备、适合玩法属于攻略层内容。</p>
      </Section>
    </div>
  );
}
