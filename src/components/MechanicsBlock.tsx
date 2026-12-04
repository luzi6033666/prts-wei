import type { Confidence } from '@/lib/schema';
import { ConfidenceBadge, Missing, Tag, TechText } from './ui';
import { SourceList } from './Sources';
import { versionBlockInfo } from '@/lib/data';

export interface MechItem {
  id: string; subjectIds: string[]; topic: string; question: string; answer: string;
  status: 'confirmed' | 'inferred' | 'unknown' | string; confidence: Confidence;
  sources: { sourceId: string; ref?: string }[]; evidence?: string; impact?: string;
  /** the version block whose game data the entry was last checked against (scripts/build/review_state.py lists entries to re-check) */
  asOf?: string;
}
export interface MechFile { _meta?: { statusLegend?: Record<string, string>; basis?: string; generatedAt?: string }; items: MechItem[] }

export const MECH_STATUS: Record<string, { label: string; tone: 'accent' | 'yellow' | 'warn' }> = {
  confirmed: { label: '游戏数据写明', tone: 'accent' },
  inferred: { label: '推断', tone: 'yellow' },
  unknown: { label: '未知', tone: 'warn' },
};
const STATUS_TITLE: Record<string, string> = { confirmed: '客户端数据里直接写着，没实测过', inferred: '从游戏数据推出来的，没实测过', unknown: '没有可用的依据' };
/** the research notes mark claims with audit letters, e.g. “（B）” “（D，…）”; outside /sources/ they are shown as words */
const LETTER: Record<string, string> = { B: '游戏数据', C: '推测', D: '玩家经验' };
export const deLetter = (t: string) => t.replace(/（([BCD])(?=[，）])/g, (_, g: string) => '（' + LETTER[g]);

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

export function MechList({ items }: { items: MechItem[]; legend?: Record<string, string> }) {
  return (
    <div className="space-y-2">
      {items.map((e) => {
        const st = MECH_STATUS[e.status] ?? { label: e.status, tone: 'yellow' as const };
        const vb = versionBlockInfo(e.asOf);
        return (
          <div key={e.id} className="rounded-[var(--r-lg)] border border-line bg-panel p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Tag tone={st.tone} title={STATUS_TITLE[e.status]}>{st.label}</Tag>
              <ConfidenceBadge c={e.confidence} />
              <Tag>{MECH_TOPIC[e.topic] ?? e.topic}</Tag>
              {vb && !vb.first && <Tag tone="accent" title={`这条在${vb.label}后按新的游戏数据重新核对过`}>按 {vb.label} 核对</Tag>}
            </div>
            <div className="mt-2 font-medium text-ink"><TechText text={deLetter(e.question)} /></div>
            {e.answer ? <p className="prose-game mt-1 text-muted"><TechText text={deLetter(e.answer)} /></p> : <div className="mt-1"><Missing reason="结论未知" /></div>}
            {(e.evidence || e.impact || e.sources.length > 0) && (
              <details className="mt-2 text-xs">
                <summary className="cursor-pointer text-muted hover:text-ink">证据、影响与来源</summary>
                <div className="mt-2 space-y-2 border-l border-line2 pl-3">
                  {e.evidence && <div><span className="text-dim">证据：</span><span className="text-muted"><TechText text={deLetter(e.evidence)} /></span></div>}
                  {e.impact && <div><span className="text-dim" title="机制建模方案：计算器目前只实现了盟约激活与叠层部分">建模建议（研究笔记）：</span><span className="text-muted"><TechText text={deLetter(e.impact)} /></span></div>}
                  <SourceList refs={e.sources} />
                </div>
              </details>
            )}
          </div>
        );
      })}
      {items.some((e) => e.impact) && <p className="text-[11px] text-dim">“建模建议”是机制研究方案。计算器只实现了激活与叠层，暂未实现属性、伤害和经济公式。</p>}
    </div>
  );
}

/** Bond detail block. Never invents content: absent file -> "研究进行中". */
export default function MechanicsBlock({ data, bondId }: { data: unknown | null; bondId: string }) {
  const file = asMechFile(data);
  if (!file) return <div className="rounded-[var(--r-lg)] border border-dashed border-line2 p-4 text-sm text-muted">机制研究中。加算乘算、基础或最终值、层数上限、结算顺序等暂按<strong className="text-accent2">未知</strong>。</div>;
  const items = mechFor(file, bondId);
  if (!items.length) return <div className="rounded-[var(--r-lg)] border border-dashed border-line2 p-4 text-sm text-muted">暂无该盟约的机制研究条目，相关语义仍为<strong className="text-accent2">未知</strong>。通用规则见 <a href="/methodology/#mechanics" className="text-accent hover:underline">方法说明</a>。</div>;
  return (
    <div>
      <MechList items={items} legend={file._meta?.statusLegend} />
      <p className="mt-2 text-[11px] text-dim">“游戏数据写明”指客户端数据里直接写着，也没实测过。通用规则见 <a href="/methodology/#mechanics" className="text-accent hover:underline">方法说明</a>。</p>
    </div>
  );
}