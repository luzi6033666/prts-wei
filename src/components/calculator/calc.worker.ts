/// <reference lib="webworker" />
/* Runs the lineup engine off the main thread. Messages: {type:'init', data} then {type:'run', id, input, absent}. */
import type { SeasonData } from '@/lib/schema';
import { calculate, type CalcInput } from '@/engine/lineup';
import { withoutBonds } from '@/lib/briefing';

let data: SeasonData | null = null;
self.onmessage = (e: MessageEvent<{ type: 'init'; data: SeasonData } | { type: 'run'; id: number; input: CalcInput; absent?: string[] }>) => {
  const m = e.data;
  if (m.type === 'init') { data = m.data; return; }
  if (!data) return;
  const t0 = performance.now();
  try {
    const result = calculate(withoutBonds(data, m.absent ?? []), m.input);
    (self as unknown as Worker).postMessage({ id: m.id, ok: true, result, ms: Math.round(performance.now() - t0) });
  } catch (err) {
    (self as unknown as Worker).postMessage({ id: m.id, ok: false, error: String(err) });
  }
};
