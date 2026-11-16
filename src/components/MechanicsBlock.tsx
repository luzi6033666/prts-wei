import type { Confidence } from '@/lib/schema';
import { ConfidenceBadge, Missing, Tag } from './ui';
import { SourceList } from './Sources';

export interface MechItem {
  id: string; subjectIds: string[]; topic: string; question: string; answer: string;
  status: 'confirmed' | 'inferred' | 'unknown' | string; confidence: Confidence;
  sources: { sourceId: string; ref?: string }[]; evidence?: string; impact?: string;
}
export interface MechFile { _meta?: { statusLegend?: Record<string, string>; basis?: string; generatedAt?: string }; items: MechItem[] }

export const MECH_STATUS: Record<string, { label: string; tone: 'accent' | 'yellow' | 'warn' }> = {
  confirmed: { label: '客户端模板确认（未实测）', tone: 'accent' },
  inferred: { label: '推断', tone: 'yellow' },
  unknown: { label: '未知', tone: 'warn' },
};
export const MECH_TOPIC: Record<string, string> = {
  stacking: '叠层', attribute_formula: '属性公式', activation: '激活', deployment: '部署', economy: '经济', interaction: '交互', other: '其他',
};

export function asMechFile(data: unknown): MechFile | null {
  if (!data || typeof data !== 'object' || !Array.isArray((data as MechFile).items)) return null;
  return data as MechFile;
}

/** Items whose subjectIds include the id; the dedicated entry (mech.bond.*) first. */
export function mechFor(file: MechFile | null, id: string): MechItem[] {
  if (!file) return [];
  return file.items.filter((i) => i.subjectIds.includes(id)).sort((a, b) => Number(b.id.startsWith('mech.bond.')) - Number(a.id.startsWith('mech.bond.')));
}

export function MechList({ items, legend }: { items: MechItem[]; legend?: Record<string, string> }) {
  return (
    <div className="space-y-2">
      {items.map((e) => {
        const st = MECH_STATUS[e.status] ?? { label: e.status, tone: 'yellow' as const };
        return (
          <div key={e.id} className="border border-line bg-panel p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Tag tone={st.tone} title={legend?.[e.status]}>{st.label}</Tag>
              <ConfidenceBadge c={e.confidence} />
              <Tag>{MECH_TOPIC[e.topic] ?? e.topic}</Tag>
            </div>
            <div className="mt-2 font-medium text-ink">{e.question}</div>
            {e.answer ? <p className="prose-game mt-1 text-muted">{e.answer}</p> : <div className="mt-1"><Missing reason="结论未知" /></div>}
            {(e.evidence || e.impact || e.sources.length > 0) && (
              <details className="mt-2 text-xs">
                <summary className="cursor-pointer text-muted hover:text-ink">证据、影响与来源</summary>
                <div className="mt-2 space-y-2 border-l border-line2 pl-3">
                  {e.evidence && <div><span className="text-dim">证据：</span><span className="text-muted">{e.evidence}</span></div>}
                  {e.impact && <div><span className="text-dim" title="机制研究给出的建模方案；本站计算器只实现了其中与盟约激活、层数相关的部分">建模建议（研究笔记）：</span><span className="text-muted">{e.impact}</span></div>}
                  <SourceList refs={e.sources} />
                </div>
              </details>
            )}
          </div>
        );
      })}
      {items.some((e) => e.impact) && <p className="text-[11px] text-dim">“建模建议”是机制研究写给计算器的方案，不代表已经实现：本站计算器只实现了其中与盟约激活、层数有关的部分，属性、伤害与经济公式都没有实现。</p>}
    </div>
  );
}

/** Bond detail block. Never invents content: absent file -> "研究进行中". */
export default function MechanicsBlock({ data, bondId }: { data: unknown | null; bondId: string }) {
  const file = asMechFile(data);
  if (!file) return <div className="border border-dashed border-line2 p-4 text-sm text-muted">机制语义研究进行中。加算/乘算、基础值或最终值、层数上限、结算顺序等在研究完成前一律视为<strong className="text-accent2">未知</strong>。</div>;
  const items = mechFor(file, bondId);
  if (!items.length) return <div className="border border-dashed border-line2 p-4 text-sm text-muted">机制研究中暂无该盟约的条目；相关语义仍为<strong className="text-accent2">未知</strong>。通用规则见 <a href="/methodology/#mechanics" className="text-accent hover:underline">方法说明</a>。</div>;
  return (
    <div>
      <MechList items={items} legend={file._meta?.statusLegend} />
      <p className="mt-2 text-[11px] text-dim">“客户端模板确认”指解包战斗模板/配置直接写明，仍未经游戏内实测。适用于所有盟约的通用规则见 <a href="/methodology/#mechanics" className="text-accent hover:underline">方法说明</a>。</p>
    </div>
  );
}