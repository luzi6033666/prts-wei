import { Tag } from './ui';

/** Marks player content written before the latest balance update (src/lib/eras.ts). `label` is the block in force,
 *  e.g. “12.02 调整”; null when the season has not been adjusted, and then nothing is shown. Safe in client components. */
export type ChipEra = 'before' | 'mixed' | 'sameDay' | 'current' | 'unknown';
export function VersionChip({ era, label, showCurrent = false }: { era: ChipEra; label: string | null; showCurrent?: boolean }) {
  if (!label) return null;
  if (era === 'before') return <Tag tone="yellow" title={`依据的帖子都发在${label}之前，可能已经过时`}>{label}前</Tag>;
  if (era === 'mixed') return <Tag title={`依据的帖子有的在${label}之前，有的在之后`}>部分在 {label}前</Tag>;
  if (era === 'sameDay') return <Tag title={`帖子发在${label}当天，看不出是调整前还是调整后写的`}>{label}当天</Tag>;
  if (era === 'current' && showCurrent) return <Tag tone="accent" title={`帖子发在${label}之后`}>{label}后</Tag>;
  return null;
}
