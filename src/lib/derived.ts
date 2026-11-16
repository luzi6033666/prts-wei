/**
 * Server-side loader for engine-derived analysis (data/derived/<season>/). Grade D: engine inference, not in-game tests.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { BondGuide, StrategyGuide, OperatorAdvice, EquipmentAdvice, StackingOverview } from '@/engine/guides';
import type { PairAnalysis } from '@/engine/synergy';
import type { Assumptions } from '@/engine/assumptions';
import type { Operator } from '@/lib/schema';
import type { StatLookup, OpStat } from '@/engine/bondEffects';

export interface DerivedMeta { seasonId: string; dataVersion: string; generatedAt: string; assumptions: Assumptions; limitations: string[]; grade: 'D'; note: string }
export interface Derived {
  meta: DerivedMeta;
  pairs: PairAnalysis[];
  bonds: Record<string, BondGuide>;
  strategies: Record<string, StrategyGuide>;
  operators: Record<string, OperatorAdvice>;
  equipment: Record<string, EquipmentAdvice>;
  stacking: StackingOverview;
}

const cache = new Map<string, Derived | null>();
export function loadDerived(seasonId: string): Derived | null {
  if (cache.has(seasonId)) return cache.get(seasonId)!;
  const dir = path.join(process.cwd(), 'data', 'derived', seasonId);
  if (!fs.existsSync(path.join(dir, 'meta.json'))) { cache.set(seasonId, null); return null; }
  const r = <T,>(f: string) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as T;
  const d: Derived = {
    meta: r('meta.json'), pairs: r('pairs.json'), bonds: r('bond-guides.json'), strategies: r('strategy-guides.json'),
    operators: r('operator-advice.json'), equipment: r('equipment-advice.json'), stacking: r('stacking.json'),
  };
  cache.set(seasonId, d);
  return d;
}

interface OpBaseStatEntry {
  name?: string;
  base?: { elite: number; level: number; atk: number; blockCnt: number };
  elite?: { elite: number; level: number; atk: number; blockCnt: number };
}

const statsCache = new Map<string, StatLookup | null>();

export function loadOpStats(season: string): StatLookup | null {
  if (statsCache.has(season)) return statsCache.get(season)!;
  const filePath = path.join(process.cwd(), 'data', 'derived', season, 'op-base-stats.json');
  if (!fs.existsSync(filePath)) {
    statsCache.set(season, null);
    return null;
  }
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Record<string, OpBaseStatEntry>;
    const lookup: StatLookup = (op: Operator, elite: boolean): OpStat | null => {
      const entry = raw[op.charId];
      if (!entry) return null;
      const state = elite ? entry.elite : entry.base;
      if (!state) return null;
      return { atk: state.atk, blockCnt: state.blockCnt };
    };
    statsCache.set(season, lookup);
    return lookup;
  } catch {
    statsCache.set(season, null);
    return null;
  }
}
