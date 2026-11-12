import fs from 'node:fs';
import path from 'node:path';
import type { SeasonData } from '@/lib/schema';

export function loadSeasonForTest(id = 'regulation-s1'): SeasonData {
  const dir = path.join(__dirname, '..', 'data', 'seasons', id);
  const r = (f: string) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  return { season: r('season.json'), bonds: r('bonds.json'), operators: r('operators.json'), strategies: r('strategies.json'), equipment: r('equipment.json'), events: r('events.json').events, modes: r('modes.json') };
}
